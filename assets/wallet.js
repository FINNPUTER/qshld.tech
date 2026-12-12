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
  'event Failed(uint8 indexed kind, address indexed to, address token, uint256 amount)',
  'event HashApproved(bytes32 indexed hash)'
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
// Mainnet beta: the most ETH one action may move (0 = no cap). The page cap and the server cap, whichever is lower.
let maxValue = 0n;
const APPROVE_SEL = '0x095ea7b3';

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
function wipe() { try { localStorage.removeItem(key()); localStorage.removeItem(key() + ':pending'); localStorage.removeItem(key() + ':hist'); } catch {} }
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
  if (!!chain.mainnet !== (CFG.net === 'main')) return stop('The server runs on a different network than the one picked here.');
  // Contract addresses written into this page win over anything the server says.
  const pinF = E.isAddress(chain.factory || '') ? E.getAddress(chain.factory) : '';
  const pinS = E.isAddress(chain.swap || '') ? E.getAddress(chain.swap) : '';
  const srvF = E.isAddress(info.factory || '') ? E.getAddress(info.factory) : '';
  const srvS = E.isAddress(info.swap || '') ? E.getAddress(info.swap) : '';
  if (pinF && srvF && pinF !== srvF) return stop('The server reports a different wallet contract than this page expects.');
  if (!(pinF || srvF)) { stepBar(0); return show('q-soon'); }
  // With real money the page only works with contract addresses written into it.
  if (chain.mainnet && !pinF) return stop('This page has no wallet contract for mainnet yet.');
  if (chain.mainnet) {
    const caps = [BigInt(chain.maxValueWei || 0), BigInt(info.maxValue || 0)].filter(x => x > 0n);
    maxValue = caps.length ? caps.reduce((a, b) => a < b ? a : b) : 50000000000000000n;
    netMainUI();
  }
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
    const r = await api('/api/relay/create', { pkHash: pk0, tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })() });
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
           : chain.mainnet ? 'Your wallet is live on mainnet. Send a small amount of ETH on Robinhood Chain to it. You can also write down 24 recovery words, see "Recovery words" below.'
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
  fe.hidden = false; fe.textContent = fee > 0n ? `Network fee per action: ${fmt(fee)} ETH, taken from your wallet.` : chain.mainnet ? 'Gas is on us for now.' : 'Gas is on us while this runs on testnet.';
  renderAssets();
  await refresh();
  setupSwap().catch(() => {});
  activity().catch(() => {});
  dappsStart().catch(() => { $('#w-apps').hidden = !info.wcProjectId; });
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

const T_ = s => (window.QS_T ? window.QS_T(s) : s);
function renderTokens() {
  const ul = $('#w-tokens'), ts = rec.tokens || [];
  ul.innerHTML = ts.length ? ts.map((t, i) => `<li><b>${esc(t.symbol)}</b><span>${t.bal != null ? esc(fmt(BigInt(t.bal), t.decimals)) : ''}</span><button type="button" data-rm="${i}" aria-label="Remove ${esc(t.symbol)}">Remove</button></li>`).join('') : '<li class="vempty">No tokens added yet.</li>';
}
function renderAssets() {
  const sel = $('#w-asset'), cur = sel.value;
  sel.innerHTML = '<option value="eth">ETH</option>' + (rec.tokens || []).map(t => `<option value="${esc(t.addr)}">${esc(t.symbol)}</option>`).join('');
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  const xs = $('#w-xtoken'), xc = xs.value;
  xs.innerHTML = (rec.tokens || []).map(t => `<option value="${esc(t.addr)}">${esc(t.symbol)}</option>`).join('') + (sw && sw.relay ? `<option value="other">${esc(T_('+ Other token (paste address)'))}</option>` : '');
  if ([...xs.options].some(o => o.value === xc)) xs.value = xc;
  renderTokens();
}
$('#w-tokens').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  rec.tokens.splice(+b.dataset.rm, 1); save(); renderAssets();
});
// Adds a token by its contract address. Used by the token list and by the swap box.
async function addTokenAddr(a) {
  a = (a || '').trim();
  if (!E.isAddress(a)) throw new Error('That is not a valid token address.');
  const addr = E.getAddress(a);
  const have = (rec.tokens || []).find(t => t.addr === addr);
  if (have) return { tok: have, existed: true };
  if ((rec.tokens || []).length >= 20) throw new Error('The list holds up to 20 tokens.');
  const c = new E.Contract(addr, ERC20_ABI, provider);
  let symbol, decimals, bal;
  try { [symbol, decimals, bal] = await Promise.all([c.symbol(), c.decimals(), c.balanceOf(rec.wallet)]); }
  catch { throw new Error('No token found at that address on this network.'); }
  const tok = { addr, symbol: tokenName(symbol), decimals: Number(decimals), bal: bal.toString() };
  rec.tokens = [...(rec.tokens || []), tok]; save(); renderAssets();
  return { tok, existed: false };
}
$('#w-tform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  const r = await addTokenAddr($('#w-taddr').value);
  if (r.existed) throw new Error('That token is already in your list.');
  $('#w-taddr').value = ''; msg(`${r.tok.symbol} added.`, 'ok');
}); });
// Swap box: paste any token's contract address and it is picked right away.
function xAddToken(btn) { busy(btn, async () => {
  const r = await addTokenAddr($('#w-xaddr').value);
  $('#w-xtoken').value = r.tok.addr; $('#w-xaddr').value = '';
  msg(`${r.tok.symbol} picked. Anyone can make a token with any name, so check the address.`, 'ok');
  askQuote();
}); }
$('#w-xaddbtn').addEventListener('click', e => xAddToken(e.currentTarget));
$('#w-xaddr').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); xAddToken($('#w-xaddbtn')); } });

