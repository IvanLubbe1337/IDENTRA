import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const FALLBACK_DEV_KEY_HEX =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

export interface EncryptedSecretEnvelope {
  ciphertextB64: string;
  ivB64: string;
  authTagB64: string;
  keyVersion: number;
  maskedPreview: string;
}

function getMasterKey(): Buffer {
  const rawHex = (process.env.IDENTRA_VAULT_MASTER_KEY ?? process.env.IDENTRA_MASTER_KEY)?.trim();
  if (!rawHex) {
    if (process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV === 'production') {
      throw new Error(
        'IDENTRA_VAULT_MASTER_KEY must be configured (64-char hex / 32 bytes) in production.'
      );
    }
    return Buffer.from(FALLBACK_DEV_KEY_HEX, 'hex');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(rawHex)) {
    // Derive a deterministic 32-byte key via SHA-256 if a passphrase string was provided
    return crypto.createHash('sha256').update(rawHex, 'utf8').digest();
  }
  return Buffer.from(rawHex, 'hex');
}

export function maskSecretPreview(raw: string, visibleTail = 4): string {
  if (!raw) return '••••••••••••';
  if (raw.length <= visibleTail + 4) return '••••••••••••••••';
  const protoMatch = raw.match(/^([a-zA-Z0-9+.-]+:\/\/)/);
  const prefix = protoMatch ? protoMatch[1] : '';
  return `${prefix}••••••••••••••••${raw.slice(-visibleTail)}`;
}

/**
 * Encrypts a secret using AES-256-GCM bound to tenant + system + key via AAD
 * so ciphertexts cannot be transplanted between systems or tenants.
 */
export function encryptSecret(
  plaintext: string,
  aadContext: { tenantId: string; systemId: string; secretKey: string }
): EncryptedSecretEnvelope {
  const key = getMasterKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const aad = Buffer.from(
    `${aadContext.tenantId}:${aadContext.systemId}:${aadContext.secretKey}`,
    'utf8'
  );
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(aad);

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertextB64: encrypted.toString('base64'),
    ivB64: iv.toString('base64'),
    authTagB64: authTag.toString('base64'),
    keyVersion: 1,
    maskedPreview: maskSecretPreview(plaintext),
  };
}

export function decryptSecret(
  envelope: {
    ciphertextB64: string;
    ivB64: string;
    authTagB64: string;
  },
  aadContext: { tenantId: string; systemId: string; secretKey: string }
): string {
  const key = getMasterKey();
  const iv = Buffer.from(envelope.ivB64, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertextB64, 'base64');
  const authTag = Buffer.from(envelope.authTagB64, 'base64');
  const aad = Buffer.from(
    `${aadContext.tenantId}:${aadContext.systemId}:${aadContext.secretKey}`,
    'utf8'
  );

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function redactSecretsInLog(text: string, knownSecrets: string[] = []): string {
  let out = text;
  for (const sec of knownSecrets) {
    if (sec && sec.trim().length >= 4) {
      out = out.split(sec).join('[MASKED_SECRET]');
    }
  }
  return out.replace(
    /(Password|Pwd|BindPwd|Secret|Token|ApiKey|ClientSecret|Bearer)\s*[:=]\s*([^;\s"']+)/gi,
    '$1=[MASKED]'
  );
}

/**
 * Generates an HMAC-SHA256 signature for on-prem PowerShell Collector Push-Ingest payloads.
 * Signed payload format: `${timestampSec}.${rawBody}`
 */
export function signIngestPayload(
  secret: string,
  timestampSec: string,
  rawBody: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${rawBody}`, 'utf8')
    .digest('hex');
}

/**
 * Constant-time HMAC-SHA256 verification with 5-minute replay-attack window.
 */
export function verifyIngestSignature(input: {
  secret: string;
  timestampSec: string;
  rawBody: string;
  providedSignatureHex: string;
  nowMs?: number;
  maxSkewSeconds?: number;
}): { valid: boolean; reason?: string } {
  const maxSkew = input.maxSkewSeconds ?? 300;
  const nowSec = Math.floor((input.nowMs ?? Date.now()) / 1000);
  const tsNum = Number.parseInt(input.timestampSec, 10);

  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > maxSkew) {
    return { valid: false, reason: 'Signature timestamp outside allowed 5-minute replay window.' };
  }

  const expectedHex = signIngestPayload(input.secret, input.timestampSec, input.rawBody);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedClean = input.providedSignatureHex.replace(/^sha256=/i, '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(providedClean)) {
    return { valid: false, reason: 'Malformed HMAC-SHA256 signature format.' };
  }
  const providedBuf = Buffer.from(providedClean, 'hex');
  if (expectedBuf.length !== providedBuf.length) {
    return { valid: false, reason: 'Invalid signature length.' };
  }
  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return { valid: false, reason: 'HMAC-SHA256 signature mismatch.' };
  }
  return { valid: true };
}

export function generateRandomTokenHex(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}
