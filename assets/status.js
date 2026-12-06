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
    card('Gas account balance', g.balance == null ? 'unknown' : g.balance + ' ETH', g.relayer ? short(g.relayer) : '', g.low ? 'bad' : ''),
    card('Start ETH per new wallet', (Number(g.starter || 0) / 1e18) + ' ETH', starterNote, g.starter !== '0' && !g.starterActive ? 'bad' : ''),
    card('Actions today', `${g.today ? g.today.sends : 0} of ${g.today ? g.today.sendBudget : 0}`, `${g.today ? g.today.activeWallets : 0} wallets active`),
    card('New wallets today', `${g.today ? g.today.creates : 0} of ${g.today ? g.today.createBudget : 0}`),
    card('Connect apps', yes(g.walletConnect), g.walletConnect ? '' : 'WC_PROJECT_ID not set'),
    card('Scans since start', d.scans, `${d.walletScans} full wallet scans`),
    card('Alerts', yes(d.alerts && d.alerts.enabled), d.alerts ? `${d.alerts.watches || 0} watched addresses, ${d.alerts.users || 0} users` : ''),
    card('Data keys', `Alchemy ${yes(d.keys.alchemy)}, Helius ${yes(d.keys.helius)}`, `Telegram bot ${yes(d.keys.bot)}`, d.keys.alchemy && d.keys.helius ? '' : 'bad')
  ].join('');
  const ev = g.events || [];
  $('#st-events').innerHTML = ev.length ? ev.map(e => `<li class="${e.what === 'error' || /failed|skipped/.test(e.what) ? 'err' : ''}"><span>${esc(new Date(e.at).toLocaleString())}</span><span>${esc(e.what)}</span><span>${e.wallet ? `<a href="${EXPLORER}/address/${esc(e.wallet)}" target="_blank" rel="noopener">${esc(short(e.wallet))}</a> ` : ''}${e.tx ? `<a href="${EXPLORER}/tx/${esc(e.tx)}" target="_blank" rel="noopener">tx</a> ` : ''}${esc(e.why || e.where || '')}</span></li>`).join('') : '<li><span>Nothing since the last restart.</span></li>';
}
function logout(keepMsg) { token = ''; try { sessionStorage.removeItem('qs-admin'); } catch {} $('#st-out').hidden = true; $('#st-login').hidden = false; if (!keepMsg) $('#st-err').textContent = ''; }
$('#st-login').addEventListener('submit', e => { e.preventDefault(); token = $('#st-token').value.trim(); $('#st-token').value = ''; try { sessionStorage.setItem('qs-admin', token); } catch {} load(); });
$('#st-reload').addEventListener('click', load);
$('#st-logout').addEventListener('click', () => logout(false));
if (token) load();
})();
