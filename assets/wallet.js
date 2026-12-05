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
Object.assign(CFG, window.QS_WALLET_DEV || {});
const W = window.createWots(b => E.getBytes(E.keccak256(b)));
const ZADDR = E.ZeroAddress;
const ITER = 600000;
const AAD = new TextEncoder().encode('QSHIELD Wallet v1');
const APP = 'QSHIELD Wallet';
const LOCK_MS = 15 * 60 * 1000;

const OP = 'tuple(uint8 kind, address to, address token, uint256 amount, uint256 fee, bytes32 nextPkHash)';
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
const ERC20_ABI = ['function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)', 'function symbol() view returns (string)'];
const WI = new E.Interface(WALLET_ABI);
const SKIP = { 1: 'the recipient was not valid', 2: 'that token address is not a contract', 3: 'the wallet did not hold enough', 4: 'the daily limit was reached', 5: 'that token has a daily limit' };

let provider = null, chainId = 0, chain = null, info = null, factory = null, wallet = null;
let wm = null, lockTimer = null, rec = null, draft = null, timer = null;

/* ---------- ui helpers ---------- */
const msgEl = $('#w-msg');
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
async function aesKey(pw, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encrypt(secret, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, await aesKey(pw, salt), secret));
  return { app: APP, v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: hex(salt), iv: hex(iv), ct: hex(ct), pk0: W.pkHash(walletMaster(secret), 0) };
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
  wm = walletMaster(secret); secret.fill(0);
  $('#w-upw-wrap').hidden = true; $('#w-lock').hidden = false;
  clearTimeout(lockTimer); lockTimer = setTimeout(lock, LOCK_MS);
}
function lock() { if (wm) wm.fill(0); wm = null; $('#w-upw-wrap').hidden = false; $('#w-lock').hidden = true; }

/* ---------- start ---------- */
async function boot() {
  try { info = await api('/api/relay/info'); } catch { info = null; }
  const pinned = CFG.factory && E.isAddress(CFG.factory) ? CFG.factory : '';
  if (!info || !info.enabled || !(pinned || info.factory)) { stepBar(0); return show('q-soon'); }
  chainId = Number(info.chainId);
  chain = CFG.chains[chainId] || { name: 'Test network', explorer: '', faucet: '' };
  provider = new E.JsonRpcProvider(CFG.api + '/api/relay/rpc', chainId, { staticNetwork: true, batchMaxCount: 1 });
  factory = new E.Contract(pinned || info.factory, FACTORY_ABI, provider);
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
  rec = { file, wallet: '', tokens: [], signed: {} }; save();
  $('#w-pw1').value = $('#w-pw2').value = '';
  download(file);
  msg('Backup downloaded. Now prove you have it.', 'ok');
  stepBar(2); show('q-verify');
}); });

$('#w-redl').addEventListener('click', () => { if (rec && rec.file) download(rec.file); });

async function ensureWallet(pk0) {
  const addr = await factory.addressOf(pk0);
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
  const m = walletMaster(secret);
  if (W.pkHash(m, 0) !== rec.file.pk0) throw new Error('The backup does not match the keys. Start again.');
  const w = await ensureWallet(rec.file.pk0);
  rec.wallet = await w.getAddress(); save();
  $('#w-pw3').value = ''; $('#w-file').value = '';
  unlock(secret);
  route(); msg('Your wallet is live. Send some test ETH to it and try a transfer.', 'ok');
}); });

/* ---------- restore ---------- */
$('#q-restore').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  const file = await readFile($('#w-rfile'));
  const secret = await decrypt(file, $('#w-rpw').value);
  const m = walletMaster(secret);
  const pk0 = W.pkHash(m, 0);
  if (file.pk0 && file.pk0 !== pk0) throw new Error('The backup file is damaged.');
  msg('Looking for your wallet...');
  const w = await ensureWallet(pk0);
  const n = Number(await w.nonce());
  if ((await w.pkHash()) !== W.pkHash(m, n)) throw new Error('This backup does not match the wallet on chain.');
  rec = { file, wallet: await w.getAddress(), tokens: [], signed: {} }; save();
  $('#w-rpw').value = ''; $('#w-rfile').value = '';
  unlock(secret);
  route(); msg('Wallet restored on this device.', 'ok');
}); });

/* ---------- dashboard ---------- */
async function dash() {
  const a = rec.wallet;
  $('#w-addr').textContent = short(a); $('#w-addr').title = a; $('#w-addr2').textContent = a;
  $('#w-net').textContent = chain.name;
  const ex = $('#w-explorer'); if (chain.explorer) { ex.href = chain.explorer + '/address/' + a; ex.hidden = false; } else ex.hidden = true;
  const fa = $('#w-faucet'); if (chain.faucet) { fa.href = chain.faucet; fa.hidden = false; } else fa.hidden = true;
  const fee = BigInt(info.fee || 0), fe = $('#w-fee');
  fe.hidden = false; fe.textContent = fee > 0n ? `Network fee per action: ${fmt(fee)} ETH, taken from your wallet.` : 'Gas is on us while this runs on testnet.';
  renderAssets();
  await refresh();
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
  $('#w-ptext').textContent = `A signed transfer of ${p.label} to ${short(p.op.to)} has not arrived on chain yet. Send the same signed message again. A one-time key never signs a second, different message.`;
}

