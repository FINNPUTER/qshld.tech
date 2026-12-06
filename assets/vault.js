(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Never run inside another page. A hidden frame could trick someone into clicking through a withdrawal.
if (window.top !== window.self) { document.documentElement.hidden = true; return; }
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ================= page effects ================= */

let lenis = null;
if (!RM && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
  const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  lenis.on('scroll', onScroll);
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const t = $(a.getAttribute('href')); if (!t) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(t, { offset: -20, duration: 1.4 }); else t.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
}));

$$('[data-split]').forEach(h => {
  let i = 0; const out = document.createDocumentFragment();
  const add = (word, cls) => {
    const w = document.createElement('span'); w.className = 'w';
    const s = document.createElement('span'); s.textContent = word; s.style.setProperty('--i', i++);
    if (cls) s.className = cls;
    w.appendChild(s); out.appendChild(w); out.appendChild(document.createTextNode(' '));
  };
  [...h.childNodes].forEach(n => n.textContent.split(/\s+/).filter(Boolean).forEach(w => add(w, n.nodeType === 3 ? '' : n.className)));
  h.textContent = ''; h.appendChild(out);
});

function countUp(el) {
  const to = +el.dataset.to || 0;
  if (RM) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 1800;
  const step = t => { const p = clamp((t - t0) / dur, 0, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const el = e.target; el.classList.add('in');
  $$('.count', el).forEach(c => { if (!c.dataset.done) { c.dataset.done = 1; countUp(c); } });
  io.unobserve(el);
}), { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
$$('.rv, [data-split]').forEach(el => { if (!el.closest('.hero')) io.observe(el); });
setTimeout(() => $$('.hero .rv, .hero [data-split]').forEach(el => el.classList.add('in')), 150);

document.addEventListener('pointermove', e => {
  const c = e.target.closest && e.target.closest('.spot'); if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
}, { passive: true });

const hero = $('#hero');
if (!RM) hero.addEventListener('pointermove', e => {
  hero.style.setProperty('--px', (e.clientX / innerWidth - .5) * -24 + 'px');
  hero.style.setProperty('--py', (e.clientY / innerHeight - .5) * -16 + 'px');
}, { passive: true });

function loadVideo(v) {
  if (v.dataset.loaded) return; v.dataset.loaded = 1;
  v.addEventListener('canplay', () => { v.classList.add('ready'); v.play().catch(() => {}); }, { once: true });
  v.addEventListener('error', () => v.remove(), { once: true });
  v.src = v.dataset.src; v.load();
}
const vio = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting) { loadVideo(v); if (v.classList.contains('ready')) v.play().catch(() => {}); }
  else if (v.classList.contains('ready')) v.pause();
}), { rootMargin: '300px' });
if (!RM) $$('video[data-src]').forEach(v => { if (v.hasAttribute('data-eager')) loadVideo(v); vio.observe(v); });

const prog = $('#progress'), navwrap = $('#navwrap');
let lastY = 0;
function onScroll() {
  const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
  prog.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
  navwrap.classList.toggle('hide', y > lastY && y > 300);
  lastY = y;
}
addEventListener('scroll', () => { if (!lenis) requestAnimationFrame(onScroll); }, { passive: true });
onScroll();

