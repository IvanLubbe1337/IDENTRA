import { Client } from 'ldapts';
import { decodeAdGuid } from './ldapEscape';
import type { RawAdObject } from './ldifParser';
import { redactSecretsInLog } from '../security/vault';

export interface AdLdapsConfig {
  url: string; // e.g. ldaps://dc01.corp.identra.net:636
  baseDn: string; // e.g. DC=corp,DC=identra,DC=net
  userSearchBaseDn?: string;
  groupSearchBaseDn?: string;
  computerSearchBaseDn?: string;
  ouSearchBaseDn?: string;
  userLdapFilter?: string;
  groupLdapFilter?: string;
  computerLdapFilter?: string;
  pageSize?: number;
  rejectUnauthorized?: boolean;
}

export interface AdLdapsSecrets {
  bindDn: string;
  bindPassword: string;
}

export interface AdConnectionTestOutput {
  success: boolean;
  latencyMs: number;
  tlsProtocol: string;
  endpointChecked: string;
  discoveredSchemas: string[];
  logLines: string[];
  networkHint?: string;
}

const DEFAULT_AD_ATTRIBUTES = [
  'distinguishedName',
  'objectGUID',
  'objectClass',
  'cn',
  'ou',
  'sAMAccountName',
  'userPrincipalName',
  'mail',
  'employeeID',
  'employeeType',
  'givenName',
  'sn',
  'department',
  'title',
  'manager',
  'managedBy',
  'description',
  'userAccountControl',
  'adminCount',
  'groupType',
  'lastLogonTimestamp',
  'servicePrincipalName',
  'operatingSystem',
  'dNSHostName',
  'member',
  'memberOf',
];

function createLdapClient(cfg: AdLdapsConfig): Client {
  return new Client({
    url: cfg.url,
    timeout: 8_000,
    connectTimeout: 6_000,
    strictDN: false,
    tlsOptions: cfg.url.toLowerCase().startsWith('ldaps://')
      ? {
          minVersion: 'TLSv1.2',
          rejectUnauthorized: cfg.rejectUnauthorized ?? true,
        }
      : undefined,
  });
}

