import { describe, expect, it } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  maskSecretPreview,
  redactSecretsInLog,
  signIngestPayload,
  verifyIngestSignature,
} from '../security/vault';
import { hashPassword, verifyPassword } from '../security/auth';

describe('IDENTRA Security Vault (AES-256-GCM & HMAC-SHA256)', () => {
  const aad = {
    tenantId: '11111111-1111-4111-8111-111111111111',
    systemId: '22222222-2222-4222-8222-222222222222',
    secretKey: 'bind_password',
  };

  it('encrypts and decrypts secrets round-trip with unique IVs', () => {
    const secret = 'SuperSecret!ADBindPassword#2026';
    const env1 = encryptSecret(secret, aad);
    const env2 = encryptSecret(secret, aad);

    expect(env1.ivB64).not.toBe(env2.ivB64);
    expect(env1.ciphertextB64).not.toBe(env2.ciphertextB64);
    expect(env1.maskedPreview).not.toContain('SuperSecret');
    expect(decryptSecret(env1, aad)).toBe(secret);
    expect(decryptSecret(env2, aad)).toBe(secret);
  });

  it('rejects tampered ciphertext or mismatched AAD tenant/system binding', () => {
    const env = encryptSecret('VaultSecret123!', aad);
    // Mismatched tenant AAD must fail GCM auth tag verification
    expect(() =>
      decryptSecret(env, { ...aad, tenantId: '99999999-9999-4999-8999-999999999999' })
    ).toThrow();

    // Tampered ciphertext byte must fail
    const tampered = Buffer.from(env.ciphertextB64, 'base64');
    tampered[0] ^= 0xff;
    expect(() =>
      decryptSecret({ ...env, ciphertextB64: tampered.toString('base64') }, aad)
    ).toThrow();
  });

  it('masks previews and redacts secrets from diagnostic logs', () => {
    expect(maskSecretPreview('ldaps://dc01.corp.net:636/DC=corp?pwd=Secret99')).toMatch(
      /^ldaps:\/\/•+et99$/
    );
    const redacted = redactSecretsInLog('Bind failed for Password=MyRealPass123! on dc01', [
      'MyRealPass123!',
    ]);
    expect(redacted).not.toContain('MyRealPass123!');
    expect(redacted).toContain('[MASKED');
  });

  it('verifies valid HMAC-SHA256 ingest signatures and rejects stale/tampered requests', () => {
    const secret = 'a'.repeat(64);
    const nowMs = 1_765_000_000_000;
    const ts = String(Math.floor(nowMs / 1000));
    const body = JSON.stringify({ objects: [{ dn: 'CN=Test,DC=corp' }] });
    const sig = signIngestPayload(secret, ts, body);

    expect(
      verifyIngestSignature({
        secret,
        timestampSec: ts,
        rawBody: body,
        providedSignatureHex: `sha256=${sig}`,
        nowMs,
      }).valid
    ).toBe(true);

    // Replay attack (6 minutes old) must fail
    expect(
      verifyIngestSignature({
        secret,
        timestampSec: String(Number(ts) - 360),
        rawBody: body,
        providedSignatureHex: sig,
        nowMs,
      }).valid
    ).toBe(false);

    // Modified body must fail
    expect(
      verifyIngestSignature({
        secret,
        timestampSec: ts,
        rawBody: body + ' ',
        providedSignatureHex: sig,
        nowMs,
      }).valid
    ).toBe(false);
  });

  it('hashes and verifies admin passwords with scrypt', () => {
    const hash = hashPassword('IdentraAdmin!2026');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('IdentraAdmin!2026', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);
  });
});