/* click sparks */
const cv = $('#sparks'), cx = cv.getContext('2d');
let sparks = [], sparkRun = false;
function sizeCv() { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
sizeCv(); addEventListener('resize', sizeCv);
function sparkLoop(t) {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  sparks = sparks.filter(s => t - s.t0 < 520);
  sparks.forEach(s => {
    const p = (t - s.t0) / 520, e = 1 - Math.pow(1 - p, 3), r1 = 6 + 26 * e, r2 = r1 + 10 * (1 - p);
    cx.strokeStyle = `rgba(243,209,156,${1 - p})`; cx.lineWidth = 2;
    cx.beginPath(); cx.moveTo(s.x + Math.cos(s.a) * r1, s.y + Math.sin(s.a) * r1); cx.lineTo(s.x + Math.cos(s.a) * r2, s.y + Math.sin(s.a) * r2); cx.stroke();
  });
  if (sparks.length) requestAnimationFrame(sparkLoop); else { sparkRun = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
}
if (!RM) document.addEventListener('click', e => {
  if (!e.target.closest('.btn,.vcard,.vmini')) return;
  const t0 = performance.now();
  for (let i = 0; i < 9; i++) sparks.push({ x: e.clientX, y: e.clientY, a: (Math.PI * 2 * i) / 9, t0 });
  if (!sparkRun) { sparkRun = true; requestAnimationFrame(sparkLoop); }
});


/* burn demo */
(() => {
  const row = $('#bd-row'); if (!row) return;
  const log = $('#bd-log'), balEl = $('#bd-bal'), usedEl = $('#bd-used');
  const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
  let tiles = [], next = 0, bal = 10, busy = false;
  const add = () => {
    const i = tiles.length, el = document.createElement('div');
    el.className = 'bt'; el.innerHTML = `<small>CODE #${i + 1}</small><code>0x${rnd()}</code><em>Waiting</em>`;
    row.appendChild(el); tiles.push(el);
  };
  for (let i = 0; i < 8; i++) add();
  const paint = () => tiles.forEach((t, i) => {
    t.classList.toggle('next', i === next);
    if (i === next) t.querySelector('em').textContent = 'Ready';
  });
  const say = (t, cls) => { const li = document.createElement('li'); li.textContent = t; if (cls) li.className = cls; log.prepend(li); while (log.children.length > 4) log.lastChild.remove(); };
  const center = el => row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2, behavior: RM ? 'auto' : 'smooth' });
  paint();
  $('#bd-go').addEventListener('click', () => {
    if (busy) return;
    if (bal <= 0) { say('Vault is empty. Reload the page to refill the demo.', 'no'); return; }
    busy = true;
    const t = tiles[next];
    t.classList.add('signing'); t.querySelector('em').textContent = 'Signing';
    setTimeout(() => {
      t.classList.remove('signing', 'next'); t.classList.add('used', 'burn'); t.querySelector('em').textContent = 'Burned';
      setTimeout(() => t.classList.remove('burn'), 800);
      bal -= 1; balEl.textContent = (bal / 10).toFixed(2) + ' ETH';
      usedEl.textContent = next + 1;
      say(`Code #${next + 1} signed 0.1 ETH out and is now burned. Code #${next + 2} takes over.`, 'ok');
      next++;
      if (tiles.length - next < 5) { add(); add(); }
      paint(); center(tiles[next]); busy = false;
    }, RM ? 50 : 1000);
  });
  $('#bd-steal').addEventListener('click', () => {
    if (!next) { say('Nothing to steal yet. Make a withdrawal first.'); return; }
    const i = Math.floor(Math.random() * next), t = tiles[i];
    t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); center(t);
    say(`Rejected. Code #${i + 1} is already burned, the vault ignores it. Your funds stay put.`, 'no');
  });
})();

/* ================= vault app ================= */

const E = window.ethers, CFG = window.QS_VAULT;
if (!E || !window.createWots || !CFG) return;
const W = window.createWots(b => E.getBytes(E.keccak256(b)));
const ZERO = E.ZeroHash, ZADDR = E.ZeroAddress;
const ITER = 600000;
const AAD = new TextEncoder().encode('QSHIELD Vault v1');
const LOCK_MS = 15 * 60 * 1000;

const FACTORY_ABI = [
  'function create(bytes32 firstPkHash, bytes32 firstRecoveryPkHash, uint256 recoveryDelay) returns (address)',
  'event VaultCreated(address indexed vault, address indexed creator, bytes32 indexed firstPkHash, bool recovery)'
];
const OP = 'tuple(uint8 kind, address to, address token, uint256 amount, bytes32 data, bytes32 nextPkHash)';
const VAULT_ABI = [
  `function execute(${OP} op, bytes32 seed, bytes32[67] sig)`,
  `function digestMain(${OP} op) view returns (bytes32)`,
  'function nonce() view returns (uint256)',
  'function pkHash() view returns (bytes32)',
  'event Deposited(address indexed from, uint256 amount)',
  'event KeyUsed(uint8 indexed keyType, uint256 indexed nonce, bytes32 nextPkHash)',
  'event Withdrawn(address indexed token, address indexed to, uint256 amount)',
  'event WithdrawSkipped(address indexed token, address indexed to, uint256 amount, uint8 reason)',
  'event TransferFailed(address indexed token, address indexed to, uint256 amount)',
  'error BadSignature()', 'error BadNextKey()', 'error OutOfGas()', 'error Reentrancy()'
];
const ERC20_ABI = ['function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)', 'function symbol() view returns (string)'];
const VI = new E.Interface(VAULT_ABI);
const SKIP = { 1: 'the recipient was empty', 2: 'that token address is not a contract', 3: 'the vault did not hold enough', 4: 'the daily limit was reached' };

