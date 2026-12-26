const crypto = require('crypto');
const config = require('./config');

const ENC_PREFIX = 'enc:v1:';

function getAesKey() {
  return crypto
    .createHash('sha256')
    .update(String(config.SESSION_SECRET || 'gmb-secret-salt-2026'))
    .digest();
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  let b64 = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  return Buffer.from(b64, 'base64');
}

/**
 * Encrypts sensitive strings (e.g. OAuth tokens) using AES-256-GCM before storing in Google Sheets
 */
function encryptText(plainText) {
  if (plainText === undefined || plainText === null || plainText === '') return '';
  const text = typeof plainText === 'string' ? plainText : JSON.stringify(plainText);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts AES-256-GCM ciphertexts; also safely passes through legacy plaintext JSON
 */
function decryptText(cipherText) {
  if (!cipherText || typeof cipherText !== 'string') return '';
  if (!cipherText.startsWith(ENC_PREFIX)) {
    return cipherText;
  }
  try {
    const rest = cipherText.slice(ENC_PREFIX.length);
    const [ivHex, tagHex, dataHex] = rest.split(':');
    if (!ivHex || !tagHex || !dataHex) return '';
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getAesKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final()
    ]);
    return decrypted.toString('utf8');
  } catch (err) {
    return '';
  }
}

function encryptJson(obj) {
  if (!obj) return '';
  return encryptText(JSON.stringify(obj));
}

function decryptJson(cipherText, fallback = null) {
  const plain = decryptText(cipherText);
  if (!plain) return fallback;
  try {
    return JSON.parse(plain);
  } catch (err) {
    return fallback;
  }
}

/**
 * Signs a stateless JSON payload with HMAC-SHA256 (used for session cookies & OAuth state)
 */
function signToken(payload, ttlSeconds = 2592000) {
  const data = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  };
  const encoded = base64UrlEncode(JSON.stringify(data));
  const sig = crypto
    .createHmac('sha256', getAesKey())
    .update(encoded)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${encoded}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 token and returns the decoded payload or null
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getAesKey())
    .update(encoded)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encoded).toString('utf8'));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      return null;
    }
    return payload;
  } catch (err) {
    return null;
  }
}

module.exports = {
  encryptText,
  decryptText,
  encryptJson,
  decryptJson,
  signToken,
  verifyToken,
  base64UrlEncode,
  base64UrlDecode
};
