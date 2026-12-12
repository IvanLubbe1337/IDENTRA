import { describe, expect, it, vi } from 'vitest';
import { assertSafeOutboundUrl, isPrivateIpAddress } from '../connectors/httpClient';
import {
  clearCachedOAuthToken,
  redactSecretsInObject,
  resolveConnectorAuth,
} from '../connectors/authResolver';
import {
  discoverJsonPaths,
  getJsonPath,
  renderTemplateJson,
  renderTemplateString,
} from '../connectors/jsonPath';
import { fetchPaginatedCollection } from '../connectors/paginator';
import { ENTRA_ID_PRESET, SCIM_2_PRESET } from '../connectors/presets';
import { mapApiSnapshot } from '../connectors/apiMapper';

describe('HTTP SSRF Guard', () => {
  it('blocks cloud metadata, loopback, private IPs, and non-HTTPS URLs by default', async () => {
    expect(isPrivateIpAddress('169.254.169.254')).toBe(true);
    expect(isPrivateIpAddress('127.0.0.1')).toBe(true);
    expect(isPrivateIpAddress('10.20.30.40')).toBe(true);
    expect(isPrivateIpAddress('192.168.1.5')).toBe(true);
    expect(isPrivateIpAddress('::1')).toBe(true);
    expect(isPrivateIpAddress('20.190.159.0')).toBe(false);

    await expect(
      assertSafeOutboundUrl('http://169.254.169.254/latest/meta-data/', { skipDnsLookup: true })
    ).rejects.toThrow(/HTTPS/i);
    await expect(
      assertSafeOutboundUrl('https://169.254.169.254/latest/meta-data/', { skipDnsLookup: true })
    ).rejects.toThrow(/SSRF Guard/i);
    await expect(
      assertSafeOutboundUrl('https://127.0.0.1:8443/admin', { skipDnsLookup: true })
    ).rejects.toThrow(/SSRF Guard/i);
    await expect(
      assertSafeOutboundUrl('https://localhost/api', { skipDnsLookup: true })
    ).rejects.toThrow(/SSRF Guard/i);
    await expect(
      assertSafeOutboundUrl('https://user:pass@graph.microsoft.com/v1.0/users', {
        skipDnsLookup: true,
      })
    ).rejects.toThrow(/credentials/i);

    const safe = await assertSafeOutboundUrl('https://graph.microsoft.com/v1.0/users', {
      skipDnsLookup: true,
    });
    expect(safe.hostname).toBe('graph.microsoft.com');
  });
});

describe('Safe JSONPath & Outbound Template Rendering', () => {
  it('extracts nested, filtered, wildcard, and SCIM extension paths while blocking prototype keys', () => {
    const scimUser = {
      id: 'u-1',
      name: { givenName: 'Elena', familyName: 'Vance' },
      emails: [
        { value: 'alt@example.com', primary: false },
        { value: 'elena.vance@identra-corp.io', primary: true },
      ],
      groups: [{ value: 'g-1' }, { value: 'g-2' }],
      'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User': {
        department: 'Corporate Finance',
      },
    };

    expect(getJsonPath(scimUser, 'name.givenName')).toBe('Elena');
    expect(getJsonPath(scimUser, 'emails[primary==true].value')).toBe(
      'elena.vance@identra-corp.io'
    );
    expect(getJsonPath(scimUser, 'groups[*].value')).toEqual(['g-1', 'g-2']);
    expect(
      getJsonPath(
        scimUser,
        'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User.department'
      )
    ).toBe('Corporate Finance');
    expect(getJsonPath(scimUser, '__proto__.polluted')).toBeUndefined();
    expect(getJsonPath(scimUser, 'constructor.prototype')).toBeUndefined();
  });

  it('renders Graph $ref URLs and SCIM PatchOp payloads accurately', () => {
    const ctx = {
      account: { externalId: 'usr/123' },
      resource: { externalId: 'grp-999' },
      identity: { displayName: 'Marcus Sterling', title: 'VP Engineering' },
    };

    const url = renderTemplateString(
      '/groups/{{resource.externalId}}/members/{{account.externalId}}/$ref',
      ctx,
      { encodeUriComponent: true }
    );
    expect(url).toBe('/groups/grp-999/members/usr%2F123/$ref');

    const body = renderTemplateJson(
      SCIM_2_PRESET.config.provisioning.operations['Grant Entitlement'].bodyTemplate,
      ctx
    ) as Record<string, unknown>;
    expect(body.schemas).toEqual(['urn:ietf:params:scim:api:messages:2.0:PatchOp']);
    const ops = body.Operations as { value: { value: string }[] }[];
    expect(ops[0].value[0].value).toBe('usr/123');

    const fields = discoverJsonPaths([
      { id: '1', mail: 'a@b.com', assignedLicenses: [{ skuId: 'sku-e5' }] },
    ]);
    expect(fields.some((f) => f.path === 'assignedLicenses[*].skuId')).toBe(true);
  });
});