let provider = null, signer = null, chainId = 0, chain = null;
let master = null, lockTimer = null, rec = null;
// Every network gets its own one-time keys from the same backup, so one key can never be valid on two networks.
const km = m => W.subMaster(m, 'VAULT_CHAIN_' + chainId);

/* ---------- ui helpers ---------- */
const msgEl = $('#v-msg');
function msg(t, kind = '') { msgEl.textContent = t || ''; msgEl.className = 'vmsg' + (kind ? ' ' + kind : ''); }
function show(id) { $$('.vp', $('#vapp')).forEach(p => (p.hidden = p.id !== id)); }
function stepBar(n) { $$('#v-bar li').forEach(li => { const s = +li.dataset.s; li.classList.toggle('done', s < n); li.classList.toggle('now', s === n); }); }
async function busy(btn, fn) {
  if (btn.disabled) return;
  btn.disabled = true; btn.classList.add('busy');
  try { await fn(); } catch (e) { msg(niceError(e), 'err'); } finally { btn.disabled = false; btn.classList.remove('busy'); }
}
function niceError(e) {
  if (isRejected(e)) return 'You cancelled in your wallet. Nothing was sent.';
  const data = e?.data || e?.info?.error?.data || e?.error?.data;
  if (data) { try { const p = VI.parseError(data); if (p) return 'The vault rejected it: ' + p.name + '.'; } catch {} }
  const m = e?.shortMessage || e?.reason || e?.message || String(e);
  if (/insufficient funds/i.test(m)) return 'Your wallet does not have enough test ETH for gas.';
  return m.length > 220 ? m.slice(0, 220) + '...' : m;
}
const isRejected = e => e?.code === 'ACTION_REJECTED' || e?.code === 4001 || e?.info?.error?.code === 4001;
const short = a => a.slice(0, 6) + '...' + a.slice(-4);
const fmt = (v, d = 18) => { const s = E.formatUnits(v, d); const [i, f = ''] = s.split('.'); const ff = f.replace(/0+$/, '').slice(0, 6); return ff ? `${i}.${ff}` : i; };

/* ---------- storage (per network) ---------- */
const key = () => 'qs-vault-v1:' + chainId;
function load() { try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch { return null; } }
function save() { try { localStorage.setItem(key(), JSON.stringify(rec)); } catch {} }
function wipe() { try { localStorage.removeItem(key()); localStorage.removeItem(key() + ':pending'); } catch {} }
function getPending() { try { return JSON.parse(localStorage.getItem(key() + ':pending') || 'null'); } catch { return null; } }
function setPending(p) { try { p ? localStorage.setItem(key() + ':pending', JSON.stringify(p)) : localStorage.removeItem(key() + ':pending'); } catch {} }

