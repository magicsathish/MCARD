/* MCARD_v1.0 Cryptographic Engine — v2.0.0
 * Pure WebCrypto (zero external dependencies, 100% offline).
 * Spec: Magic Header (MCARD01) + Unencrypted Metadata + AES-256-GCM Ciphertext + Ed25519 / ECDSA-P256 Signature
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(globalThis.crypto || require('crypto').webcrypto);
  } else {
    root.MCARDCrypto = factory(globalThis.crypto);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (webcrypto) {
  'use strict';

  const MAGIC_HEADER = 'MCARD01';
  const SPEC_VERSION = 'MCARD_v1.0';
  const DEFAULT_PBKDF2_ITERS = 150000;

  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder();

  function bytesToBase64(bytes) {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(bytes).toString('base64');
    }
    let bin = '';
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < view.length; i += 1) {
      bin += String.fromCharCode(view[i]);
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  // Deterministic canonical JSON stringifier (sorted keys) for reliable signing
  function canonicalJson(value) {
    if (value === null || typeof value !== 'object') {
      return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
      return '[' + value.map(canonicalJson).join(',') + ']';
    }
    const keys = Object.keys(value).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
  }

  function getSigningPayloadBytes(envelope) {
    const body = {
      spec: envelope.spec,
      createdAt: envelope.createdAt,
      alg: envelope.alg,
      metadata: envelope.metadata,
      encrypted: envelope.encrypted,
      salt: envelope.salt || null,
      iv: envelope.iv || null,
      ciphertext: envelope.ciphertext || null,
      html: envelope.html || null
    };
    return textEncoder.encode(`${MAGIC_HEADER}\n${canonicalJson(body)}`);
  }

  async function deriveAesKey(passphrase, saltBytes, iterations = DEFAULT_PBKDF2_ITERS) {
    if (!passphrase || typeof passphrase !== 'string') {
      throw new Error('Passphrase is required for encryption/decryption.');
    }
    const baseKey = await webcrypto.subtle.importKey(
      'raw',
      textEncoder.encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return webcrypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function generateSigningKeyPair() {
    // Prefer native Ed25519; gracefully fall back to ECDSA P-256 for older Android WebViews
    try {
      const pair = await webcrypto.subtle.generateKey(
        { name: 'Ed25519' },
        true,
        ['sign', 'verify']
      );
      return { sigAlg: 'Ed25519', keyPair: pair };
    } catch (_) {
      const pair = await webcrypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['sign', 'verify']
      );
      return { sigAlg: 'ECDSA-P256', keyPair: pair };
    }
  }

  async function exportPublicKeySpki(publicKey) {
    const spki = await webcrypto.subtle.exportKey('spki', publicKey);
    return bytesToBase64(new Uint8Array(spki));
  }

  async function importPublicKeySpki(spkiB64, sigAlg) {
    const bytes = base64ToBytes(spkiB64);
    if (sigAlg === 'Ed25519') {
      return webcrypto.subtle.importKey(
        'spki',
        bytes,
        { name: 'Ed25519' },
        true,
        ['verify']
      );
    }
    return webcrypto.subtle.importKey(
      'spki',
      bytes,
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['verify']
    );
  }

  async function signBytes(sigAlg, privateKey, dataBytes) {
    if (sigAlg === 'Ed25519') {
      return new Uint8Array(await webcrypto.subtle.sign({ name: 'Ed25519' }, privateKey, dataBytes));
    }
    return new Uint8Array(
      await webcrypto.subtle.sign(
        { name: 'ECDSA', hash: { name: 'SHA-256' } },
        privateKey,
        dataBytes
      )
    );
  }

  async function verifyBytes(sigAlg, publicKey, sigBytes, dataBytes) {
    if (sigAlg === 'Ed25519') {
      return webcrypto.subtle.verify({ name: 'Ed25519' }, publicKey, sigBytes, dataBytes);
    }
    return webcrypto.subtle.verify(
      { name: 'ECDSA', hash: { name: 'SHA-256' } },
      publicKey,
      sigBytes,
      dataBytes
    );
  }

  async function createSignedEncryptedMcard({ metadata, secretPayload, passphrase, iterations = DEFAULT_PBKDF2_ITERS }) {
    const { sigAlg, keyPair } = await generateSigningKeyPair();
    const saltBytes = webcrypto.getRandomValues(new Uint8Array(16));
    const ivBytes = webcrypto.getRandomValues(new Uint8Array(12));
    const aesKey = await deriveAesKey(passphrase, saltBytes, iterations);

    const plaintextBytes = textEncoder.encode(JSON.stringify(secretPayload));
    const cipherBuf = await webcrypto.subtle.encrypt(
      { name: 'AES-GCM', iv: ivBytes },
      aesKey,
      plaintextBytes
    );

    const envelope = {
      spec: SPEC_VERSION,
      createdAt: new Date().toISOString(),
      alg: {
        enc: 'AES-256-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations,
        sig: sigAlg
      },
      metadata: {
        monogram: metadata.monogram || 'MS',
        edition: metadata.edition || 'Gold & Platinum',
        name: metadata.name || '',
        role: metadata.role || '',
        brand: metadata.brand || '',
        location: metadata.location || ''
      },
      encrypted: true,
      salt: bytesToBase64(saltBytes),
      iv: bytesToBase64(ivBytes),
      ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
      html: null,
      publicKey: await exportPublicKeySpki(keyPair.publicKey),
      signature: null
    };

    const dataToSign = getSigningPayloadBytes(envelope);
    const sigBytes = await signBytes(sigAlg, keyPair.privateKey, dataToSign);
    envelope.signature = bytesToBase64(sigBytes);

    return {
      envelope,
      sigAlg,
      serialized: `${MAGIC_HEADER}\n${JSON.stringify(envelope, null, 2)}`
    };
  }

  async function verifyMcardSignature(envelope) {
    if (!envelope || !envelope.signature || !envelope.publicKey) {
      return { verified: false, reason: 'unsigned', sigAlg: null };
    }
    const sigAlg = (envelope.alg && envelope.alg.sig) || 'Ed25519';
    try {
      const pubKey = await importPublicKeySpki(envelope.publicKey, sigAlg);
      const sigBytes = base64ToBytes(envelope.signature);
      const dataBytes = getSigningPayloadBytes(envelope);
      const ok = await verifyBytes(sigAlg, pubKey, sigBytes, dataBytes);
      return { verified: ok, reason: ok ? 'valid' : 'invalid_signature', sigAlg };
    } catch (err) {
      return {
        verified: false,
        reason: err && err.message ? err.message : 'verification_error',
        sigAlg
      };
    }
  }

  async function decryptMcardPayload(envelope, passphrase) {
    if (!envelope || !envelope.encrypted) {
      throw new Error('Card is not encrypted.');
    }
    if (!envelope.salt || !envelope.iv || !envelope.ciphertext) {
      throw new Error('Encrypted payload fields are missing.');
    }
    const iterations = (envelope.alg && envelope.alg.iterations) || DEFAULT_PBKDF2_ITERS;
    const saltBytes = base64ToBytes(envelope.salt);
    const ivBytes = base64ToBytes(envelope.iv);
    const cipherBytes = base64ToBytes(envelope.ciphertext);
    const aesKey = await deriveAesKey(passphrase, saltBytes, iterations);

    const plainBuf = await webcrypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes },
      aesKey,
      cipherBytes
    );
    return JSON.parse(textDecoder.decode(plainBuf));
  }

  return {
    MAGIC_HEADER,
    SPEC_VERSION,
    DEFAULT_PBKDF2_ITERS,
    canonicalJson,
    createSignedEncryptedMcard,
    verifyMcardSignature,
    decryptMcardPayload
  };
});