describe('OAuth 2.0 Auth Resolver & Secret Redaction', () => {
  it('acquires and caches OAuth 2.0 Client Credentials tokens and redacts secrets', async () => {
    clearCachedOAuthToken('t-1', 'sys-1');
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ access_token: 'tok-abc-123', expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const auth1 = await resolveConnectorAuth({
      tenantId: 't-1',
      systemId: 'sys-1',
      authConfig: {
        type: 'oauth2_client_credentials',
        entraTenantId: 'identra-tenant-guid',
        clientId: 'client-123',
        scope: 'https://graph.microsoft.com/.default',
      },
      secrets: { client_secret: 'super-secret-value' },
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(auth1.headers.Authorization).toBe('Bearer tok-abc-123');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Second call uses warm cache
    const auth2 = await resolveConnectorAuth({
      tenantId: 't-1',
      systemId: 'sys-1',
      authConfig: {
        type: 'oauth2_client_credentials',
        entraTenantId: 'identra-tenant-guid',
        clientId: 'client-123',
      },
      secrets: { client_secret: 'super-secret-value' },
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(auth2.headers.Authorization).toBe('Bearer tok-abc-123');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const redacted = redactSecretsInObject({
      displayName: 'Marcus',
      passwordProfile: { password: 'MySecretPassword!' },
      access_token: 'raw-jwt',
    }) as Record<string, unknown>;
    expect((redacted.passwordProfile as Record<string, unknown>).password).toContain('redacted');
    expect(redacted.access_token).toContain('redacted');
  });
});

describe('Multi-Strategy Paginator', () => {
  it('follows Microsoft Graph @odata.nextLink across multiple pages', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            value: [{ id: 'u1' }, { id: 'u2' }],
            '@odata.nextLink': 'https://graph.microsoft.com/v1.0/users?$skiptoken=page2',
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ value: [{ id: 'u3' }] }), { status: 200 })
      );

    const res = await fetchPaginatedCollection({
      baseUrl: 'https://graph.microsoft.com/v1.0',
      endpointPath: '/users',
      itemsPath: 'value',
      pagination: 'odata_next_link',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.pagesFetched).toBe(2);
    expect(res.items.map((i) => i.id)).toEqual(['u1', 'u2', 'u3']);
  });

  it('paginates SCIM 2.0 Resources using startIndex and totalResults', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            totalResults: 3,
            startIndex: 1,
            itemsPerPage: 2,
            Resources: [{ id: 's1' }, { id: 's2' }],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            totalResults: 3,
            startIndex: 3,
            itemsPerPage: 1,
            Resources: [{ id: 's3' }],
          }),
          { status: 200 }
        )
      );

    const res = await fetchPaginatedCollection({
      baseUrl: 'https://api.example-saas.com/scim/v2',
      endpointPath: '/Users',
      itemsPath: 'Resources',
      pagination: 'scim',
      pageSize: 2,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.pagesFetched).toBe(2);
    expect(res.items.map((i) => i.id)).toEqual(['s1', 's2', 's3']);
  });
});

describe('Entra ID & SCIM 2.0 Categorizer + Mapper', () => {
  it('categorizes Entra ID Member, Guest, Admin, Roles, Groups, Licenses and extracts assignments', () => {
    const mapped = mapApiSnapshot({
      rawAccounts: ENTRA_ID_PRESET.sampleSnapshot.accounts,
      rawResources: ENTRA_ID_PRESET.sampleSnapshot.resources,
      config: ENTRA_ID_PRESET.config,
      categoryRules: ENTRA_ID_PRESET.categories,
      mappingRules: ENTRA_ID_PRESET.mappings,
    });

    expect(mapped.accounts.length).toBe(4);
    expect(mapped.accounts.find((a) => a.externalId === 'ent-u-004')?.accountCategory).toBe(
      'contractor'
    );
    expect(mapped.accounts.find((a) => a.externalId === 'ent-u-003')?.privileged).toBe(true);
    expect(mapped.resources.length).toBe(5);
    // 3 license assignments + 4 group/role member assignments = 7 deduplicated assignments
    expect(mapped.assignments.length).toBe(7);
  });

  it('categorizes SCIM 2.0 Users & Groups and resolves member assignments', () => {
    const mapped = mapApiSnapshot({
      rawAccounts: SCIM_2_PRESET.sampleSnapshot.accounts,
      rawResources: SCIM_2_PRESET.sampleSnapshot.resources,
      config: SCIM_2_PRESET.config,
      categoryRules: SCIM_2_PRESET.categories,
      mappingRules: SCIM_2_PRESET.mappings,
    });

    expect(mapped.accounts.length).toBe(3);
    expect(mapped.accounts.find((a) => a.externalId === 'scim-u-101')?.privileged).toBe(true);
    expect(mapped.resources.length).toBe(2);
    expect(mapped.assignments.length).toBe(3);
  });
});