/* ---------- encryption (PBKDF2 + AES-GCM, all in the browser) ---------- */
const hex = b => E.hexlify(b);
const unhex = h => E.getBytes(h);
async function aesKey(pw, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encrypt(secret, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, await aesKey(pw, salt), secret));
  return { app: 'QSHIELD Vault', v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: hex(salt), iv: hex(iv), ct: hex(ct), pk0: W.pkHash(km(secret), 0) };
}
async function decrypt(file, pw) {
  if (!file || file.app !== 'QSHIELD Vault' || !file.ct) throw new Error('This is not a QSHIELD Vault backup file.');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(file.iv), additionalData: AAD }, await aesKey(pw, unhex(file.salt)), unhex(file.ct));
    const s = new Uint8Array(pt); if (s.length !== 32) throw 0; return s;
  } catch { throw new Error('Wrong password, or the file is damaged.'); }
}
function download(file) {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `qshield-vault-backup-${file.pk0.slice(2, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function readFile(input) {
  const f = input.files && input.files[0];
  if (!f) throw new Error('Pick your backup file first.');
  try { return JSON.parse(await f.text()); } catch { throw new Error('That file could not be read.'); }
}
function unlock(secret) {
  master = secret; $('#v-upw-wrap').hidden = true; $('#v-lock').hidden = false;
  clearTimeout(lockTimer); lockTimer = setTimeout(lock, LOCK_MS);
}
function lock() { if (master) master.fill(0); master = null; $('#v-upw-wrap').hidden = false; $('#v-lock').hidden = true; }

/* ---------- wallet ---------- */
async function connect(ask) {
  if (!window.ethereum) { $('#v-nowallet').hidden = false; return; }
  // On page load only look, never ask: the browser wallet pops up only after a click on Connect.
  const accs = await window.ethereum.request({ method: ask ? 'eth_requestAccounts' : 'eth_accounts' });
  if (!Array.isArray(accs) || !accs.length) { provider = null; return route(); }
  provider = new E.BrowserProvider(window.ethereum, 'any');
  signer = await provider.getSigner(accs[0]);
  chainId = Number((await provider.getNetwork()).chainId);
  route();
}
if (window.ethereum && window.ethereum.on) {
  window.ethereum.on('chainChanged', () => location.reload());
  window.ethereum.on('accountsChanged', () => connect(false).catch(() => {}));
}
async function switchNet() {
  const id = CFG.defaultChain, c = CFG.chains[id], hexId = '0x' + id.toString(16);
  try { await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexId }] }); }
  catch (e) {
    if (e?.code !== 4902 && !/unrecognized|not added|unknown chain/i.test(e?.message || '')) throw e;
    await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [{ chainId: hexId, chainName: c.name, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: [c.rpc], blockExplorerUrls: [c.explorer] }] });
  }
}

/* ---------- routing ---------- */
function route() {
  msg('');
  if (!provider) { stepBar(1); return show('p-connect'); }
  chain = CFG.chains[chainId];
  if (!chain) { stepBar(1); $('#v-netname').textContent = CFG.chains[CFG.defaultChain].name; return show('p-network'); }
  if (!chain.factory) { stepBar(1); $('#v-soonnet').textContent = chain.name; $('#v-faucet').href = chain.faucet; return show('p-soon'); }
  rec = load();
  if (!rec) { stepBar(2); return show('p-start'); }
  if (!rec.verified) { stepBar(3); return show('p-verify'); }
  if (!rec.vault) { stepBar(4); return show('p-create'); }
  stepBar(5); show('p-dash'); dash();
}

/* ---------- create keys ---------- */
$('#v-connect').addEventListener('click', e => busy(e.currentTarget, () => connect(true)));
$('#v-switch').addEventListener('click', e => busy(e.currentTarget, switchNet));
$('#v-new').addEventListener('click', () => { stepBar(2); show('p-new'); });
$('#v-restore').addEventListener('click', () => { stepBar(2); show('p-restore'); });
$$('[data-back]').forEach(b => b.addEventListener('click', () => route()));

$('#p-new').addEventListener('submit', e => {
  e.preventDefault();
  busy($('button[type=submit]', e.currentTarget), async () => {
    const a = $('#v-pw1').value, b = $('#v-pw2').value;
    if (a.length < 10) throw new Error('Use at least 10 characters.');
    if (a !== b) throw new Error('The passwords do not match.');
    msg('Making your keys...');
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const file = await encrypt(secret, a);
    rec = { enc: file, verified: false, vault: null };
    save(); unlock(secret); download(file);
    $('#v-pw1').value = $('#v-pw2').value = '';
    msg('Backup downloaded. Now prove you have it.', 'ok');
    stepBar(3); show('p-verify');
  });
});
$('#v-redl').addEventListener('click', () => rec && download(rec.enc));

$('#p-verify').addEventListener('submit', e => {
  e.preventDefault();
  busy($('button[type=submit]', e.currentTarget), async () => {
    const file = await readFile($('#v-file'));
    if (file.ct !== rec.enc.ct) throw new Error('That is a different backup file. Pick the one that just downloaded.');
    msg('Checking...');
    unlock(await decrypt(file, $('#v-pw3').value));
    rec.verified = true; save();
    $('#v-pw3').value = '';
    msg('Backup confirmed.', 'ok');
    stepBar(4); show('p-create');
  });
});

$('#v-create').addEventListener('click', e => busy(e.currentTarget, async () => {
  const factory = new E.Contract(chain.factory, FACTORY_ABI, signer);
  msg('Confirm in your wallet...');
  const tx = await factory.create(rec.enc.pk0, ZERO, 0);
  msg('Deploying your vault...');
  const r = await tx.wait();
  const log = r.logs.map(l => { try { return factory.interface.parseLog(l); } catch { return null; } }).find(l => l && l.name === 'VaultCreated');
  if (!log) throw new Error('The vault was created but its address could not be read. Use restore with your backup.');
  rec.vault = log.args.vault; rec.block = r.blockNumber; save();
  msg('Your vault is live.', 'ok');
  route();
}));

/* ---------- restore ---------- */
$('#p-restore').addEventListener('submit', e => {
  e.preventDefault();
  busy($('button[type=submit]', e.currentTarget), async () => {
    const file = await readFile($('#v-rfile'));
    msg('Unlocking...');
    const secret = await decrypt(file, $('#v-rpw').value);
    const pk0 = W.pkHash(km(secret), 0);
    let vault = $('#v-raddr').value.trim(), block = chain.fromBlock || 0;
    if (!vault) {
      msg('Looking for your vault...');
      try {
        const factory = new E.Contract(chain.factory, FACTORY_ABI, provider);
        const logs = await factory.queryFilter(factory.filters.VaultCreated(null, null, pk0), chain.fromBlock || 0);
        if (logs.length) { vault = logs[logs.length - 1].args.vault; block = logs[logs.length - 1].blockNumber; }
      } catch {}
    }
    if (!vault) { $('#v-raddr-wrap').hidden = false; throw new Error('Could not find the vault automatically. Paste its address and try again.'); }
    if (!E.isAddress(vault)) throw new Error('That vault address is not valid.');
    const v = new E.Contract(vault, VAULT_ABI, provider);
    const n = Number(await v.nonce());
    if ((await v.pkHash()) !== W.pkHash(km(secret), n)) throw new Error('This backup does not control that vault.');
    rec = { enc: file, verified: true, vault: E.getAddress(vault), block };
    save(); unlock(secret);
    $('#v-rpw').value = '';
    msg('Vault restored.', 'ok');
    route();
  });
});

/* ---------- dashboard ---------- */
const vaultC = () => new E.Contract(rec.vault, VAULT_ABI, signer);
async function dash() {
  $('#v-addr').textContent = rec.vault;
  $('#v-explorer').href = `${chain.explorer}/address/${rec.vault}`;
  $('#v-lock').hidden = !master; $('#v-upw-wrap').hidden = !!master;
  try {
    const [bal, n] = await Promise.all([provider.getBalance(rec.vault), vaultC().nonce()]);
    $('#v-bal').textContent = fmt(bal) + ' ETH';
    $('#v-keys').textContent = `${n} one-time key${n == 1n ? '' : 's'} used`;
    await renderPending(Number(n));
  } catch (e) { msg(niceError(e), 'err'); }
  history();
}
async function renderPending(n) {
  const p = getPending(), box = $('#v-pending');
  if (!p || p.vault !== rec.vault) { box.hidden = true; return; }
  if (n === undefined) n = Number(await vaultC().nonce());
  if (n > p.nonce) { setPending(null); box.hidden = true; return; }
  const amt = p.token === ZADDR ? fmt(BigInt(p.op.amount)) + ' ETH' : fmt(BigInt(p.op.amount), p.decimals ?? 18) + ' ' + (p.symbol || 'tokens');
  $('#v-ptext').textContent = `A signed withdrawal of ${amt} to ${short(p.op.to)} is waiting. ${p.sent ? 'It may already be on its way. ' : ''}It goes out with the exact same signature and cannot be changed. That rule is what keeps one-time keys safe.`;
  box.hidden = false;
}

async function history() {
  const ul = $('#v-hist');
  try {
    const logs = await provider.getLogs({ address: rec.vault, fromBlock: rec.block || chain.fromBlock || 0, toBlock: 'latest' });
    const rows = logs.map(l => { try { return { p: VI.parseLog(l), h: l.transactionHash }; } catch { return null; } }).filter(x => x && x.p && x.p.name !== 'KeyUsed').reverse().slice(0, 25);
    if (!rows.length) { ul.innerHTML = '<li class="vempty">Nothing yet.</li>'; return; }
    ul.innerHTML = rows.map(({ p, h }) => {
      const a = p.args, link = `<a href="${chain.explorer}/tx/${h}" target="_blank" rel="noopener">tx</a>`;
      const tok = a.token && a.token !== ZADDR ? ' token' : ' ETH';
      if (p.name === 'Deposited') return `<li><span class="t in">In</span><span class="d">${fmt(a.amount)} ETH from ${short(a.from)}</span>${link}</li>`;
      if (p.name === 'Withdrawn') return `<li><span class="t out">Out</span><span class="d">${a.token === ZADDR ? fmt(a.amount) + ' ETH' : a.amount + ' token units'} to ${short(a.to)}</span>${link}</li>`;
      if (p.name === 'WithdrawSkipped') return `<li><span class="t skip">Skipped</span><span class="d">Key used, nothing sent: ${SKIP[a.reason] || 'not possible'}</span>${link}</li>`;
      if (p.name === 'TransferFailed') return `<li><span class="t skip">Refused</span><span class="d">Recipient refused${tok}, funds stayed in the vault</span>${link}</li>`;
      return '';
    }).join('');
  } catch { ul.innerHTML = '<li class="vempty">History is not available on this network right now.</li>'; }
}

$('#v-copy').addEventListener('click', async e => { try { await navigator.clipboard.writeText(rec.vault); e.target.textContent = 'Copied'; setTimeout(() => (e.target.textContent = 'Copy'), 1500); } catch {} });
$('#v-backup').addEventListener('click', () => rec && download(rec.enc));
$('#v-lock').addEventListener('click', () => { lock(); msg('Keys locked.'); });
let forgetArmed = false;
$('#v-forget').addEventListener('click', e => {
  if (!forgetArmed) { forgetArmed = true; e.target.textContent = 'Click again: only do this if you have the backup'; setTimeout(() => { forgetArmed = false; e.target.textContent = 'Remove from this browser'; }, 5000); return; }
  lock(); wipe(); rec = null; forgetArmed = false; e.target.textContent = 'Remove from this browser'; route();
});

/* deposit */
$('#v-dform').addEventListener('submit', e => {
  e.preventDefault();
  busy($('button[type=submit]', e.currentTarget), async () => {
    let v; try { v = E.parseEther($('#v-damt').value.trim()); } catch { throw new Error('Enter an amount like 0.01'); }
    if (v <= 0n) throw new Error('Enter an amount above zero.');
    msg('Confirm in your wallet...');
    const tx = await signer.sendTransaction({ to: rec.vault, value: v });
    msg('Depositing...'); await tx.wait();
    $('#v-damt').value = ''; msg('Deposit arrived.', 'ok'); dash();
  });
});

/* withdraw */
$('#v-wasset').addEventListener('change', e => { $('#v-wtoken-wrap').hidden = e.target.value !== 'token'; });
$('#v-wtoken').addEventListener('change', async e => {
  const info = $('#v-tinfo'); info.textContent = '';
  if (!E.isAddress(e.target.value.trim()) || !rec) return;
  try {
    const t = new E.Contract(e.target.value.trim(), ERC20_ABI, provider);
    const [sym, dec, bal] = await Promise.all([t.symbol(), t.decimals(), t.balanceOf(rec.vault)]);
    info.textContent = `${sym}, vault holds ${fmt(bal, Number(dec))}`;
  } catch { info.textContent = 'not a readable token'; }
});

$('#v-wform').addEventListener('submit', e => {
  e.preventDefault();
  busy($('button[type=submit]', e.currentTarget), async () => {
    if (getPending()) { await renderPending(); throw new Error('Finish the waiting withdrawal first.'); }
    const to = $('#v-wto').value.trim();
    if (!E.isAddress(to)) throw new Error('Enter a valid recipient address.');
    let token = ZADDR, decimals = 18, symbol = 'ETH';
    if ($('#v-wasset').value === 'token') {
      token = $('#v-wtoken').value.trim();
      if (!E.isAddress(token)) throw new Error('Enter the token contract address.');
      const t = new E.Contract(token, ERC20_ABI, provider);
      try { [decimals, symbol] = await Promise.all([t.decimals().then(Number), t.symbol()]); } catch { throw new Error('That address is not a readable ERC-20 token.'); }
    }
    let amount; try { amount = E.parseUnits($('#v-wamt').value.trim(), decimals); } catch { throw new Error('Enter an amount like 0.005'); }
    if (amount <= 0n) throw new Error('Enter an amount above zero.');

    // check the balance before a key gets used
    const have = token === ZADDR ? await provider.getBalance(rec.vault) : await new E.Contract(token, ERC20_ABI, provider).balanceOf(rec.vault);
    if (amount > have) throw new Error(`The vault only holds ${fmt(have, decimals)} ${symbol}.`);

    if (!master) { msg('Unlocking your keys...'); unlock(await decrypt(rec.enc, $('#v-upw').value)); $('#v-upw').value = ''; }

    const vault = vaultC();
    const n = Number(await vault.nonce());
    msg('Signing with your one-time key...');
    await new Promise(r => setTimeout(r, 30));
    if ((await vault.pkHash()) !== W.pkHash(km(master), n)) throw new Error('The keys in this browser do not match the vault. Nothing was signed.');
    const op = { kind: 1, to: E.getAddress(to), token: E.getAddress(token), amount, data: ZERO, nextPkHash: W.pkHash(km(master), n + 1) };
    const local = W.digest({ chainId, vault: rec.vault, keyType: 0, nonce: n, op });
    const onchain = await vault.digestMain(op);
    if (local !== onchain) throw new Error('Safety check failed: the message to sign did not match the contract. Nothing was signed.');
    const s = W.sign(km(master), n, local);
    const p = { vault: rec.vault, nonce: n, token: op.token, decimals, symbol, op: { ...op, amount: amount.toString() }, seed: s.seed, sig: s.sig, sent: false };
    setPending(p);
    await send(p);
  });
});

async function send(p) {
  const op = { ...p.op, amount: BigInt(p.op.amount) };
  try {
    msg('Confirm the gas payment in your wallet...');
    const tx = await vaultC().execute(op, p.seed, p.sig);
    p.sent = true; p.hash = tx.hash; setPending(p);
    msg('Withdrawal sent. Waiting for the network...');
    const r = await tx.wait();
    const ev = r.logs.map(l => { try { return VI.parseLog(l); } catch { return null; } }).filter(Boolean);
    const w = ev.find(x => x.name === 'Withdrawn'), sk = ev.find(x => x.name === 'WithdrawSkipped'), tf = ev.find(x => x.name === 'TransferFailed');
    if (w) msg('Done. The key is retired and the next one is ready.', 'ok');
    else if (sk) msg(`Key used but nothing was sent: ${SKIP[sk.args.reason] || 'not possible'}. Your funds are still in the vault.`, 'err');
    else if (tf) msg('The recipient refused the transfer. Your funds are still in the vault and the next key is ready.', 'err');
    $('#v-wamt').value = '';
  } catch (e) {
    if (isRejected(e)) msg('You cancelled in your wallet. The signed withdrawal is kept, send it again when you are ready.', 'err');
    else msg(niceError(e), 'err');
  }
  dash();
}
$('#v-resend').addEventListener('click', e => busy(e.currentTarget, async () => { const p = getPending(); if (p) await send(p); }));

/* start */
route();
if (window.ethereum) connect(false).catch(() => route());
})();
