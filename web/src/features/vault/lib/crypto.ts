/**
 * Client-side zero-knowledge encryption for the Vault (ADR-005, RF-08.2).
 * Master key is derived from master password via PBKDF2 and never sent to the server.
 * All vault entries are encrypted/decrypted entirely in the browser.
 */

const PBKDF2_ITERATIONS = 310_000
const SALT_LENGTH = 16
const IV_LENGTH = 12

export async function deriveKey(masterPassword: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(masterPassword),
    'PBKDF2',
    false,
    ['deriveKey'],
  )

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

// base64 helpers (loop-based — evita estouro de pilha de String.fromCharCode(...big))
function toBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}
function fromBase64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

/**
 * Cifra o plaintext e devolve no formato exigido pelo backend: `ct.iv.salt`
 * (ciphertext, IV e salt em base64, separados por ponto). RF-08.2 / ADR-005.
 */
export async function encryptPayload(plaintext: string, masterPassword: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH))
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const key = await deriveKey(masterPassword, salt)
  const enc = new TextEncoder()

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(plaintext),
  )

  return `${toBase64(new Uint8Array(ciphertext))}.${toBase64(iv)}.${toBase64(salt)}`
}

export async function decryptPayload(encoded: string, masterPassword: string): Promise<string> {
  let salt: Uint8Array
  let iv: Uint8Array
  let ciphertext: Uint8Array

  if (encoded.includes('.')) {
    // Formato atual: ct.iv.salt (base64 separado por ponto)
    const [ctB64, ivB64, saltB64] = encoded.split('.')
    ciphertext = fromBase64(ctB64)
    iv = fromBase64(ivB64)
    salt = fromBase64(saltB64)
  } else {
    // Formato legado: base64 de salt(16) + iv(12) + ciphertext concatenados
    const combined = fromBase64(encoded)
    salt = combined.slice(0, SALT_LENGTH)
    iv = combined.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH)
    ciphertext = combined.slice(SALT_LENGTH + IV_LENGTH)
  }

  const key = await deriveKey(masterPassword, salt)

  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ciphertext as unknown as BufferSource,
  )

  return new TextDecoder().decode(plaintext)
}

export async function deriveVerifier(masterPassword: string, salt: Uint8Array): Promise<string> {
  // Needs extractable: true to export the key material for hashing.
  // A separate derivation is used so the encryption key (non-extractable) is never exported.
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(masterPassword),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  const exportableKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt'],
  )
  const exported = await crypto.subtle.exportKey('raw', exportableKey)
  const hash = await crypto.subtle.digest('SHA-256', exported)
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
}