function renderTokens() {
  const ul = $('#w-tokens'), ts = rec.tokens || [];
  ul.innerHTML = ts.length ? ts.map((t, i) => `<li><b>${esc(t.symbol)}</b><span>${t.bal != null ? esc(fmt(BigInt(t.bal), t.decimals)) : ''}</span><button type="button" data-rm="${i}" aria-label="Remove ${esc(t.symbol)}">Remove</button></li>`).join('') : '<li class="vempty">No tokens added yet.</li>';
}
function renderAssets() {
  const sel = $('#w-asset'), cur = sel.value;
  sel.innerHTML = '<option value="eth">ETH</option>' + (rec.tokens || []).map(t => `<option value="${esc(t.addr)}">${esc(t.symbol)}</option>`).join('');
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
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
  rec.tokens = [...(rec.tokens || []), { addr, symbol: String(symbol).slice(0, 12), decimals: Number(decimals), bal: bal.toString() }]; save();
  $('#w-taddr').value = ''; renderAssets(); msg(`${symbol} added.`, 'ok');
}); });

function copy(btn) { navigator.clipboard?.writeText(rec.wallet).then(() => { const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = t), 1400); }).catch(() => {}); }
$('#w-copy').addEventListener('click', e => copy(e.currentTarget));
$('#w-copy2').addEventListener('click', e => copy(e.currentTarget));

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
    else if (p.name === 'Called') { t = 'Call'; c = 'out'; d = `Contract ${short(p.args.to)}`; }
    else if (p.name === 'Skipped') { t = 'Skipped'; c = 'skip'; d = `Not sent, ${SKIP[Number(p.args.reason)] || 'reason unknown'}`; }
    else if (p.name === 'Failed') { t = 'Failed'; c = 'skip'; d = `The other side rejected it (${short(p.args.to)})`; }
    else continue;
    rows.push(`<li><span class="t ${c}">${t}</span><span class="d">${esc(d)}</span>${chain.explorer ? `<a href="${esc(chain.explorer)}/tx/${esc(l.transactionHash)}" target="_blank" rel="noopener">View</a>` : '<span></span>'}</li>`);
  }
  $('#w-hist').innerHTML = rows.length ? rows.join('') : '<li class="vempty">Nothing yet.</li>';
}

/* ---------- send ---------- */
async function deliver(p) {
  msg('Delivering your signed transfer...');
  const r = await api('/api/relay/send', { wallet: rec.wallet, op: p.op, data: '0x', seed: p.seed, sig: p.sig });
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
  if (outcome === 'ok') msg(`Done. ${p.label} sent to ${short(p.op.to)}.`, 'ok');
  else if (outcome === 'skip') msg(`Nothing was sent because ${why}. Your funds are still in the wallet. That one-time key is used up, the next one is ready.`, 'err');
  else msg('The recipient rejected the transfer. Your funds are still in the wallet. That one-time key is used up, the next one is ready.', 'err');
}

$('#w-resend').addEventListener('click', e => busy(e.currentTarget, async () => {
  const p = getPending(); if (!p) return renderPending();
  const n = await wallet.nonce();
  if (BigInt(p.idx) < n) { setPending(null); await refresh(); return msg('It already arrived.', 'ok'); }
  await deliver(p);
}));

$('#w-sform').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => {
  msg('');
  if (getPending()) throw new Error('A signed transfer is still on its way. Use "Send it again" first.');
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

  if (!wm) {
    const pw = $('#w-upw').value;
    if (!pw) throw new Error('Enter your backup password to unlock your keys.');
    msg('Unlocking your keys...');
    unlock(await decrypt(rec.file, pw)); $('#w-upw').value = '';
  }
  msg('Signing with your next one-time key...');
  await sleep(30);
  const n = Number(await wallet.nonce());
  if ((await wallet.pkHash()) !== W.pkHash(wm, n)) throw new Error('This backup does not match the wallet on chain.');
  const op = { kind: 1, to: E.getAddress(to), token: tok ? tok.addr : ZADDR, amount: amount.toString(), fee: fee.toString(), nextPkHash: W.pkHash(wm, n + 1) };
  const digest = W.walletDigest({ chainId, wallet: rec.wallet, nonce: n, op: { ...op, amount, fee }, data: new Uint8Array(0) });
  const onChain = await wallet.digestOf([op.kind, op.to, op.token, amount, fee, op.nextPkHash], '0x');
  if (onChain !== digest) throw new Error('The chain and this browser disagree about the message. Nothing was signed.');
  rec.signed = rec.signed || {};
  if (rec.signed[n] && rec.signed[n] !== digest) throw new Error('This one-time key already signed another transfer on this device. Reload the page and try again in a minute.');
  const s = W.sign(wm, n, digest);
  const label = `${fmt(amount, tok ? tok.decimals : 18)} ${tok ? tok.symbol : 'ETH'}`;
  const p = { idx: n, op, seed: s.seed, sig: s.sig, label };
  rec.signed[n] = digest; for (const k of Object.keys(rec.signed)) if (+k < n - 5) delete rec.signed[k];
  save(); setPending(p);
  $('#w-amt').value = '';
  await deliver(p);
}); });

/* ---------- tools ---------- */
$('#w-lock').addEventListener('click', () => { lock(); msg('Keys locked.'); });
$('#w-backup').addEventListener('click', () => { if (rec && rec.file) download(rec.file); });
$('#w-forget').addEventListener('click', () => {
  if (getPending()) return msg('A signed transfer is still on its way. Wait until it arrived before you remove the wallet from this device.', 'err');
  if (!confirm('Remove this wallet from this device? You can only get back in with your backup file and password.')) return;
  lock(); wipe(); rec = null; route();
});

boot().catch(() => { stepBar(0); show('q-soon'); });
})();
