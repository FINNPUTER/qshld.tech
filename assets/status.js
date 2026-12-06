/* QSHIELD operator page. Read only. The token never leaves this tab except to the QSHIELD API. */
(() => {
'use strict';
const API = 'https://qshld-api-production.up.railway.app';
const EXPLORER = 'https://explorer.testnet.chain.robinhood.com';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = a => a ? a.slice(0, 8) + '...' + a.slice(-4) : '';
let token = '';
try { token = sessionStorage.getItem('qs-admin') || ''; } catch {}
const card = (label, value, note, cls) => `<div class="st-c ${cls || ''}"><small>${esc(label)}</small><b>${esc(value)}</b>${note ? `<em>${esc(note)}</em>` : ''}</div>`;
const yes = v => v ? 'on' : 'off';
async function load() {
  $('#st-err').textContent = '';
  let r;
  try { r = await fetch(API + '/api/admin/stats', { headers: { Authorization: 'Bearer ' + token } }); }
  catch { $('#st-err').textContent = 'The API cannot be reached.'; return; }
  if (r.status === 401) { $('#st-err').textContent = 'Wrong token.'; return logout(true); }
  if (r.status === 404) { $('#st-err').textContent = 'The status page is off. Set ADMIN_TOKEN in Railway (at least 24 characters).'; return logout(true); }
  if (!r.ok) { $('#st-err').textContent = 'The API answered with an error.'; return; }
  const d = await r.json(), g = d.relayer || {};
  $('#st-login').hidden = true; $('#st-out').hidden = false;
  $('#st-when').textContent = 'API ' + d.version + ', running since ' + new Date(d.startedAt).toLocaleString() + '. Counters reset at midnight UTC and on every restart.';
  const starterNote = g.starter === '0' ? 'switched off' : (g.starterActive ? 'is being given out' : 'paused, gas account too low');
  $('#st-cards').innerHTML = [
    card('Gas server', g.enabled ? 'running' : 'off', g.enabled ? '' : g.problem, g.enabled ? 'ok' : 'bad'),
    card('Gas account balance', g.balance == null ? 'unknown' : Number(g.balance).toFixed(5) + ' ETH', g.relayer ? short(g.relayer) : '', g.low ? 'bad' : ''),
    card('Start ETH per new wallet', (Number(g.starter || 0) / 1e18) + ' ETH', starterNote, g.starter !== '0' && !g.starterActive ? 'bad' : ''),
    card('Actions today', `${g.today ? g.today.sends : 0} of ${g.today ? g.today.sendBudget : 0}`, `${g.today ? g.today.activeWallets : 0} wallets active`),
    card('New wallets today', `${g.today ? g.today.creates : 0} of ${g.today ? g.today.createBudget : 0}`),
    card('Connect apps', yes(g.walletConnect), g.walletConnect ? '' : 'WC_PROJECT_ID not set'),
    card('Scans since start', d.scans, `${d.walletScans} full wallet scans`),
    card('Alerts', yes(d.alerts && d.alerts.enabled), d.alerts ? `${d.alerts.watches || 0} watched addresses, ${d.alerts.users || 0} users` : ''),
    card('Data keys', `Alchemy ${yes(d.keys.alchemy)}, Helius ${yes(d.keys.helius)}`, `Telegram bot ${yes(d.keys.bot)}`, d.keys.alchemy && d.keys.helius ? '' : 'bad')
  ].join('');
  visits = d.visits; renderVisits();
  const ev = g.events || [];
  $('#st-events').innerHTML = ev.length ? ev.map(e => `<li class="${e.what === 'error' || /failed|skipped/.test(e.what) ? 'err' : ''}"><span>${esc(new Date(e.at).toLocaleString())}</span><span>${esc(e.what)}</span><span>${e.wallet ? `<a href="${EXPLORER}/address/${esc(e.wallet)}" target="_blank" rel="noopener">${esc(short(e.wallet))}</a> ` : ''}${e.tx ? `<a href="${EXPLORER}/tx/${esc(e.tx)}" target="_blank" rel="noopener">tx</a> ` : ''}${esc(e.why || e.where || '')}</span></li>`).join('') : '<li><span>Nothing since the last restart.</span></li>';
}
let visits = null, range = 'week';
const flag = cc => /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c => 0x1f1a5 + c.charCodeAt(0))) : '';
function list(title, obj, label) {
  const rows = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const max = rows.length ? rows[0][1] : 1;
  return `<div class="st-list"><h3>${esc(title)}</h3>${rows.length ? rows.map(([k, n]) => `<div class="st-row"><span>${esc(label ? label(k) : k)}</span><i style="width:${Math.max(4, Math.round(n / max * 100))}%"></i><b>${n}</b></div>`).join('') : '<p class="st-note">Nothing yet.</p>'}</div>`;
}
function renderVisits() {
  const v = visits;
  if (!v) { $('#st-vnote').textContent = 'Visitor counts are not available.'; return; }
  const r = v[range] || {}, one = (k) => (r[k] && r[k]['']) || 0, sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  $('#st-vnote').textContent = (v.stored ? 'Stored day by day in the database.' : 'No database connected, counts reset on every restart.') + ' A visitor is a browser on its first page of the day. No cookies, no IP addresses.';
  $('#st-vcards').innerHTML = [card('Visitors', one('visitors')), card('Page views', one('views')), card('New wallets', sum(r.wallet))].join('');
  const days = Object.entries(v.days || {}).sort().slice(-14), mx = Math.max(1, ...days.map(([, x]) => x.views));
  $('#st-days').innerHTML = days.length ? `<h3>Page views, last 14 days</h3><div class="st-bars">${days.map(([d, x]) => `<div title="${esc(d)}: ${x.views} views, ${x.visitors} visitors, ${x.wallets} new wallets"><i style="height:${Math.max(2, Math.round(x.views / mx * 100))}%"></i><small>${esc(d.slice(8))}</small></div>`).join('')}</div>` : '';
  const country = cc => cc === '??' ? 'Unknown' : `${flag(cc)} ${(v.names && v.names[cc]) || cc}`;
  const langName = l => ({ en: 'English', de: 'German', es: 'Spanish' }[l] || l);
  $('#st-lists').innerHTML = [list('Countries (visitors)', r.country, country), list('Where they came from', r.src), list('Pages', r.view), list('Language', r.lang, langName), list('New wallets by country', r.wallet, country)].join('');
}
$('#st-range').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; range = b.dataset.r; [...$('#st-range').children].forEach(x => x.classList.toggle('on', x === b)); renderVisits(); });
function logout(keepMsg) { token = ''; try { sessionStorage.removeItem('qs-admin'); } catch {} $('#st-out').hidden = true; $('#st-login').hidden = false; if (!keepMsg) $('#st-err').textContent = ''; }
$('#st-login').addEventListener('submit', e => { e.preventDefault(); token = $('#st-token').value.trim(); $('#st-token').value = ''; try { sessionStorage.setItem('qs-admin', token); } catch {} load(); });
$('#st-reload').addEventListener('click', load);
$('#st-logout').addEventListener('click', () => logout(false));
if (token) load();
})();