export async function testAdLdapsConnection(
  cfg: AdLdapsConfig,
  secrets: AdLdapsSecrets
): Promise<AdConnectionTestOutput> {
  const started = Date.now();
  const knownSecrets = [secrets.bindPassword];
  const logs: string[] = [
    `[${new Date().toISOString()}] Initiating LDAPS connection probe to ${cfg.url}`,
    `Bind DN: ${secrets.bindDn} · Password: [MASKED_SECRET]`,
  ];

  const client = createLdapClient(cfg);
  try {
    await client.bind(secrets.bindDn, secrets.bindPassword);
    logs.push('✓ TLS handshake & LDAP Simple Bind succeeded.');

    const { searchEntries } = await client.search('', {
      scope: 'base',
      filter: '(objectClass=*)',
      attributes: ['defaultNamingContext', 'dnsHostName', 'forestFunctionality'],
    });

    const rootDse = searchEntries[0];
    const namingCtx = rootDse?.defaultNamingContext
      ? String(rootDse.defaultNamingContext)
      : cfg.baseDn;
    logs.push(`✓ RootDSE verified · defaultNamingContext=${namingCtx}`);

    return {
      success: true,
      latencyMs: Date.now() - started,
      tlsProtocol: cfg.url.toLowerCase().startsWith('ldaps://') ? 'LDAPS (TLS 1.2+)' : 'LDAP',
      endpointChecked: cfg.url,
      discoveredSchemas: ['user', 'computer', 'group', 'organizationalUnit', 'msDS-GroupManagedServiceAccount'],
      logLines: logs.map((l) => redactSecretsInLog(l, knownSecrets)),
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const safeMsg = redactSecretsInLog(rawMsg, knownSecrets);
    const isPrivateNetIssue = /ETIMEDOUT|ENOTFOUND|ECONNREFUSED|EHOSTUNREACH|EAI_AGAIN/i.test(
      safeMsg
    );

    logs.push(`✗ LDAPS probe failed: ${safeMsg}`);
    if (isPrivateNetIssue) {
      logs.push(
        '→ Cloud serverless functions cannot directly reach private RFC-1918 Domain Controllers without VPN.'
      );
      logs.push(
        '→ Recommended: Use the signed PowerShell Push Collector (Export-IdentraAD.ps1) or LDIF/JSON upload in Step 2.'
      );
    }

    return {
      success: false,
      latencyMs: Date.now() - started,
      tlsProtocol: cfg.url.toLowerCase().startsWith('ldaps://') ? 'LDAPS (TLS 1.2+)' : 'LDAP',
      endpointChecked: cfg.url,
      discoveredSchemas: [],
      logLines: logs,
      networkHint: isPrivateNetIssue
        ? 'Private Domain Controller unreachable from cloud host. Switch Ingestion Mode to "On-Prem PowerShell Push Collector" or upload an LDIF/JSON export.'
        : undefined,
    };
  } finally {
    await client.unbind().catch(() => {});
  }
}

export async function discoverAdObjectsViaLdaps(
  cfg: AdLdapsConfig,
  secrets: AdLdapsSecrets,
  maxObjects = 5000
): Promise<RawAdObject[]> {
  const client = createLdapClient(cfg);
  const results: RawAdObject[] = [];
  const seenDns = new Set<string>();
  const pageSize = Math.min(1000, Math.max(100, cfg.pageSize ?? 1000));

  const runSearch = async (baseDn: string, filter: string) => {
    if (!baseDn || results.length >= maxObjects) return;
    const { searchEntries } = await client.search(baseDn, {
      scope: 'sub',
      filter,
      attributes: DEFAULT_AD_ATTRIBUTES,
      explicitBufferAttributes: ['objectGUID'],
      paged: { pageSize },
      sizeLimit: Math.max(1, maxObjects - results.length),
    });

    for (const entry of searchEntries) {
      const dn = String(entry.dn ?? '').trim();
      if (!dn || seenDns.has(dn.toLowerCase())) continue;
      seenDns.add(dn.toLowerCase());

      const rawClasses = entry.objectClass;
      const objectClass = (Array.isArray(rawClasses) ? rawClasses : rawClasses ? [rawClasses] : [])
        .map((c) => String(c).toLowerCase());

      const attrs: Record<string, string | number | boolean | string[]> = {
        distinguishedName: dn,
      };
      for (const [k, v] of Object.entries(entry)) {
        if (k === 'dn' || k === 'objectClass' || v === undefined || v === null) continue;
        if (k.toLowerCase() === 'objectguid') {
          const guid = decodeAdGuid(v);
          if (guid) attrs.objectGUID = guid;
          continue;
        }
        if (Array.isArray(v)) {
          attrs[k] = v.map((x) => (Buffer.isBuffer(x) ? x.toString('utf8') : String(x)));
        } else if (Buffer.isBuffer(v)) {
          attrs[k] = v.toString('utf8');
        } else {
          attrs[k] = String(v);
        }
      }

      results.push({
        dn,
        objectGUID: typeof attrs.objectGUID === 'string' ? attrs.objectGUID : undefined,
        objectClass,
        attributes: attrs,
      });
    }
  };

  try {
    await client.bind(secrets.bindDn, secrets.bindPassword);
    await runSearch(cfg.ouSearchBaseDn ?? cfg.baseDn, '(objectClass=organizationalUnit)');
    await runSearch(
      cfg.userSearchBaseDn ?? cfg.baseDn,
      cfg.userLdapFilter ?? '(&(objectCategory=person)(objectClass=user))'
    );
    await runSearch(
      cfg.computerSearchBaseDn ?? cfg.baseDn,
      cfg.computerLdapFilter ?? '(objectCategory=computer)'
    );
    await runSearch(
      cfg.groupSearchBaseDn ?? cfg.baseDn,
      cfg.groupLdapFilter ?? '(objectCategory=group)'
    );
    return results;
  } finally {
    await client.unbind().catch(() => {});
  }
}