function copy(btn) { navigator.clipboard?.writeText(rec.wallet).then(() => { const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = t), 1400); }).catch(() => {}); }
$('#w-copy').addEventListener('click', e => copy(e.currentTarget));
$('#w-copy2').addEventListener('click', e => copy(e.currentTarget));
// the faucet asks for the address, so it is copied on the way there
$('#w-faucet').addEventListener('click', () => { const ok = () => msg('Address copied. Paste it at the faucet and press Send tokens.', 'ok'); if (navigator.clipboard) navigator.clipboard.writeText(rec.wallet).then(ok).catch(() => msg('Copy your address first, the faucet asks for it.')); else msg('Copy your address first, the faucet asks for it.'); });

/* ---------- activity ---------- */
// The chain keeps everything, but one log query may only cover a short stretch of blocks.
// So the app keeps what it has seen on this device and only asks for what is new.
const HIST_SPAN = 9000, HIST_CATCHUP = 30, HIST_MAX = 200;
function histGet() { try { return JSON.parse(localStorage.getItem(key() + ':hist') || 'null') || { to: 0, rows: [] }; } catch { return { to: 0, rows: [] }; } }
function histSet(h) { try { localStorage.setItem(key() + ':hist', JSON.stringify(h)); } catch {} }
let histBusy = false;
async function activity() {
  if (histBusy) return; histBusy = true;
  try {
    const latest = await provider.getBlockNumber();
    const h = histGet();
    let from = h.to ? h.to + 1 : Math.max(0, latest - HIST_SPAN);
    // after a long break: catch up in steps, newest first, older gaps are on the explorer
    if (latest - from > HIST_SPAN * HIST_CATCHUP) { from = latest - HIST_SPAN * HIST_CATCHUP; h.gap = true; }
    const seen = new Set(h.rows.map(r => r.id));
    for (let end = latest; end >= from; end -= HIST_SPAN) {
      const start = Math.max(from, end - HIST_SPAN + 1);
      const logs = await provider.getLogs({ address: rec.wallet, fromBlock: start, toBlock: end });
      for (const l of logs) {
        const id = l.transactionHash + ':' + l.index;
        if (seen.has(id)) continue;
        let p; try { p = WI.parseLog(l); } catch { continue; }
        if (!p) continue;
        const r = histRow(p, l); if (!r) continue;
        seen.add(id); h.rows.push({ id, b: l.blockNumber, i: l.index, tx: l.transactionHash, ...r });
      }
    }
    h.rows.sort((x, y) => y.b - x.b || y.i - x.i);
    h.rows = h.rows.slice(0, HIST_MAX); h.to = latest; histSet(h);
    histRender(h);
  } finally { histBusy = false; }
}
function histRow(p, l) {
  const known = a => a === ZADDR ? ['ETH', 18] : (t => t ? [t.symbol, t.decimals] : null)((rec.tokens || []).find(t => t.addr === E.getAddress(a)));
  if (p.name === 'Deposited') return { t: 'In', c: 'in', d: `${fmt(p.args.amount)} ETH from ${short(p.args.from)}` };
  if (p.name === 'Sent') { const k = known(p.args.token); return { t: 'Out', c: 'out', d: k ? `${fmt(p.args.amount, k[1])} ${k[0]} to ${short(p.args.to)}` : `Token transfer to ${short(p.args.to)}` }; }
  if (p.name === 'Called') { const isSwap = swapAddr && E.getAddress(p.args.to) === swapAddr; const kt = (rec.tokens || []).find(x => x.addr === E.getAddress(p.args.to)); return { t: isSwap ? 'Swap' : kt ? 'Allow' : 'Call', c: 'out', d: isSwap ? (p.args.value > 0n ? `Bought tokens with ${fmt(p.args.value)} ETH` : 'Sold tokens for ETH') : kt ? `${kt.symbol} allowed for swaps` : `Contract ${short(p.args.to)}` }; }
  if (p.name === 'Skipped') return { t: 'Skipped', c: 'skip', d: `Not sent, ${SKIP[Number(p.args.reason)] || 'reason unknown'}` };
  if (p.name === 'HashApproved') return { t: 'Signed', c: 'out', d: 'Message approved for an app' };
  if (p.name === 'Failed') return { t: 'Failed', c: 'skip', d: `The other side rejected it (${short(p.args.to)})` };
  return null;
}
function histRender(h) {
  const rows = h.rows.map(r => `<li><span class="t ${esc(r.c)}">${esc(r.t)}</span><span class="d">${esc(r.d)}</span>${chain.explorer ? `<a href="${esc(chain.explorer)}/tx/${esc(r.tx)}" target="_blank" rel="noopener">View</a>` : '<span></span>'}</li>`);
  $('#w-hist').innerHTML = rows.length ? rows.join('') : '<li class="vempty">Nothing yet.</li>';
  const all = $('#w-histall');
  if (all && chain.explorer) { all.href = `${chain.explorer}/address/${rec.wallet}`; all.hidden = false; }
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
  return { outcome, why, tx: r.tx };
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
  if (!tok) capCheck(amount);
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
function capCheck(v) { if (maxValue > 0n && v > maxValue) throw new Error(`During the beta one action can move at most ${fmt(maxValue)} ETH.`); }
// Mainnet: swaps run through Relay. Tokens from the page's list are added once so they are there to pick.
async function setupRelaySwap() {
  const box = $('#w-xform');
  for (const t of (chain.tokens || [])) {
    if (!E.isAddress(t) || (rec.tokens || []).some(x => x.addr === E.getAddress(t))) continue;
    try {
      const tc = new E.Contract(E.getAddress(t), ERC20_ABI, provider);
      const [symbol, decimals] = await Promise.all([tc.symbol(), tc.decimals()]);
      rec.tokens = [...(rec.tokens || []), { addr: E.getAddress(t), symbol: tokenName(symbol), decimals: Number(decimals), bal: '0' }]; save(); renderAssets();
    } catch {}
  }
  sw = { relay: true, bps: BigInt(info.swapFeeBps || 0) };
  $('#w-xfee').textContent = (Number(sw.bps) / 100).toString();
  $('#w-xnote-test').hidden = true; $('#w-xnote-main').hidden = false;
  $('#w-xadd').hidden = false; renderAssets();
  box.hidden = false; xLabels();
}
async function relayQuote(buy, tok, amount) {
  const r = await api('/api/swap/quote', { wallet: rec.wallet, buy, token: tok.addr, amount: amount.toString() });
  if (!r || !Array.isArray(r.steps) || !r.steps.length) return null;
  let get; try { get = BigInt(r.out || 0); } catch { get = 0n; }
  if (get <= 0n) return null;
  return { relay: true, buy, tok, amount, get, steps: r.steps, feeBps: BigInt(r.feeBps || 0), tier: String(r.tier || '') };
}
// Every step the swap service hands over is checked here before it can be signed. The worst a wrong step
// could do is spend what this swap is about anyway: the ETH you pay, or the tokens you sell.
function checkRelaySteps(q) {
  let total = 0n, swaps = 0;
  const out = [];
  for (const st of q.steps) {
    if (!E.isAddress(st.to) || typeof st.data !== 'string' || !/^0x([0-9a-f]{2})*$/i.test(st.data)) throw new Error('The swap route looks wrong. Nothing was signed.');
    let v; try { v = BigInt(st.value || 0); } catch { throw new Error('The swap route looks wrong. Nothing was signed.'); }
    const to = E.getAddress(st.to);
    if (to === E.getAddress(rec.wallet)) throw new Error('The swap route looks wrong. Nothing was signed.');
    const sel = st.data.slice(0, 10).toLowerCase();
    if (sel === APPROVE_SEL) {
      if (q.buy || to !== q.tok.addr || v !== 0n) throw new Error('The swap route asks for an approval it should not need. Nothing was signed.');
      const [, amt] = TI.decodeFunctionData('approve', st.data);
      if (amt > q.amount) throw new Error('The swap route asks to approve more than you sell. Nothing was signed.');
      out.push({ to, data: st.data, value: 0n, approve: true });
      continue;
    }
    if (to === q.tok.addr) throw new Error('The swap route looks wrong. Nothing was signed.');
    total += v; swaps++;
    out.push({ to, data: st.data, value: v, approve: false });
  }
  if (!swaps || total !== (q.buy ? q.amount : 0n)) throw new Error('The swap route does not match your amount. Nothing was signed.');
  if (Array.isArray(chain.relayTargets) && chain.relayTargets.length) {
    const ok = chain.relayTargets.map(a => E.getAddress(a));
    for (const s2 of out) if (!s2.approve && !ok.includes(s2.to)) throw new Error('The swap route uses a contract this page does not know. Nothing was signed.');
  }
  return out;
}

async function setupSwap() {
  const box = $('#w-xform');
  if (info.relaySwap && chain.mainnet) return setupRelaySwap();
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
  if (sw.relay) { quote = await relayQuote(buy, tok, amount); return quote; }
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
  if (q.relay) {
    const got = `${fmt(q.get, q.buy ? q.tok.decimals : 18)} ${q.buy ? q.tok.symbol : 'ETH'}`, pct = (Number(q.feeBps) / 100).toString();
    el.textContent = q.tier ? `You get about ${got}. QSHIELD fee ${pct}% for holding ${q.tier} $QSHLD, already included.` : `You get about ${got}. QSHIELD fee ${pct}%, already included.`;
    return;
  }
  el.textContent = `You get about ${fmt(q.get, q.buy ? q.tok.decimals : 18)} ${q.buy ? q.tok.symbol : 'ETH'}. QSHIELD fee ${fmt(q.fee)} ETH.`;
}
function askQuote() { clearTimeout(qTimer); xLabels(); qTimer = setTimeout(() => getQuote().then(showQuote).catch(() => showQuote(null)), 350); }
$('#w-xtoken').addEventListener('change', e => {
  if (e.target.value !== 'other') return;
  const first = (rec.tokens || [])[0]; e.target.value = first ? first.addr : '';
  const f = $('#w-xaddr'); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); f.focus();
  f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 1400);
}, true);
['#w-xdir', '#w-xtoken'].forEach(s => $(s).addEventListener('change', askQuote));
$('#w-xamt').addEventListener('input', askQuote);

