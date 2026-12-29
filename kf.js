'use strict';
// Shared by the home page and the quiz: language, visitor count, opening apps from Instagram's browser.
const store = {
  get(k) { try { return localStorage.getItem('kf-' + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('kf-' + k, v); } catch (e) {} }
};
const uuid = () => crypto.randomUUID ? crypto.randomUUID() :
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
let device = store.get('device');
if (!device) { device = uuid(); store.set('device', device); }
const CFG = window.KF_CONFIG || {};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

function rpc(fn, args, keepalive) {
  const headers = { 'Content-Type': 'application/json', apikey: CFG.key };
  if (CFG.key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + CFG.key;
  return fetch(CFG.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args), keepalive: !!keepalive });
}
async function call(fn, args) {
  let res;
  try { res = await rpc(fn, args); } catch (e) { throw new Error('offline'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'offline');
  return data;
}
// No name or address is sent, only a random number that this browser made for itself.
function track(kind, info) { try { rpc('site_event', { p_device: device, p_kind: kind, p_info: info || null }, true).catch(() => {}); } catch (e) {} }
const UA = navigator.userAgent || '';
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB/i.test(UA);
const IS_ANDROID = /Android/i.test(UA), IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function source() {
  let h = ''; try { h = new URL(document.referrer).hostname; } catch (e) {}
  if (h === location.hostname) return '';
  const from = /Instagram/i.test(UA) || /instagram/.test(h) ? 'Instagram' : /youtu/.test(h) ? 'YouTube' : /google|bing|duckduckgo/.test(h) ? 'Search' : h ? 'Another site' : 'Typed the address';
  return from + ' · ' + (IS_ANDROID ? 'Android' : IS_IOS ? 'iPhone' : 'Computer');
}
let place = '';
document.addEventListener('visibilitychange', () => { if (document.hidden) track('leave', place); });

document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[href]');
  if (!a) return;
  let u; try { u = new URL(a.href); } catch (e) { return; }
  const host = u.hostname.replace(/^www\.|^m\./, ''), yt = host === 'youtube.com' || host === 'youtu.be', ig = host === 'instagram.com';
  if (yt) track('video', a.dataset.v || 'YouTube channel');
  // Only Instagram's and Facebook's own browsers need help to open an app. Chrome, Brave and Safari do it from the plain link.
  if ((!yt && !ig) || !IN_APP || (!IS_ANDROID && !IS_IOS)) return;
  ev.preventDefault();
  const rest = u.host + u.pathname + u.search;
  if (IS_ANDROID) { location.href = `intent://${rest}#Intent;scheme=https;package=${yt ? 'com.google.android.youtube' : 'com.instagram.android'};S.browser_fallback_url=${encodeURIComponent(u.href)};end`; return; }
  const user = u.pathname.split('/').filter(Boolean)[0];
  if (ig && !user) { location.href = u.href; return; }
  let left = false; const away = () => { left = true; };
  document.addEventListener('visibilitychange', away, { once: true }); addEventListener('pagehide', away, { once: true });
  location.href = yt ? `youtube://${rest}` : `instagram://user?username=${encodeURIComponent(user)}`;
  setTimeout(() => { if (!left && !document.hidden) location.href = u.href; }, 1500);
});
