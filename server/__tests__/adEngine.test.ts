import { describe, expect, it } from 'vitest';
import {
  decodeAdGuid,
  decodeUacFlags,
  escapeLdapFilterValue,
  parseAdTimestamp,
  parseOuShortName,
} from '../ad/ldapEscape';
import { parseAdExportPayload, SAMPLE_AD_DIRECTORY_SNAPSHOT } from '../ad/ldifParser';
import {
  DEFAULT_AD_MAPPINGS,
  DEFAULT_AD_OBJECT_CATEGORIES,
} from '../ad/categorizer';
import { mapAdSnapshot } from '../ad/mapper';

describe('Active Directory LDAP Utilities, Parser & Categorization Engine', () => {
  it('escapes RFC 4515 LDAP injection payloads safely', () => {
    expect(escapeLdapFilterValue('admin)(|(objectClass=*))\\')).toBe(
      'admin\\29\\28|\\28objectClass=\\2a\\29\\29\\5c'
    );
  });

  it('decodes AD UAC bitmasks, FileTime timestamps, GUIDs, and OU short paths', () => {
    expect(decodeUacFlags(514).status).toBe('disabled');
    expect(decodeUacFlags(512).status).toBe('active');
    expect(decodeUacFlags(4096).isComputerTrust).toBe(true);
    expect(parseOuShortName('CN=Elena,OU=Finance,OU=Companies,DC=corp,DC=net')).toBe(
      'Companies / Finance'
    );
    expect(decodeAdGuid('{10000001-0001-4000-8000-000000000001}')).toBe(
      '10000001-0001-4000-8000-000000000001'
    );
    expect(parseAdTimestamp('20261124081500.0Z')?.toISOString()).toBe(
      '2026-11-24T08:15:00.000Z'
    );
    expect(parseAdTimestamp('134085312000000000')).toBeInstanceOf(Date);
  });

  it('parses RFC 2849 LDIF exports including folded lines and multi-value attributes', () => {
    const ldif = `
dn: CN=Test User,OU=Finance,
 DC=corp,DC=identra,DC=net
objectClass: top
objectClass: person
objectClass: user
sAMAccountName: tuser
userAccountControl: 512
memberOf: CN=SG-Finance,OU=Groups,DC=corp,DC=identra,DC=net
memberOf: CN=SG-VPN,OU=Groups,DC=corp,DC=identra,DC=net
`;
    const parsed = parseAdExportPayload(ldif);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].dn).toBe('CN=Test User,OU=Finance,DC=corp,DC=identra,DC=net');
    expect(parsed[0].objectClass).toContain('user');
    expect(parsed[0].attributes.memberOf).toEqual([
      'CN=SG-Finance,OU=Groups,DC=corp,DC=identra,DC=net',
      'CN=SG-VPN,OU=Groups,DC=corp,DC=identra,DC=net',
    ]);
  });

  it('categorizes all Active Directory object types and extracts deduplicated resource assignments', () => {
    const mapped = mapAdSnapshot(
      SAMPLE_AD_DIRECTORY_SNAPSHOT,
      DEFAULT_AD_OBJECT_CATEGORIES,
      DEFAULT_AD_MAPPINGS
    );

    // OUs discovered
    expect(mapped.orgUnits.length).toBe(5);
    expect(mapped.orgUnits.some((o) => o.name === 'Tier0Admins' && o.isPrivileged)).toBe(true);

    // Built-in krbtgt ignored
    expect(mapped.ignored.some((i) => i.dn.includes('krbtgt'))).toBe(true);

    // Every AD account category accurately classified
    expect(mapped.categoryCounts.human_user).toBe(3);
    expect(mapped.categoryCounts.contractor).toBe(1);
    expect(mapped.categoryCounts.privileged_admin).toBe(1);
    expect(mapped.categoryCounts.break_glass).toBe(1);
    expect(mapped.categoryCounts.service_account).toBe(1);
    expect(mapped.categoryCounts.gmsa).toBe(1);
    expect(mapped.categoryCounts.computer).toBe(2);

    // Security groups vs Distribution groups separated via groupType bitmask
    expect(mapped.categoryCounts.security_group).toBe(7);
    expect(mapped.categoryCounts.distribution_group).toBe(1);

    // Deduplicated Account <-> Resource assignments extracted from both member & memberOf
    expect(mapped.assignments.length).toBeGreaterThanOrEqual(9);
    expect(
      mapped.assignments.some(
        (a) => a.accountName === 'evance' && a.resourceName === 'SG-Finance-SAP-AP-Post'
      )
    ).toBe(true);
    expect(
      mapped.assignments.some(
        (a) => a.accountName === 'SRV-SQL-FIN02$' && a.resourceName === 'SG-SQL-Prod-Servers'
      )
    ).toBe(true);
  });
});