$('#w-xform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  msg('');
  if (getPending()) throw new Error('A signed action is still on its way. Use "Send it again" first.');
  if (!(rec.tokens || []).length) throw new Error('Add a token to your list first.');
  const q = await getQuote(); showQuote(q);
  if (!q) throw new Error('Enter an amount, or pick a pair that has a price.');
  if (q.relay) return relaySwap(q);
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

async function relaySwap(q) {
  if (q.buy) capCheck(q.amount);
  else if (q.get > 0n) capCheck(q.get);
  const steps = checkRelaySteps(q);
  const relayFee = BigInt(info.fee || 0);
  const ethBal = await provider.getBalance(rec.wallet);
  if (q.buy) { if (q.amount + relayFee * BigInt(steps.length) > ethBal) throw new Error(`The wallet only holds ${fmt(ethBal)} ETH.`); }
  else {
    const tb = await new E.Contract(q.tok.addr, ERC20_ABI, provider).balanceOf(rec.wallet);
    if (q.amount > tb) throw new Error(`The wallet only holds ${fmt(tb, q.tok.decimals)} ${q.tok.symbol}.`);
    if (relayFee * BigInt(steps.length) > ethBal) throw new Error('The wallet needs a little ETH for the network fee.');
  }
  await ensureUnlocked($('#w-xpw'));
  const pay = `${fmt(q.amount, q.buy ? 18 : q.tok.decimals)} ${q.buy ? 'ETH' : q.tok.symbol}`;
  const getTxt = `${fmt(q.get, q.buy ? q.tok.decimals : 18)} ${q.buy ? q.tok.symbol : 'ETH'}`;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i], tag = steps.length > 1 ? `Step ${i + 1} of ${steps.length}. ` : '';
    msg(tag + (st.approve ? `Allowing the swap to take exactly ${pay}...` : 'Signing the swap...'));
    const p = await signOp({ kind: 3, to: st.to, amount: st.value, data: st.data, label: st.approve ? `allow ${q.tok.symbol} for swaps` : `${pay} for about ${getTxt}`, what: st.approve ? 'approval' : 'swap' });
    if (!st.approve) { $('#w-xamt').value = ''; $('#w-quote').textContent = ''; }
    const r = await deliver(p);
    if (r.outcome !== 'ok') {
      if (st.approve) throw new Error(`The approval did not go through${r.why ? ' because ' + r.why : ''}. ${KEY_NOTE}`);
      if (r.outcome === 'skip') return msg(`Nothing was swapped because ${r.why}. ${KEY_NOTE}`, 'err');
      return msg(`The swap did not go through, most likely because the price moved. ${KEY_NOTE}`, 'err');
    }
    if (st.approve) await sleep(2700);
  }
  msg(`Done. Swapped ${pay} for about ${getTxt}.`, 'ok');
}

