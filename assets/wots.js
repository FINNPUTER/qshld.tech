/* Copyright (c) 2026 QSHIELD. All rights reserved.
   QSHIELD signer for vault and wallet. Same code as client/wots.js in the vault repo, loaded as a classic script. */
(function () {
// QSHIELD Vault: Winternitz one-time signatures (Keccak256, w = 16) for the browser and Node.
// Mirrors src/WOTS.sol and test/utils/WotsSigner.sol byte for byte.
// Pass in any keccak256 function that takes a Uint8Array and returns a 32 byte Uint8Array.
//
// Rules the app must follow:
//   1. The master secret never leaves the device.
//   2. A key index signs exactly one message. If a transaction is pending, rebroadcast the SAME signature,
//      never sign something else with that index.

function createWots(keccak256) {
  const enc = new TextEncoder();
  const word = n => { const b = new Uint8Array(32); let v = BigInt(n); for (let i = 31; i >= 0; i--) { b[i] = Number(v & 0xffn); v >>= 8n; } return b; };
  const tag = s => { const b = new Uint8Array(32); b.set(enc.encode(s)); return b; }; // bytes32("...")
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
  const addr = a => { const h = a.toLowerCase().replace(/^0x/, ''); if (h.length !== 40) throw new Error('bad address'); const b = new Uint8Array(32); for (let i = 0; i < 20; i++) b[12 + i] = parseInt(h.substr(i * 2, 2), 16); return b; };
  const hex = b => '0x' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const bytes = h => { const s = h.replace(/^0x/, ''); if (s.length !== 64) throw new Error('need 32 bytes'); const b = new Uint8Array(32); for (let i = 0; i < 32; i++) b[i] = parseInt(s.substr(i * 2, 2), 16); return b; };

  const SK = tag('QSHIELD_SK'), SEED = tag('QSHIELD_SEED');
  const seedOf = (master, idx) => keccak256(cat(SEED, master, word(idx)));
  const skOf = (master, idx, c) => keccak256(cat(SK, master, word(idx), word(c)));
  const f = (seed, i, j, x) => keccak256(cat(seed, word((i << 8) | j), x));
  const walk = (seed, i, x, from, to) => { for (let j = from; j < to; j++) x = f(seed, i, j, x); return x; };

  function digits(digest) {
    const d = []; let csum = 0;
    for (let i = 0; i < 32; i++) { d.push(digest[i] >> 4, digest[i] & 15); }
    for (let i = 0; i < 64; i++) csum += 15 - d[i];
    d.push((csum >> 8) & 15, (csum >> 4) & 15, csum & 15);
    return d;
  }

  function pkHash(master, idx) {
    const seed = seedOf(master, idx);
    const parts = [seed];
    for (let c = 0; c < 67; c++) parts.push(walk(seed, c, skOf(master, idx, c), 0, 15));
    return hex(keccak256(cat(...parts)));
  }

  function sign(master, idx, digestHex) {
    const seed = seedOf(master, idx);
    const d = digits(bytes(digestHex));
    const sig = [];
    for (let c = 0; c < 67; c++) sig.push(hex(walk(seed, c, skOf(master, idx, c), 0, d[c])));
    return { seed: hex(seed), sig };
  }

  // Same as QShieldVault._digest. op = { kind, to, token, amount, data, nextPkHash }
  function digest({ chainId, vault, keyType, nonce, op }) {
    const DOMAIN = keccak256(enc.encode('QSHIELD_VAULT_V1'));
    return hex(keccak256(cat(
      DOMAIN, word(chainId), addr(vault), word(keyType), word(nonce),
      word(op.kind), addr(op.to), addr(op.token), word(op.amount), bytes(op.data), bytes(op.nextPkHash)
    )));
  }

  // Same as QShieldWallet._digest. op = { kind, to, token, amount, fee, gas, nextPkHash }, data = call data as Uint8Array
  function walletDigest({ chainId, wallet, nonce, op, data }) {
    const DOMAIN = keccak256(enc.encode('QSHIELD_WALLET_V1'));
    return hex(keccak256(cat(
      DOMAIN, word(chainId), addr(wallet), word(nonce),
      word(op.kind), addr(op.to), addr(op.token), word(op.amount), word(op.fee), word(op.gas), keccak256(data || new Uint8Array(0)), bytes(op.nextPkHash)
    )));
  }

  // An independent master secret for another product, so one backup never signs for two contracts
  // with the same one-time key. label is a short ASCII string.
  const subMaster = (master, label) => keccak256(cat(tag(label), master));

  return { pkHash, sign, digest, walletDigest, subMaster, digits, hex, bytes };
}

window.createWots = createWots;
})();
