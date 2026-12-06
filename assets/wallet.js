/* Copyright (c) 2026 QSHIELD. All rights reserved.
   QSHIELD Wallet app. Keys are made and kept in this browser. The gas server only delivers signed operations. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- page effects ---------- */
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
  $$('.rv').forEach(el => io.observe(el));
} else $$('.rv').forEach(el => el.classList.add('in'));
$$('.spot').forEach(c => c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }));
const navwrap = $('#navwrap');
if (navwrap) addEventListener('scroll', () => navwrap.classList.toggle('scrolled', scrollY > 30), { passive: true });

/* ================= wallet app ================= */
const E = window.ethers, CFG = window.QS_WALLET;
if (!E || !window.createWots || !CFG || !$('#wapp')) return;
// Never run inside another page. A hidden frame could trick someone into clicking through a transfer.
if (window.top !== window.self) { $('#wapp').hidden = true; return; }
const W = window.createWots(b => E.getBytes(E.keccak256(b)));
const ZADDR = E.ZeroAddress;
const ITER = 600000;
const AAD = new TextEncoder().encode('QSHIELD Wallet v1');
const APP = 'QSHIELD Wallet';
const LOCK_MS = 15 * 60 * 1000;

const OP = 'tuple(uint8 kind, address to, address token, uint256 amount, uint256 fee, uint256 gas, bytes32 nextPkHash)';
const FACTORY_ABI = ['function addressOf(bytes32 firstPkHash) view returns (address)', 'function isWallet(address) view returns (bool)'];
const WALLET_ABI = [
  `function digestOf(${OP} op, bytes data) view returns (bytes32)`,
  'function nonce() view returns (uint256)',
  'function pkHash() view returns (bytes32)',
  'event Deposited(address indexed from, uint256 amount)',
  'event Sent(address indexed token, address indexed to, uint256 amount)',
  'event Called(address indexed to, uint256 value, bytes32 dataHash)',
  'event Skipped(uint8 indexed kind, address indexed to, address token, uint256 amount, uint8 reason)',
  'event Failed(uint8 indexed kind, address indexed to, address token, uint256 amount)'
];
const ERC20_ABI = ['function transfer(address,uint256) returns (bool)', 'function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)', 'function symbol() view returns (string)', 'function allowance(address,address) view returns (uint256)', 'function approve(address,uint256) returns (bool)'];
const SWAP_ABI = [
  'function router() view returns (address)', 'function quoter() view returns (address)', 'function WETH() view returns (address)', 'function feeBps() view returns (uint256)',
  'function swapETHForToken(address tokenOut, uint24 poolFee, uint256 minOut) payable returns (uint256)',
  'function swapTokenForETH(address tokenIn, uint24 poolFee, uint256 amountIn, uint256 minOut) returns (uint256)'
];
const QUOTER_ABI = ['function quoteExactInputSingle(tuple(address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96) p) returns (uint256 amountOut, uint160 a, uint32 b, uint256 c)'];
const SI = new E.Interface(SWAP_ABI), TI = new E.Interface(ERC20_ABI);
const TIERS = [3000, 10000, 500, 100];
const SLIPPAGE_BPS = 100n;
const WI = new E.Interface(WALLET_ABI);
const SKIP = { 1: 'the recipient was not valid', 2: 'that token address is not a contract', 3: 'the wallet did not hold enough', 4: 'the daily limit was reached', 5: 'that token has a daily limit', 6: 'this wallet has a daily limit and approves no messages' };
const MAX_FEE = BigInt(CFG.maxFeeWei || '2000000000000000');
const CODE = typeof window.QS_WALLET_CODE === 'string' && /^0x[0-9a-f]+$/.test(window.QS_WALLET_CODE) ? window.QS_WALLET_CODE : '';

let provider = null, chainId = 0, chain = null, info = null, factory = null, wallet = null, pinned = false, swapAddr = '', maxOpGas = 1500000n;
let wm = null, lockTimer = null, rec = null, timer = null, sw = null, quote = null, qTimer = null;