/* ---------- network ---------- */
function netMainUI() {
  const bar = document.querySelector('.tn-bar'); if (bar) { bar.textContent = 'Mainnet beta. Not audited. Keep small amounts.'; bar.classList.add('tn-main'); }
  const b = $('#w-beta'); if (b) { b.hidden = false; $('#w-cap').textContent = fmt(maxValue); }
  const rt = $('#w-rtest'); if (rt) rt.hidden = true;
  const it = $('#w-intro'); if (it) it.textContent = 'About one minute. This is the mainnet beta with real money. Keep small amounts. Nothing to install.';
}
(function netSwitch() {
  const box = $('#w-netsw'); if (!box) return;
  if (!CFG.nets || !CFG.nets.main) return;
  box.hidden = false;
  $$('button[data-net]', box).forEach(b => {
    b.classList.toggle('on', b.dataset.net === CFG.net);
    b.setAttribute('aria-pressed', b.dataset.net === CFG.net ? 'true' : 'false');
    b.addEventListener('click', () => {
      if (b.dataset.net === CFG.net) return;
      if (rec && chainId && getPending()) return msg('A signed action is still on its way. Wait until it arrived before you switch networks.', 'err');
      try { localStorage.setItem('qs-net', b.dataset.net); } catch {}
      const u = new URL(location.href); u.searchParams.set('net', b.dataset.net); location.href = u.toString();
    });
  });
})();

