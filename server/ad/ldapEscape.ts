/**
 * RFC 4515 LDAP Filter Escaping & Active Directory Binary/DN Utilities
 */

export function escapeLdapFilterValue(input: string): string {
  let escaped = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    switch (ch) {
      case '\\':
        escaped += '\\5c';
        break;
      case '*':
        escaped += '\\2a';
        break;
      case '(':
        escaped += '\\28';
        break;
      case ')':
        escaped += '\\29';
        break;
      case '\0':
        escaped += '\\00';
        break;
      default:
        escaped += ch;
    }
  }
  return escaped;
}

export function extractCnFromDn(dn: string): string {
  const match = dn.match(/^(?:CN|OU)=([^,]+)/i);
  return match ? match[1].replace(/\\,/g, ',').trim() : dn;
}

export function extractParentOuDn(dn: string): string | null {
  const idx = dn.indexOf(',');
  if (idx === -1) return null;
  const parent = dn.slice(idx + 1).trim();
  return parent.length > 0 ? parent : null;
}

export function parseOuShortName(dn: string): string {
  const parts = dn
    .split(/(?<!\\),/)
    .map((p) => p.trim())
    .filter((p) => /^OU=/i.test(p))
    .map((p) => p.replace(/^OU=/i, ''));
  if (parts.length === 0) return 'Domain Root';
  return parts.reverse().join(' / ');
}

/**
 * Decodes a 16-byte Windows mixed-endian AD objectGUID (Buffer or Base64)
 * into a standard RFC 4122 UUID string, or passes through an existing UUID.
 */
export function decodeAdGuid(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim().replace(/^\{|\}$/g, '');
    if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(trimmed)) {
      return trimmed.toLowerCase();
    }
    const buf = Buffer.from(trimmed, 'base64');
    if (buf.length === 16) return formatGuidBuffer(buf);
    return trimmed;
  }
  if (Buffer.isBuffer(raw) && raw.length === 16) {
    return formatGuidBuffer(raw);
  }
  return null;
}

function formatGuidBuffer(buf: Buffer): string {
  const hex = (i: number) => buf[i].toString(16).padStart(2, '0');
  return [
    `${hex(3)}${hex(2)}${hex(1)}${hex(0)}`,
    `${hex(5)}${hex(4)}`,
    `${hex(7)}${hex(6)}`,
    `${hex(8)}${hex(9)}`,
    `${hex(10)}${hex(11)}${hex(12)}${hex(13)}${hex(14)}${hex(15)}`,
  ].join('-');
}

export interface DecodedUacFlags {
  disabled: boolean;
  locked: boolean;
  passwordNeverExpires: boolean;
  isComputerTrust: boolean;
  status: 'active' | 'disabled' | 'locked';
}

export function decodeUacFlags(rawUac: unknown): DecodedUacFlags {
  const num = typeof rawUac === 'number' ? rawUac : Number.parseInt(String(rawUac ?? '512'), 10);
  const uac = Number.isFinite(num) ? num : 512;
  const disabled = (uac & 0x0002) !== 0;
  const locked = (uac & 0x0010) !== 0;
  const passwordNeverExpires = (uac & 0x10000) !== 0;
  const isComputerTrust = (uac & 0x1000) !== 0 || (uac & 0x2000) !== 0;
  const status: 'active' | 'disabled' | 'locked' = disabled
    ? 'disabled'
    : locked
      ? 'locked'
      : 'active';

  return { disabled, locked, passwordNeverExpires, isComputerTrust, status };
}

/**
 * Parses Windows FileTime (100-ns intervals since 1601-01-01),
 * LDAP GeneralizedTime (YYYYMMDDHHMMSS.0Z), or ISO-8601 date strings.
 */
export function parseAdTimestamp(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw;
  const str = String(raw).trim();
  if (!str || str === '0' || str === '9223372036854775807') return null;

  // Windows FileTime (18-digit integer)
  if (/^\d{17,19}$/.test(str)) {
    try {
      const fileTime = BigInt(str);
      const unixMs = Number((fileTime - 116444736000000000n) / 10000n);
      if (unixMs > 0 && unixMs < 4102444800000) {
        return new Date(unixMs);
      }
    } catch {
      return null;
    }
  }

  // LDAP GeneralizedTime: 20261124081500.0Z
  const genMatch = str.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
  if (genMatch && str.endsWith('Z')) {
    const iso = `${genMatch[1]}-${genMatch[2]}-${genMatch[3]}T${genMatch[4]}:${genMatch[5]}:${genMatch[6]}Z`;
    const dt = new Date(iso);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