/* ---------- ui helpers ---------- */
const msgEl = $('#w-msg');
document.body.appendChild(msgEl); // lives on the page itself, so it stays in view while the cards scroll
function msg(t, kind = '') { msgEl.textContent = t || ''; msgEl.className = 'vmsg' + (kind ? ' ' + kind : ''); }
function show(id) { $$('.vp', $('#wapp')).forEach(p => (p.hidden = p.id !== id)); }
function stepBar(n) { $$('#w-bar li').forEach(li => { const s = +li.dataset.s; li.classList.toggle('done', s < n); li.classList.toggle('now', s === n); }); }
async function busy(btn, fn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true; btn.classList.add('busy');
  try { await fn(); } catch (e) { msg(niceError(e), 'err'); } finally { btn.disabled = false; btn.classList.remove('busy'); }
}
function niceError(e) {
  const m = e?.shortMessage || e?.reason || e?.message || String(e);
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Could not reach the QSHIELD server. Check your connection and try again.';
  return m.length > 240 ? m.slice(0, 240) + '...' : m;
}
const short = a => a.slice(0, 6) + '...' + a.slice(-4);
// A token can call itself anything. One that calls itself ETH must never look like real ETH.
const tokenName = sym => { const t = String(sym).replace(/[^\x20-\x7e]/g, '').trim().slice(0, 12) || 'TOKEN'; return /^w?eth(er)?$/i.test(t) && !/^weth$/i.test(t) ? t + ' (token)' : t; };
const fmt = (v, d = 18) => { const s = E.formatUnits(v, d); const [i, f = ''] = s.split('.'); const ff = f.replace(/0+$/, '').slice(0, 6); return ff ? `${i}.${ff}` : i; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- server ---------- */
async function api(path, body) {
  const r = await fetch(CFG.api + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error((j && j.error) || 'The QSHIELD server answered with an error. Try again in a minute.');
  return j;
}

/* ---------- storage (per network) ---------- */
const key = () => 'qs-wallet-v1:' + chainId;
function load() { try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch { return null; } }
function save() { try { localStorage.setItem(key(), JSON.stringify(rec)); } catch {} }
function wipe() { try { localStorage.removeItem(key()); localStorage.removeItem(key() + ':pending'); } catch {} }
function getPending() { try { return JSON.parse(localStorage.getItem(key() + ':pending') || 'null'); } catch { return null; } }
function setPending(p) { try { p ? localStorage.setItem(key() + ':pending', JSON.stringify(p)) : localStorage.removeItem(key() + ':pending'); } catch {} }

/* ---------- encryption (PBKDF2 + AES-GCM, all in the browser) ---------- */
const hex = b => E.hexlify(b);
const unhex = h => E.getBytes(h);
const walletMaster = secret => W.subMaster(secret, 'QSHIELD_WALLET');
// Every network gets its own set of one-time keys from the same backup. A one-time key must sign exactly
// one message, so the same key must never be valid on two networks.
const chainMaster = secret => { const m = walletMaster(secret); const c = W.subMaster(m, 'CHAIN_' + chainId); m.fill(0); return c; };
const fingerprint = secret => { const m = walletMaster(secret); const f = W.pkHash(m, 0); m.fill(0); return f; };
async function aesKey(pw, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encrypt(secret, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, await aesKey(pw, salt), secret));
  return { app: APP, v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: hex(salt), iv: hex(iv), ct: hex(ct), pk0: fingerprint(secret) };
}
async function decrypt(file, pw) {
  if (file && file.app === 'QSHIELD Vault') throw new Error('This is a QSHIELD Vault backup. The wallet needs its own backup file.');
  if (!file || file.app !== APP || !file.ct) throw new Error('This is not a QSHIELD Wallet backup file.');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(file.iv), additionalData: AAD }, await aesKey(pw, unhex(file.salt)), unhex(file.ct));
    const s = new Uint8Array(pt); if (s.length !== 32) throw 0; return s;
  } catch { throw new Error('Wrong password, or the file is damaged.'); }
}
function download(file) {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `qshield-wallet-backup-${file.pk0.slice(2, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function readFile(input) {
  const f = input.files && input.files[0];
  if (!f) throw new Error('Pick your backup file first.');
  try { return JSON.parse(await f.text()); } catch { throw new Error('That file could not be read.'); }
}
function unlock(secret) {
  wm = chainMaster(secret); secret.fill(0);
  $$('.wpw').forEach(el => (el.hidden = true)); $('#w-lock').hidden = false;
  clearTimeout(lockTimer); lockTimer = setTimeout(lock, LOCK_MS);
}
function lock() { if (wm) wm.fill(0); wm = null; $$('.wpw').forEach(el => (el.hidden = false)); $('#w-lock').hidden = true; }
async function ensureUnlocked(input) {
  if (wm) return;
  const pw = input.value;
  if (!pw) throw new Error('Enter your backup password to unlock your keys.');
  msg('Unlocking your keys...');
  unlock(await decrypt(rec.file, pw)); $$('.wpw input').forEach(i => (i.value = ''));
}

/* ---------- recovery words (the same secret, written as 24 standard words) ---------- */
const WORDS = (window.QS_WORDS || '').split(' ');
const bitsOf = (n, len) => n.toString(2).padStart(len, '0');
async function toWords(secret) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', secret));
  let bits = ''; for (const b of secret) bits += bitsOf(b, 8); bits += bitsOf(h[0], 8);
  const out = []; for (let i = 0; i < 24; i++) out.push(WORDS[parseInt(bits.slice(i * 11, i * 11 + 11), 2)]);
  return out;
}
async function fromWords(text) {
  const w = String(text).toLowerCase().trim().split(/[\s,]+/).filter(Boolean);
  if (WORDS.length !== 2048) throw new Error('The word list did not load. Reload the page.');
  if (w.length !== 24) throw new Error(`Recovery needs exactly 24 words. You entered ${w.length}.`);
  let bits = '';
  for (const x of w) { const i = WORDS.indexOf(x); if (i < 0) throw new Error(`"${x}" is not a recovery word. Check the spelling.`); bits += bitsOf(i, 11); }
  const s = new Uint8Array(32); for (let i = 0; i < 32; i++) s[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', s));
  if (parseInt(bits.slice(256), 2) !== h[0]) { s.fill(0); throw new Error('These words do not fit together. Check the order and the spelling.'); }
  return s;
}

/* ---------- start ---------- */
async function boot() {
  try { info = await api('/api/relay/info'); } catch { info = null; }
  if (!info || !info.enabled) { stepBar(0); return show('q-soon'); }
  const stop = why => { stepBar(0); show('q-soon'); msg(why + ' Stopped for safety.', 'err'); };
  chainId = Number(info.chainId);
  chain = CFG.chains[chainId];
  if (!chain) return stop('The server names a network this page does not know.');
  // Contract addresses written into this page win over anything the server says.
  const pinF = E.isAddress(chain.factory || '') ? E.getAddress(chain.factory) : '';
  const pinS = E.isAddress(chain.swap || '') ? E.getAddress(chain.swap) : '';
  const srvF = E.isAddress(info.factory || '') ? E.getAddress(info.factory) : '';
  const srvS = E.isAddress(info.swap || '') ? E.getAddress(info.swap) : '';
  if (pinF && srvF && pinF !== srvF) return stop('The server reports a different wallet contract than this page expects.');
  if (!(pinF || srvF)) { stepBar(0); return show('q-soon'); }
  if (BigInt(info.fee || 0) > MAX_FEE) return stop('The server asks for a fee above the limit built into this page.');
  pinned = !!pinF; swapAddr = pinS || (pinF ? '' : srvS);
  try { const g = BigInt(info.maxOpGas || 0); if (g >= 200000n && g <= 5000000n) maxOpGas = g; } catch {}
  provider = new E.JsonRpcProvider(CFG.api + '/api/relay/rpc', chainId, { staticNetwork: true, batchMaxCount: 1 });
  factory = new E.Contract(pinF || srvF, FACTORY_ABI, provider);
  route();
}

function route() {
  msg(''); clearInterval(timer);
  rec = load();
  if (!rec) { stepBar(1); return show('q-start'); }
  if (!rec.wallet) { stepBar(2); return show('q-verify'); }
  wallet = new E.Contract(rec.wallet, WALLET_ABI, provider);
  stepBar(4); show('q-dash'); dash();
  timer = setInterval(() => { if (!document.hidden) refresh().catch(() => {}); }, 15000);
}

/* ---------- create ---------- */
$('#w-new').addEventListener('click', () => { stepBar(1); show('q-new'); });
$('#w-restore').addEventListener('click', () => { stepBar(1); show('q-restore'); });
$$('[data-back]', $('#wapp')).forEach(b => b.addEventListener('click', () => route()));

$('#q-new').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  const a = $('#w-pw1').value, b = $('#w-pw2').value;
  if (a.length < 10) throw new Error('Use at least 10 characters.');
  if (a !== b) throw new Error('The two passwords are not the same.');
  msg('Making your keys...');
  const secret = crypto.getRandomValues(new Uint8Array(32));
  const file = await encrypt(secret, a); secret.fill(0);
  rec = { file, wallet: '', tokens: [], signed: {}, hi: 0 }; save();
  $('#w-pw1').value = $('#w-pw2').value = '';
  download(file);
  msg('Backup downloaded. Now prove you have it.', 'ok');
  stepBar(2); show('q-verify');
}); });

$('#w-redl').addEventListener('click', () => { if (rec && rec.file) download(rec.file); });

// The wallet address follows from the factory address, the first key hash and the wallet code alone.
// So this page works it out itself and does not have to believe the server.
async function addressFor(pk0) {
  const remote = E.getAddress(await factory.addressOf(pk0));
  if (!CODE) { if (pinned) throw new Error('The wallet code did not load. Reload the page.'); return remote; }
  const local = E.getCreate2Address(await factory.getAddress(), pk0, E.keccak256(E.concat([CODE, pk0])));
  if (local !== remote) {
    if (pinned) throw new Error('The server and this page disagree about your wallet address. Stopped for safety.');
    console.warn('QSHIELD: wallet code differs from the deployed factory', local, remote);
    return remote;
  }
  return local;
}

async function ensureWallet(pk0) {
  const addr = await addressFor(pk0);
  if ((await provider.getCode(addr)) === '0x') {
    msg('Creating your wallet on chain. This takes a few seconds...');
    const r = await api('/api/relay/create', { pkHash: pk0 });
    if (E.getAddress(r.wallet) !== E.getAddress(addr)) throw new Error('The server answered with a different wallet address. Stopped for safety.');
    for (let i = 0; i < 60 && (await provider.getCode(addr)) === '0x'; i++) await sleep(2000);
    if ((await provider.getCode(addr)) === '0x') throw new Error('The wallet is still being created. Try again in a minute.');
  }
  const w = new E.Contract(addr, WALLET_ABI, provider);
  if ((await factory.isWallet(addr)) !== true) throw new Error('That address is not a QSHIELD wallet.');
  return w;
}

$('#q-verify').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  const file = await readFile($('#w-file'));
  if (!rec || file.pk0 !== rec.file.pk0 || file.ct !== rec.file.ct) throw new Error('This is not the backup that was just made. Pick the file that downloaded a moment ago.');
  const secret = await decrypt(file, $('#w-pw3').value);
  if (fingerprint(secret) !== rec.file.pk0) throw new Error('The backup does not match the keys. Start again.');
  const m = chainMaster(secret);
  const w = await ensureWallet(W.pkHash(m, 0)); m.fill(0);
  rec.wallet = await w.getAddress(); save();
  $('#w-pw3').value = ''; $('#w-file').value = '';
  unlock(secret);
  route();
  const gift = BigInt(info.starter || 0) > 0n && chain.faucet !== undefined;
  msg(gift ? 'Your wallet is live. It comes with a little test ETH, so you can try a transfer right away. You can also write down 24 recovery words, see "Recovery words" below.'
           : 'Your wallet is live. Send some test ETH to it and try a transfer. You can also write down 24 recovery words, see "Recovery words" below.', 'ok');
}); });

/* ---------- restore ---------- */
let byWords = false;
function restoreMode(words) {
  byWords = words;
  $('#w-rfile-wrap').hidden = words; $('#w-rwords-wrap').hidden = !words;
  $('#w-rpw-label').textContent = words ? 'New password for this device, at least 10 characters' : 'Password';
  $('#w-rmode').textContent = words ? 'Use my backup file instead' : 'Use my 24 recovery words instead';
}
$('#w-rmode').addEventListener('click', () => { restoreMode(!byWords); msg(''); });

$('#q-restore').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  let secret, file;
  if (byWords) {
    const pw = $('#w-rpw').value;
    secret = await fromWords($('#w-rwords').value);
    if (pw.length < 10) { secret.fill(0); throw new Error('Pick a password with at least 10 characters. It protects the wallet on this device.'); }
    file = await encrypt(secret, pw);
  } else {
    file = await readFile($('#w-rfile'));
    secret = await decrypt(file, $('#w-rpw').value);
  }
  if (file.pk0 && file.pk0 !== fingerprint(secret)) throw new Error('The backup file is damaged.');
  const m = chainMaster(secret);
  msg('Looking for your wallet...');
  const w = await ensureWallet(W.pkHash(m, 0));
  const n = Number(await w.nonce());
  if ((await w.pkHash()) !== W.pkHash(m, n)) throw new Error('This backup does not match the wallet on chain.');
  m.fill(0);
  rec = { file, wallet: await w.getAddress(), tokens: [], signed: {}, hi: n }; save();
  $('#w-rpw').value = ''; $('#w-rfile').value = ''; $('#w-rwords').value = '';
  if (byWords) download(file);
  unlock(secret);
  const viaWords = byWords; restoreMode(false);
  route(); msg(viaWords ? 'Wallet restored from your words. A fresh backup file for this password was downloaded.' : 'Wallet restored on this device.', 'ok');
}); });

/* ---------- show recovery words ---------- */
let wordsTimer = null;
function hideWords() { clearTimeout(wordsTimer); $('#w-wordgrid').innerHTML = ''; $('#w-words').hidden = true; $('#w-wordsout').hidden = true; $('#w-wordsform').hidden = false; $('#w-wpw').value = ''; }
$('#w-showwords').addEventListener('click', () => { const p = $('#w-words'); if (!p.hidden) return hideWords(); p.hidden = false; p.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
$('#w-hidewords').addEventListener('click', hideWords);
$('#w-wordsform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  msg('');
  const secret = await decrypt(rec.file, $('#w-wpw').value);
  const words = await toWords(secret); secret.fill(0);
  $('#w-wordgrid').innerHTML = words.map((w, i) => `<li><span>${i + 1}</span>${esc(w)}</li>`).join('');
  $('#w-wordsform').hidden = true; $('#w-wordsout').hidden = false; $('#w-wpw').value = '';
  clearTimeout(wordsTimer); wordsTimer = setTimeout(hideWords, 120000);
}); });

/* ---------- dashboard ---------- */
async function dash() {
  const a = rec.wallet;
  $('#w-addr').textContent = short(a); $('#w-addr').title = a; $('#w-addr2').textContent = a;
  $('#w-net').textContent = chain.name;
  const ex = $('#w-explorer'); if (chain.explorer) { ex.href = chain.explorer + '/address/' + a; ex.hidden = false; } else ex.hidden = true;
  const fa = $('#w-faucet'); if (chain.faucet) { fa.href = chain.faucet; fa.hidden = false; } else fa.hidden = true;
  $('#w-fhelp').hidden = fa.hidden;
  const fee = BigInt(info.fee || 0), fe = $('#w-fee');
  fe.hidden = false; fe.textContent = fee > 0n ? `Network fee per action: ${fmt(fee)} ETH, taken from your wallet.` : 'Gas is on us while this runs on testnet.';
  renderAssets();
  await refresh();
  setupSwap().catch(() => {});
  activity().catch(() => {});
}

async function refresh() {
  if (!rec || !rec.wallet) return;
  const [bal, n] = await Promise.all([provider.getBalance(rec.wallet), wallet.nonce()]);
  $('#w-bal').textContent = fmt(bal) + ' ETH';
  $('#w-keys').textContent = `${n} one-time key${n === 1n ? '' : 's'} used`;
  const p = getPending();
  if (p && BigInt(p.idx) < n) { setPending(null); activity().catch(() => {}); }
  renderPending();
  await Promise.all((rec.tokens || []).map(async t => {
    try { t.bal = (await new E.Contract(t.addr, ERC20_ABI, provider).balanceOf(rec.wallet)).toString(); } catch {}
  }));
  renderTokens();
}

function renderPending() {
  const p = getPending(), box = $('#w-pending');
  if (!p) { box.hidden = true; return; }
  box.hidden = false;
  $('#w-ptext').textContent = `A signed ${p.what || 'transfer'} (${p.label}) has not arrived on chain yet. Send the same signed message again. A one-time key never signs a second, different message.`;
}

function renderTokens() {
  const ul = $('#w-tokens'), ts = rec.tokens || [];
  ul.innerHTML = ts.length ? ts.map((t, i) => `<li><b>${esc(t.symbol)}</b><span>${t.bal != null ? esc(fmt(BigInt(t.bal), t.decimals)) : ''}</span><button type="button" data-rm="${i}" aria-label="Remove ${esc(t.symbol)}">Remove</button></li>`).join('') : '<li class="vempty">No tokens added yet.</li>';
}
function renderAssets() {
  const sel = $('#w-asset'), cur = sel.value;
  sel.innerHTML = '<option value="eth">ETH</option>' + (rec.tokens || []).map(t => `<option value="${esc(t.addr)}">${esc(t.symbol)}</option>`).join('');
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  const xs = $('#w-xtoken'), xc = xs.value;
  xs.innerHTML = (rec.tokens || []).map(t => `<option value="${esc(t.addr)}">${esc(t.symbol)}</option>`).join('');
  if ([...xs.options].some(o => o.value === xc)) xs.value = xc;
  renderTokens();
}
$('#w-tokens').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  rec.tokens.splice(+b.dataset.rm, 1); save(); renderAssets();
});
$('#w-tform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  const a = $('#w-taddr').value.trim();
  if (!E.isAddress(a)) throw new Error('That is not a valid token address.');
  const addr = E.getAddress(a);
  if ((rec.tokens || []).some(t => t.addr === addr)) throw new Error('That token is already in your list.');
  if ((rec.tokens || []).length >= 20) throw new Error('The list holds up to 20 tokens.');
  const c = new E.Contract(addr, ERC20_ABI, provider);
  let symbol, decimals, bal;
  try { [symbol, decimals, bal] = await Promise.all([c.symbol(), c.decimals(), c.balanceOf(rec.wallet)]); }
  catch { throw new Error('No token found at that address on this network.'); }
  rec.tokens = [...(rec.tokens || []), { addr, symbol: tokenName(symbol), decimals: Number(decimals), bal: bal.toString() }]; save();
  $('#w-taddr').value = ''; renderAssets(); msg(`${symbol} added.`, 'ok');
}); });

function copy(btn) { navigator.clipboard?.writeText(rec.wallet).then(() => { const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = t), 1400); }).catch(() => {}); }
$('#w-copy').addEventListener('click', e => copy(e.currentTarget));
$('#w-copy2').addEventListener('click', e => copy(e.currentTarget));
// the faucet asks for the address, so it is copied on the way there
$('#w-faucet').addEventListener('click', () => { const ok = () => msg('Address copied. Paste it at the faucet and press Send tokens.', 'ok'); if (navigator.clipboard) navigator.clipboard.writeText(rec.wallet).then(ok).catch(() => msg('Copy your address first, the faucet asks for it.')); else msg('Copy your address first, the faucet asks for it.'); });

/* ---------- activity ---------- */
async function activity() {
  const latest = await provider.getBlockNumber();
  const logs = await provider.getLogs({ address: rec.wallet, fromBlock: Math.max(0, latest - 9000), toBlock: latest });
  const known = a => a === ZADDR ? ['ETH', 18] : (t => t ? [t.symbol, t.decimals] : null)((rec.tokens || []).find(t => t.addr === E.getAddress(a)));
  const rows = [];
  for (const l of logs.reverse().slice(0, 40)) {
    let p; try { p = WI.parseLog(l); } catch { continue; }
    if (!p) continue;
    let t, c, d;
    if (p.name === 'Deposited') { t = 'In'; c = 'in'; d = `${fmt(p.args.amount)} ETH from ${short(p.args.from)}`; }
    else if (p.name === 'Sent') { const k = known(p.args.token); t = 'Out'; c = 'out'; d = k ? `${fmt(p.args.amount, k[1])} ${k[0]} to ${short(p.args.to)}` : `Token transfer to ${short(p.args.to)}`; }
    else if (p.name === 'Called') { const isSwap = swapAddr && E.getAddress(p.args.to) === swapAddr; const kt = (rec.tokens || []).find(x => x.addr === E.getAddress(p.args.to)); t = isSwap ? 'Swap' : kt ? 'Allow' : 'Call'; c = 'out'; d = isSwap ? (p.args.value > 0n ? `Bought tokens with ${fmt(p.args.value)} ETH` : 'Sold tokens for ETH') : kt ? `${kt.symbol} allowed for swaps` : `Contract ${short(p.args.to)}`; }
    else if (p.name === 'Skipped') { t = 'Skipped'; c = 'skip'; d = `Not sent, ${SKIP[Number(p.args.reason)] || 'reason unknown'}`; }
    else if (p.name === 'Failed') { t = 'Failed'; c = 'skip'; d = `The other side rejected it (${short(p.args.to)})`; }
    else continue;
    rows.push(`<li><span class="t ${c}">${t}</span><span class="d">${esc(d)}</span>${chain.explorer ? `<a href="${esc(chain.explorer)}/tx/${esc(l.transactionHash)}" target="_blank" rel="noopener">View</a>` : '<span></span>'}</li>`);
  }
  $('#w-hist').innerHTML = rows.length ? rows.join('') : '<li class="vempty">Nothing yet.</li>';
}

/* ---------- sign and deliver ---------- */
// One operation, one one-time key. The signed message is stored before it leaves the browser,
// so the very same message can be sent again if it gets lost on the way.
async function signOp({ kind, to, token, amount, data, label, what }) {
  msg('Signing with your next one-time key...');
  await sleep(30);
  const fee = BigInt(info.fee || 0);
  if (fee > MAX_FEE) throw new Error('The server asks for a fee above the limit built into this page. Nothing was signed.');
  const dataHex = data || '0x';
  const n = Number(await wallet.nonce());
  // The server must never be able to talk this browser into using an older key again.
  if (n < (rec.hi || 0)) throw new Error('The server reports an older state of your wallet than this device has seen. Nothing was signed. Try again in a minute.');
  if ((await wallet.pkHash()) !== W.pkHash(wm, n)) throw new Error('This backup does not match the wallet on chain.');
  const gas = await opGas(kind, E.getAddress(to), token || ZADDR, amount, dataHex);
  const op = { kind, to: E.getAddress(to), token: token || ZADDR, amount: amount.toString(), fee: fee.toString(), gas: gas.toString(), nextPkHash: W.pkHash(wm, n + 1) };
  const digest = W.walletDigest({ chainId, wallet: rec.wallet, nonce: n, op: { ...op, amount, fee, gas }, data: E.getBytes(dataHex) });
  const onChain = await wallet.digestOf([op.kind, op.to, op.token, amount, fee, gas, op.nextPkHash], dataHex);
  if (onChain !== digest) throw new Error('The chain and this browser disagree about the message. Nothing was signed.');
  rec.signed = rec.signed || {};
  if (rec.signed[n] && rec.signed[n] !== digest) throw new Error('This one-time key already signed something else on this device. Reload the page and try again in a minute.');
  // Written down before the signature exists, so a crash in between can never lead to a second message for this key.
  rec.signed[n] = digest; rec.hi = Math.max(rec.hi || 0, n); for (const k of Object.keys(rec.signed)) if (+k < n - 50) delete rec.signed[k];
  save();
  if ((load() || {}).signed?.[n] !== digest) throw new Error('This browser could not save its key state. Nothing was signed. Free up storage or leave private mode.');
  const s = W.sign(wm, n, digest);
  const p = { idx: n, op, data: dataHex, seed: s.seed, sig: s.sig, label, what: what || 'transfer' };
  setPending(p);
  return p;
}

// How much gas the transfer or call inside the operation must get. It is part of the signed message, so nobody
// who delivers the operation can starve it of gas and waste the one-time key.
async function opGas(kind, to, token, amount, dataHex) {
  if (kind !== 1 && kind !== 3) return 0n;
  const tx = kind === 3 ? { from: rec.wallet, to, value: amount, data: dataHex }
    : token === ZADDR ? { from: rec.wallet, to, value: amount }
    : { from: rec.wallet, to: token, data: TI.encodeFunctionData('transfer', [to, amount]) };
  let g;
  try { g = (await provider.estimateGas(tx)) * 3n / 2n + 50000n; } catch { g = kind === 3 ? 700000n : 150000n; }
  if (g < 100000n) g = 100000n;
  if (g > maxOpGas) throw new Error('This action needs more gas than the gas server delivers. Nothing was signed.');
  return g;
}

// Returns 'ok', 'skip' or 'fail'. Throws when the delivery itself did not work.
async function deliver(p) {
  msg(`Delivering your signed ${p.what || 'transfer'}...`);
  let r;
  for (let i = 0; ; i++) {
    try { r = await api('/api/relay/send', { wallet: rec.wallet, op: p.op, data: p.data || '0x', seed: p.seed, sig: p.sig }); break; }
    catch (e) { if (i < 3 && /moment|few seconds/i.test(e.message)) { await sleep(2600); continue; } renderPending(); throw e; }
  }
  msg('Sent to the network. Waiting for it to land...');
  let receipt = null;
  for (let i = 0; i < 60 && !receipt; i++) { await sleep(1500); try { receipt = await provider.getTransactionReceipt(r.tx); } catch {} }
  if (!receipt) { renderPending(); throw new Error('It is on its way but not confirmed yet. The page updates on its own. Use "Send it again" only if it does not arrive.'); }
  if (receipt.status !== 1) { renderPending(); throw new Error('The network rejected the delivery. Your funds did not move. Use "Send it again".'); }
  setPending(null);
  let outcome = 'ok', why = '';
  for (const l of receipt.logs) {
    if (E.getAddress(l.address) !== E.getAddress(rec.wallet)) continue;
    let ev; try { ev = WI.parseLog(l); } catch { continue; }
    if (ev && ev.name === 'Skipped') { outcome = 'skip'; why = SKIP[Number(ev.args.reason)] || ''; }
    if (ev && ev.name === 'Failed') { outcome = 'fail'; }
  }
  await refresh(); activity().catch(() => {});
  return { outcome, why };
}
const KEY_NOTE = 'Your funds are still in the wallet. That one-time key is used up, the next one is ready.';

$('#w-resend').addEventListener('click', e => busy(e.currentTarget, async () => {
  const p = getPending(); if (!p) return renderPending();
  const n = await wallet.nonce();
  if (BigInt(p.idx) < n) { setPending(null); await refresh(); return msg('It already arrived.', 'ok'); }
  const r = await deliver(p);
  if (r.outcome === 'ok') msg(`Done. Your ${p.what || 'transfer'} (${p.label}) went through.`, 'ok');
  else msg(`It arrived, but nothing moved${r.why ? ' because ' + r.why : ''}. ${KEY_NOTE}`, 'err');
}));

/* ---------- send ---------- */
$('#w-sform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  msg('');
  if (getPending()) throw new Error('A signed action is still on its way. Use "Send it again" first.');
  const to = $('#w-to').value.trim();
  if (!E.isAddress(to)) throw new Error('That is not a valid recipient address.');
  if (E.getAddress(to) === E.getAddress(rec.wallet)) throw new Error('That is your own wallet address.');
  const asset = $('#w-asset').value;
  const tok = asset === 'eth' ? null : (rec.tokens || []).find(t => t.addr === asset);
  if (asset !== 'eth' && !tok) throw new Error('Pick an asset.');
  let amount;
  try { amount = E.parseUnits($('#w-amt').value.trim().replace(',', '.'), tok ? tok.decimals : 18); } catch { throw new Error('That amount is not a number.'); }
  if (amount <= 0n) throw new Error('Enter an amount above zero.');
  const fee = BigInt(info.fee || 0);
  const ethBal = await provider.getBalance(rec.wallet);
  if (tok) {
    const tb = await new E.Contract(tok.addr, ERC20_ABI, provider).balanceOf(rec.wallet);
    if (amount > tb) throw new Error(`The wallet only holds ${fmt(tb, tok.decimals)} ${tok.symbol}.`);
    if (fee > ethBal) throw new Error('The wallet needs a little ETH for the network fee.');
  } else if (amount + fee > ethBal) throw new Error(`The wallet only holds ${fmt(ethBal)} ETH.`);
  await ensureUnlocked($('#w-upw'));
  const label = `${fmt(amount, tok ? tok.decimals : 18)} ${tok ? tok.symbol : 'ETH'} to ${short(E.getAddress(to))}`;
  const p = await signOp({ kind: 1, to, token: tok ? tok.addr : ZADDR, amount, label, what: 'transfer' });
  $('#w-amt').value = '';
  const r = await deliver(p);
  if (r.outcome === 'ok') msg(`Done. ${fmt(amount, tok ? tok.decimals : 18)} ${tok ? tok.symbol : 'ETH'} sent to ${short(p.op.to)}.`, 'ok');
  else if (r.outcome === 'skip') msg(`Nothing was sent because ${r.why}. ${KEY_NOTE}`, 'err');
  else msg(`The recipient rejected the transfer. ${KEY_NOTE}`, 'err');
}); });

/* ---------- swap ---------- */
async function setupSwap() {
  const box = $('#w-xform');
  if (!swapAddr) { box.hidden = true; return; }
  if (!sw) {
    const c = new E.Contract(swapAddr, SWAP_ABI, provider);
    const [router, quoter, weth, bps] = await Promise.all([c.router(), c.quoter(), c.WETH(), c.feeBps()]);
    sw = { addr: swapAddr, router, weth, bps, quoter: new E.Contract(quoter, QUOTER_ABI, provider) };
    // the testnet stand-in exchange names its one test token, so add it to the list
    try {
      const t = E.getAddress(await new E.Contract(router, ['function token() view returns (address)'], provider).token());
      if (!(rec.tokens || []).some(x => x.addr === t)) {
        const tc = new E.Contract(t, ERC20_ABI, provider);
        const [symbol, decimals] = await Promise.all([tc.symbol(), tc.decimals()]);
        rec.tokens = [...(rec.tokens || []), { addr: t, symbol: tokenName(symbol), decimals: Number(decimals), bal: '0' }]; save(); renderAssets();
      }
    } catch {}
  }
  $('#w-xfee').textContent = (Number(sw.bps) / 100).toString();
  box.hidden = false; xLabels();
}
function xLabels() {
  const buy = $('#w-xdir').value === 'buy';
  const tok = (rec.tokens || []).find(t => t.addr === $('#w-xtoken').value);
  $('#w-xamt-label').textContent = buy ? 'You pay, in ETH' : `You sell, in ${tok ? tok.symbol : 'tokens'}`;
  $('#w-xamt').placeholder = buy ? '0.01' : '100';
}
async function getQuote() {
  quote = null;
  const buy = $('#w-xdir').value === 'buy';
  const tok = (rec.tokens || []).find(t => t.addr === $('#w-xtoken').value);
  if (!sw || !tok) return null;
  let amount;
  try { amount = E.parseUnits($('#w-xamt').value.trim().replace(',', '.'), buy ? 18 : tok.decimals); } catch { return null; }
  if (amount <= 0n) return null;
  const feeIn = buy ? amount * sw.bps / 10000n : 0n;
  const amountIn = amount - feeIn;
  let best = null;
  await Promise.all(TIERS.map(async tier => {
    try {
      const r = await sw.quoter.quoteExactInputSingle.staticCall([buy ? sw.weth : tok.addr, buy ? tok.addr : sw.weth, amountIn, tier, 0]);
      if (!best || r[0] > best.out) best = { tier, out: r[0] };
    } catch {}
  }));
  if (!best || best.out <= 0n) return null;
  const feeOut = buy ? 0n : best.out * sw.bps / 10000n;
  const get = best.out - feeOut;
  quote = { buy, tok, amount, tier: best.tier, get, fee: buy ? feeIn : feeOut, minOut: get * (10000n - SLIPPAGE_BPS) / 10000n };
  return quote;
}
function showQuote(q) {
  const el = $('#w-quote');
  if (!q) { el.textContent = $('#w-xamt').value.trim() ? 'No price found for this pair right now.' : ''; return; }
  el.textContent = `You get about ${fmt(q.get, q.buy ? q.tok.decimals : 18)} ${q.buy ? q.tok.symbol : 'ETH'}. QSHIELD fee ${fmt(q.fee)} ETH.`;
}
function askQuote() { clearTimeout(qTimer); xLabels(); qTimer = setTimeout(() => getQuote().then(showQuote).catch(() => showQuote(null)), 350); }
['#w-xdir', '#w-xtoken'].forEach(s => $(s).addEventListener('change', askQuote));
$('#w-xamt').addEventListener('input', askQuote);

$('#w-xform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  msg('');
  if (getPending()) throw new Error('A signed action is still on its way. Use "Send it again" first.');
  if (!(rec.tokens || []).length) throw new Error('Add a token to your list first.');
  const q = await getQuote(); showQuote(q);
  if (!q) throw new Error('Enter an amount, or pick a pair that has a price.');
  const relayFee = BigInt(info.fee || 0);
  const ethBal = await provider.getBalance(rec.wallet);
  const tc = new E.Contract(q.tok.addr, ERC20_ABI, provider);
  if (q.buy) { if (q.amount + relayFee > ethBal) throw new Error(`The wallet only holds ${fmt(ethBal)} ETH.`); }
  else {
    const tb = await tc.balanceOf(rec.wallet);
    if (q.amount > tb) throw new Error(`The wallet only holds ${fmt(tb, q.tok.decimals)} ${q.tok.symbol}.`);
    if (relayFee > ethBal) throw new Error('The wallet needs a little ETH for the network fee.');
  }
  await ensureUnlocked($('#w-xpw'));
  const pay = `${fmt(q.amount, q.buy ? 18 : q.tok.decimals)} ${q.buy ? 'ETH' : q.tok.symbol}`;
  const getTxt = `${fmt(q.get, q.buy ? q.tok.decimals : 18)} ${q.buy ? q.tok.symbol : 'ETH'}`;
  if (!q.buy && (await tc.allowance(rec.wallet, sw.addr)) < q.amount) {
    msg(`Step 1 of 2. Allowing the swap contract to take exactly ${pay}...`);
    const pa = await signOp({ kind: 3, to: q.tok.addr, amount: 0n, data: TI.encodeFunctionData('approve', [sw.addr, q.amount]), label: `allow ${q.tok.symbol} for swaps`, what: 'approval' });
    const ra = await deliver(pa);
    if (ra.outcome !== 'ok') throw new Error(`The approval did not go through${ra.why ? ' because ' + ra.why : ''}. ${KEY_NOTE}`);
    await sleep(2700);
  }
  const data = q.buy ? SI.encodeFunctionData('swapETHForToken', [q.tok.addr, q.tier, q.minOut]) : SI.encodeFunctionData('swapTokenForETH', [q.tok.addr, q.tier, q.amount, q.minOut]);
  const p = await signOp({ kind: 3, to: sw.addr, amount: q.buy ? q.amount : 0n, data, label: `${pay} for about ${getTxt}`, what: 'swap' });
  $('#w-xamt').value = ''; $('#w-quote').textContent = '';
  const r = await deliver(p);
  if (r.outcome === 'ok') msg(`Done. Swapped ${pay} for about ${getTxt}.`, 'ok');
  else if (r.outcome === 'skip') msg(`Nothing was swapped because ${r.why}. ${KEY_NOTE}`, 'err');
  else msg(`The swap did not go through, most likely because the price moved. ${KEY_NOTE}`, 'err');
}); });

/* ---------- tools ---------- */
$('#w-lock').addEventListener('click', () => { lock(); msg('Keys locked.'); });
$('#w-backup').addEventListener('click', () => { if (rec && rec.file) download(rec.file); });
$('#w-forget').addEventListener('click', () => {
  if (getPending()) return msg('A signed action is still on its way. Wait until it arrived before you remove the wallet from this device.', 'err');
  if (!confirm('Remove this wallet from this device? You can only get back in with your backup file and password.')) return;
  hideWords(); lock(); wipe(); rec = null; route();
});

boot().catch(() => { stepBar(0); show('q-soon'); });
})();