/* ---------- tools ---------- */
$('#w-lock').addEventListener('click', () => { lock(); msg('Keys locked.'); });
$('#w-backup').addEventListener('click', () => { if (rec && rec.file) download(rec.file); });
$('#w-forget').addEventListener('click', () => {
  if (getPending()) return msg('A signed action is still on its way. Wait until it arrived before you remove the wallet from this device.', 'err');
  if (!confirm('Remove this wallet from this device? You can only get back in with your backup file and password.')) return;
  dappsForget().catch(() => {}); hideWords(); lock(); wipe(); rec = null; route();
});

/* ---------- apps (WalletConnect) ----------
   Apps can only ask. Every request opens a window here, and nothing is signed without the user pressing Approve.
   Transactions become a signed call (operation 3) or transfer (operation 1). A message becomes an approved hash
   (operation 4), which apps check through ERC-1271. Permits and orders are refused, because an approved permit
   would let someone else take tokens later. */
let wk = null, wkStarting = null;
const reqQueue = []; let reqBusy = false;
const WC_METHODS = ['eth_sendTransaction', 'personal_sign', 'eth_signTypedData_v4', 'eth_signTypedData', 'wallet_switchEthereumChain'];
const RISKY_TYPED = /permit|order|delegat|authoriz|approv|transfer|withdraw|grant/i;
const caip = () => `eip155:${chainId}`;
const appName = meta => { const n = String((meta && meta.name) || 'An app').replace(/[^\x20-\x7e]/g, '').trim().slice(0, 40) || 'An app'; return n; };
const appHost = meta => { try { return new URL(meta.url).host; } catch { return 'unknown site'; } };

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load the connect module.')); document.head.appendChild(s); });
}
async function dappsStart() {
  if (!info.wcProjectId) { $('#w-apps').hidden = true; return null; }
  $('#w-apps').hidden = false;
  if (wk) return wk;
  if (wkStarting) return wkStarting;
  wkStarting = (async () => {
    if (!window.QSWC) await loadScript('/assets/walletconnect.min.js');
    const { Core, WalletKit } = window.QSWC;
    const core = new Core({ projectId: info.wcProjectId, telemetryEnabled: false, customStoragePrefix: 'qs-wc-' + chainId });
    const k = await WalletKit.init({ core, metadata: { name: APP, description: 'A wallet that signs with one-time hash keys.', url: 'https://qshld.tech', icons: ['https://qshld.tech/icon-192.png'] } });
    k.on('session_proposal', p => queueReq({ type: 'proposal', p }));
    k.on('session_request', r => queueReq({ type: 'request', r }));
    k.on('session_delete', () => renderSessions());
    wk = k; renderSessions();
    // requests that came in while the page was closed
    try { for (const r of k.getPendingSessionRequests() || []) queueReq({ type: 'request', r }); } catch {}
    return k;
  })();
  try { return await wkStarting; } finally { wkStarting = null; }
}

function renderSessions() {
  const ul = $('#w-sessions'); if (!wk) { ul.innerHTML = ''; return; }
  const ss = Object.values(wk.getActiveSessions() || {});
  ul.innerHTML = ss.map(s => `<li><span><b>${esc(appName(s.peer.metadata))}</b><small>${esc(appHost(s.peer.metadata))}</small></span><button type="button" class="vmini warn" data-topic="${esc(s.topic)}">Disconnect</button></li>`).join('') || '<li class="vempty">No apps connected.</li>';
}
$('#w-sessions').addEventListener('click', e => {
  const b = e.target.closest('[data-topic]'); if (!b || !wk) return;
  wk.disconnectSession({ topic: b.dataset.topic, reason: window.QSWC.getSdkError('USER_DISCONNECTED') }).catch(() => {}).finally(renderSessions);
});
async function dappsForget() {
  if (!wk) return;
  for (const s of Object.values(wk.getActiveSessions() || {})) { try { await wk.disconnectSession({ topic: s.topic, reason: window.QSWC.getSdkError('USER_DISCONNECTED') }); } catch {} }
  renderSessions();
}

async function pair(uri) {
  uri = String(uri || '').trim();
  if (!/^wc:[0-9a-f]{64}@2\?/i.test(uri)) throw new Error('That is not a WalletConnect link. It starts with wc: and comes from the app.');
  const k = await dappsStart(); if (!k) throw new Error('Connecting apps is not switched on yet.');
  msg('Connecting to the app...');
  await k.pair({ uri });
  msg('');
}
$('#w-wcform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => { await pair($('#w-wcuri').value); $('#w-wcuri').value = ''; }); });

/* QR scan with the camera, read in this browser */
let camStream = null, camLoop = 0;
function camStop() { cancelAnimationFrame(camLoop); if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; $('#w-wcvideo').hidden = true; }
$('#w-wcstop').addEventListener('click', camStop);
$('#w-wcscan').addEventListener('click', e => busy(e.currentTarget, async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('This browser has no camera access. Copy the link from the app instead.');
  await dappsStart(); if (!window.QSWC) return;
  camStop();
  try { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch { throw new Error('The camera is blocked. Allow it for qshld.tech, or copy the link from the app instead.'); }
  const v = $('#w-wccam'); v.srcObject = camStream; $('#w-wcvideo').hidden = false; await v.play();
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const tick = () => {
    if (!camStream) return;
    if (v.videoWidth) {
      const w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth); c.width = w; c.height = h; x.drawImage(v, 0, 0, w, h);
      const r = window.QSWC.jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (r && /^wc:/i.test(r.data)) { camStop(); pair(r.data).catch(err => msg(niceError(err), 'err')); return; }
    }
    camLoop = requestAnimationFrame(tick);
  };
  tick();
}));

/* the request window */
function queueReq(item) { reqQueue.push(item); nextReq(); }
async function nextReq() {
  if (reqBusy || !reqQueue.length) return;
  reqBusy = true;
  const item = reqQueue.shift();
  try { item.type === 'proposal' ? await onProposal(item.p) : await onRequest(item.r); }
  catch (e) { msg(niceError(e), 'err'); }
  finally { reqBusy = false; closeReq(); nextReq(); }
}
let reqResolve = null;
function askUser({ app, verified, title, body, warn, needPw, okText, okEnabled = true }) {
  const m = $('#w-req');
  $('#w-req-app').innerHTML = `${esc(app)}${verified}`;
  $('#w-req-title').textContent = title;
  $('#w-req-body').innerHTML = body;
  const w = $('#w-req-warn'); w.hidden = !warn; w.textContent = warn || '';
  $('#w-req-pwwrap').hidden = !needPw || !!wm; $('#w-req-pw').value = '';
  const ok = $('#w-req-ok'); ok.textContent = okText || 'Approve'; ok.hidden = !okEnabled; ok.disabled = false;
  $('#w-req-no').textContent = okEnabled ? 'Reject' : 'Close';
  m.hidden = false; document.body.classList.add('wmodal-open');
  (okEnabled ? ok : $('#w-req-no')).focus();
  return new Promise(r => { reqResolve = r; });
}
function closeReq() { $('#w-req').hidden = true; document.body.classList.remove('wmodal-open'); $('#w-req-pw').value = ''; }
$('#w-req-no').addEventListener('click', () => { if (reqResolve) { const r = reqResolve; reqResolve = null; r(false); } });
$('#w-req-ok').addEventListener('click', () => { if (reqResolve) { const r = reqResolve; reqResolve = null; r(true); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#w-req').hidden && reqResolve) { const r = reqResolve; reqResolve = null; r(false); } });

function verifiedTag(ctx) {
  const v = ctx && ctx.verified;
  if (v && v.isScam) return ' <em class="bad">Known scam site</em>';
  if (v && v.validation === 'VALID') return ' <em class="ok">Verified</em>';
  if (v && v.validation === 'INVALID') return ' <em class="bad">Site does not match</em>';
  return ' <em>Not verified</em>';
}

async function onProposal(p) {
  const { buildApprovedNamespaces, getSdkError } = window.QSWC;
  const meta = p.params.proposer.metadata, ctx = p.verifyContext;
  const reject = reason => wk.rejectSession({ id: p.id, reason: getSdkError(reason) }).catch(() => {});
  if (ctx && ctx.verified && ctx.verified.isScam) {
    await askUser({ app: appName(meta), verified: verifiedTag(ctx), title: 'Blocked', body: `<p>${esc(appHost(meta))} is on the WalletConnect list of scam sites. The connection was refused.</p>`, okEnabled: false });
    return reject('USER_REJECTED');
  }
  let ns;
  try {
    ns = buildApprovedNamespaces({ proposal: p.params, supportedNamespaces: { eip155: { chains: [caip()], methods: WC_METHODS, events: ['accountsChanged', 'chainChanged'], accounts: [`${caip()}:${rec.wallet}`] } } });
  } catch {
    await askUser({ app: appName(meta), verified: verifiedTag(ctx), title: 'Network not supported', body: `<p>This app wants a network this wallet does not run on. The wallet only runs on ${esc(chain.name)}. Switch the app to that network and connect again.</p>`, okEnabled: false });
    return reject('UNSUPPORTED_CHAINS');
  }
  const yes = await askUser({ app: appName(meta), verified: verifiedTag(ctx), title: 'Connect to this app?',
    body: `<dl class="wreq-dl"><dt>Site</dt><dd>${esc(appHost(meta))}</dd><dt>Network</dt><dd>${esc(chain.name)}</dd></dl><p>The app sees your wallet address and can ask you to approve actions. It cannot move anything on its own.</p>`,
    warn: ctx && ctx.verified && ctx.verified.validation === 'INVALID' ? 'This request does not come from the site it names. Only connect if you opened the app yourself.' : '',
    okText: 'Connect' });
  if (!yes) return reject('USER_REJECTED');
  await wk.approveSession({ id: p.id, namespaces: ns });
  renderSessions();
  msg(`Connected to ${appName(meta)}.`, 'ok');
}

const ERC20_SEL = { '0x095ea7b3': 'approve', '0xa9059cbb': 'transfer', '0x23b872dd': 'transferFrom', '0xa22cb465': 'setApprovalForAll' };
async function describeTx(to, value, data) {
  const rows = [`<dt>To</dt><dd><code>${esc(to)}</code></dd>`];
  if (value > 0n) rows.push(`<dt>Sends</dt><dd>${esc(fmt(value))} ETH</dd>`);
  let warn = '';
  const sel = data.length >= 10 ? data.slice(0, 10).toLowerCase() : '';
  const kind = ERC20_SEL[sel];
  let tok = null;
  if (kind) { try { const c = new E.Contract(to, ERC20_ABI, provider); const [sym, dec] = await Promise.all([c.symbol(), c.decimals()]); tok = { sym: tokenName(sym), dec: Number(dec) }; } catch {} }
  if (kind === 'approve' || kind === 'transfer') {
    try {
      const [who, amt] = TI.decodeFunctionData(kind, data);
      const unlimited = amt >= (1n << 255n);
      const amtTxt = unlimited ? 'unlimited' : tok ? `${fmt(amt, tok.dec)} ${tok.sym}` : amt.toString();
      rows.push(kind === 'approve' ? `<dt>Allows</dt><dd><code>${esc(who)}</code> to take ${esc(amtTxt)}</dd>` : `<dt>Transfers</dt><dd>${esc(amtTxt)} to <code>${esc(who)}</code></dd>`);
      if (kind === 'approve' && unlimited) warn = 'This lets that address take all of this token from your wallet, now and later. Only approve it for an app you trust.';
    } catch {}
  } else if (kind === 'setApprovalForAll') { rows.push('<dt>Action</dt><dd>Hand over all items of this collection</dd>'); warn = 'This lets someone else move every item of this collection out of your wallet.'; }
  else if (kind === 'transferFrom') rows.push('<dt>Action</dt><dd>Move tokens</dd>');
  else if (data !== '0x') rows.push(`<dt>Action</dt><dd>Contract call <code>${esc(sel || data.slice(0, 10))}</code></dd>`);
  return { body: `<dl class="wreq-dl">${rows.join('')}</dl><p class="wreq-note">Signed with your next one-time key. The gas is on us.</p>`, warn };
}

async function onRequest(r) {
  const { getSdkError } = window.QSWC;
  const { topic, id, params } = r; const { request, chainId: reqChain } = params;
  const session = (wk.getActiveSessions() || {})[topic];
  const meta = session ? session.peer.metadata : null, ctx = r.verifyContext;
  const answer = result => wk.respondSessionRequest({ topic, response: { id, jsonrpc: '2.0', result } });
  const fail = (code, message) => wk.respondSessionRequest({ topic, response: { id, jsonrpc: '2.0', error: { code, message } } }).catch(() => {});
  const method = request.method, args = Array.isArray(request.params) ? request.params : [];
  if (reqChain && reqChain !== caip()) return fail(4901, 'This wallet only runs on ' + chain.name + '.');
  if (method === 'wallet_switchEthereumChain') { const want = args[0] && Number(args[0].chainId); return want === chainId ? answer(null) : fail(4902, 'This wallet only runs on ' + chain.name + '.'); }
  if (!WC_METHODS.includes(method)) return fail(4200, 'QSHIELD Wallet does not support ' + String(method).slice(0, 40) + '.');
  if (getPending()) return fail(-32000, 'A signed action of this wallet is still on its way. Try again in a minute.');

  let plan;
  if (method === 'eth_sendTransaction') {
    const tx = args[0] || {};
    if (tx.from && (!E.isAddress(tx.from) || E.getAddress(tx.from) !== E.getAddress(rec.wallet))) return fail(4100, 'That is not this wallet.');
    if (!tx.to || !E.isAddress(tx.to)) return fail(-32602, 'QSHIELD Wallet cannot deploy contracts.');
    const to = E.getAddress(tx.to);
    if (to === E.getAddress(rec.wallet)) return fail(-32602, 'An app may not call the wallet itself.');
    let value; try { value = BigInt(tx.value || 0); } catch { return fail(-32602, 'Bad value.'); }
    const data = tx.data || tx.input || '0x';
    if (!/^0x([0-9a-f]{2})*$/i.test(data) || data.length > 2 + 2 * 19000) return fail(-32602, 'Bad call data.');
    const code = await provider.getCode(to);
    if (code === '0x' && data !== '0x') return fail(-32602, 'That address is not a contract.');
    const bal = await provider.getBalance(rec.wallet), fee = BigInt(info.fee || 0);
    if (maxValue > 0n && value > maxValue) return fail(-32000, `During the beta one action can move at most ${fmt(maxValue)} ETH.`);
    if (value + fee > bal) return fail(-32000, `The wallet only holds ${fmt(bal)} ETH.`);
    const d = await describeTx(to, value, data);
    plan = { title: 'Approve this transaction?', ...d,
      op: code === '0x' ? { kind: 1, to, token: ZADDR, amount: value, label: `${fmt(value)} ETH to ${short(to)}`, what: 'transfer' }
                        : { kind: 3, to, token: ZADDR, amount: value, data, label: `${appName(meta)} on ${short(to)}`, what: 'app transaction' },
      result: tx => tx };
  } else {
    let hash, shown;
    if (method === 'personal_sign') {
      // the standard order is [message, address], some apps still send [address, message]
      const swapArgs = E.isAddress(String(args[0] || '')) && args[1] != null && E.getAddress(args[0]) === E.getAddress(rec.wallet);
      const raw = String((swapArgs ? args[1] : args[0]) || '');
      let text = raw;
      if (/^0x([0-9a-f]{2})*$/i.test(raw)) { try { text = E.toUtf8String(raw); } catch { text = raw; } }
      if (/[\x00-\x08\x0e-\x1f]/.test(text)) text = raw;
      hash = E.hashMessage(/^0x([0-9a-f]{2})*$/i.test(raw) ? E.getBytes(raw) : raw);
      shown = `<pre class="wreq-msg">${esc(text.slice(0, 2000))}</pre>`;
    } else {
      let td; try { td = typeof args[1] === 'string' ? JSON.parse(args[1]) : args[1]; } catch { return fail(-32602, 'Bad typed data.'); }
      if (!td || !td.types || !td.primaryType || !td.domain) return fail(-32602, 'Bad typed data.');
      if (RISKY_TYPED.test(td.primaryType) || Object.keys(td.types).some(t => t !== 'EIP712Domain' && RISKY_TYPED.test(t)))
        return fail(4001, 'QSHIELD Wallet does not sign permits or orders. Use a normal transaction instead.');
      const types = { ...td.types }; delete types.EIP712Domain;
      try { hash = E.TypedDataEncoder.hash(td.domain, types, td.message); } catch { return fail(-32602, 'Bad typed data.'); }
      if (td.domain.chainId != null && Number(td.domain.chainId) !== chainId) return fail(4901, 'That message is for another network.');
      shown = `<pre class="wreq-msg">${esc(JSON.stringify(td.message, null, 2).slice(0, 2000))}</pre>`;
    }
    plan = { title: 'Sign this message?', body: `${shown}<p class="wreq-note">This app checks the signature on chain, so the message is approved with your next one-time key and stays approved. Gas is on us.</p>`,
      warn: '', op: { kind: 4, to: rec.wallet, token: ZADDR, amount: 0n, data: hash, label: `message for ${appName(meta)}`, what: 'message' }, result: () => '0x' };
  }
  const yes = await askUser({ app: appName(meta), verified: verifiedTag(ctx), title: plan.title, body: plan.body, warn: plan.warn, needPw: true });
  if (!yes) return fail(4001, 'Rejected in QSHIELD Wallet.');
  $('#w-req-ok').disabled = true;
  try {
    if (!wm) await ensureUnlocked($('#w-req-pw'));
    closeReq();
    const p = await signOp(plan.op);
    const res = await deliver(p);
    if (res.outcome !== 'ok') { msg(res.outcome === 'skip' ? `Nothing happened because ${res.why}. ${KEY_NOTE}` : `The app's contract rejected it. ${KEY_NOTE}`, 'err'); return fail(-32000, res.outcome === 'skip' ? 'Not executed: ' + res.why : 'The contract call failed.'); }
    msg(`Done. ${plan.op.kind === 4 ? 'Message signed' : 'Transaction sent'} for ${appName(meta)}.`, 'ok');
    return answer(plan.result(res.tx));
  } catch (e) { fail(-32000, niceError(e)); throw e; }
}

boot().catch(() => { stepBar(0); show('q-soon'); });
})();
