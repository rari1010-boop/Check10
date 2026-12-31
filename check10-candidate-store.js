/* Candidate storage v2. Uses existing TextDB service and document envelopes. */
(function (g) {
  'use strict';
  var root = 'https://textdb.dev/api/data/';
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  function url(key) {
    if (!/^check10-cand-v2-[a-f0-9-]+-(manifest|checks|part-\d+)$/.test(key)) throw Error('Invalid candidate store key');
    return root + key;
  }
  async function read(key) {
    var r = await fetch(url(key) + '?t=' + Date.now(), {cache:'no-store'});
    if (!r.ok) throw Error('Candidate read: ' + r.status);
    var j = await r.json();
    if (!j || !j.data) throw Error('Invalid candidate document');
    return j.data;
  }
  async function put(key, d) {
    var body = JSON.stringify({name:key, data:d});
    if (new TextEncoder().encode(body).length > 350000) throw Error('Candidate document exceeds safe size');
    var r = await fetch(url(key), {method:'POST', headers:{'Content-Type':'application/json'}, body:body});
    if (!r.ok) throw Error('Candidate write: ' + r.status);
  }
  async function load(manifestKey) {
    var m = await read(manifestKey), seen = new Set(), rows = [];
    if (m.schema !== 2 || !m.generation || !Array.isArray(m.parts) || !m.checks || !Number.isSafeInteger(m.count) || m.count < 0) throw Error('Invalid candidate manifest');
    var results = await Promise.all(m.parts.map(read).concat([read(m.checks)]));
    var c = results.pop();
    if (c.schema !== 2 || !Array.isArray(c.selected) || !c.selected.every(function (id) {return typeof id === 'string';})) throw Error('Invalid candidate checks');
    var picked = new Set(c.selected);
    results.forEach(function (p, i) {
      if (p.generation !== m.generation || p.index !== i || !Array.isArray(p.items)) throw Error('Missing or stale candidate part');
      p.items.forEach(function (x) {
        if (!x || typeof x.id !== 'string' || !x.id || seen.has(x.id)) throw Error('Invalid or duplicate candidate ID');
        seen.add(x.id);
        rows.push(Object.assign({}, x, {checked:picked.has(x.id)}));
      });
    });
    if (rows.length !== m.count) throw Error('Incomplete candidate set');
    return {name:manifestKey, data:Object.assign({}, m.meta, {items:rows, picksUpdatedAt:c.updatedAt})};
  }
  async function writeDelta(manifestKey, delta) {
    var m = await read(manifestKey), c = await read(m.checks);
    if (m.schema !== 2 || c.schema !== 2 || !Array.isArray(c.selected)) throw Error('Invalid candidate checks');
    var selected = new Set(c.selected);
    Object.keys(delta).forEach(function (id) {
      if (own(delta, id) && delta[id]) selected.add(id);
      else selected.delete(id);
    });
    await put(m.checks, {schema:2, selected:Array.from(selected), updatedAt:new Date().toISOString()});
    var confirmed = await read(m.checks);
    if (confirmed.schema !== 2 || !Array.isArray(confirmed.selected)) throw Error('Invalid confirmation');
    var have = new Set(confirmed.selected);
    if (!Object.keys(delta).every(function (id) { return have.has(id) === delta[id]; })) throw Error('Candidate selection not confirmed');
    return have;
  }
  function saveDelta(manifestKey, delta) {
    if (g.navigator && g.navigator.locks) return g.navigator.locks.request('check10-candidate-checks', function () { return writeDelta(manifestKey, delta); });
    return writeDelta(manifestKey, delta);
  }
  g.Check10CandidateStore = {load:load,saveDelta:saveDelta};
}(globalThis));

/* ── 원격 삭제 반영 패치 (2026-12-31) ──────────────────────────────
   1) 공용 삭제 목록(check10-removed-cards)에 있는 카드는 이 기기 저장소에서 지웁니다.
      → 서버에서 카드를 지우면 폰에서도 사라집니다.
   2) 보관함 카드에 '완전 삭제' 버튼을 붙입니다. 누르면 이 기기에서 지우고
      삭제 목록에도 올려서 다시 생기지 않습니다. */
(function () {
  'use strict';
  var KEY = 'trial-campaigns-v1';
  var CACHE = 'check10-removed-cache-v1';
  var REMOVED_URL = 'https://textdb.dev/api/data/check10-removed-cards-5c1e7d94abf2';

  function tkey(t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function core(t) { return tkey(t).replace(/[^0-9a-z\uac00-\ud7a3]/g, ''); }
  function store() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return Object.prototype.toString.call(v) === '[object Array]' ? v : null; } catch (e) { return null; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }
  function cache() { try { var v = JSON.parse(localStorage.getItem(CACHE) || '[]'); return Object.prototype.toString.call(v) === '[object Array]' ? v : []; } catch (e) { return []; } }
  function saveCache(a) { try { localStorage.setItem(CACHE, JSON.stringify(a)); } catch (e) {} }

  function gone(title, list) {
    var k = tkey(title), c = core(title);
    for (var i = 0; i < list.length; i++) {
      var rk = tkey(list[i].title), rc = core(list[i].title);
      if (!rk) continue;
      if (rk === k || (rc && c && rc.length >= 6 && (c === rc || c.indexOf(rc) >= 0 || rc.indexOf(c) >= 0))) return true;
    }
    return false;
  }

  function apply(list) {
    var arr = store(); if (!arr || !list.length) return 0;
    var out = arr.filter(function (it) { return !gone(it.title, list); });
    if (out.length === arr.length) return 0;
    save(out);
    return arr.length - out.length;
  }

  /* 1) 지난번에 받아둔 삭제 목록을 먼저 적용 (페이지 본 스크립트보다 먼저 실행됨) */
  apply(cache());

  /* 2) 공용 삭제 목록 새로 받아서 반영 */
  function pull() {
    fetch(REMOVED_URL + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var d = j && j.data;
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
      if (!d || Object.prototype.toString.call(d.items) !== '[object Array]') return;
      var cur = cache(), seen = {}, added = 0;
      cur.forEach(function (x) { seen[tkey(x.title)] = 1; });
      d.items.forEach(function (x) { var k = tkey(x.title); if (k && !seen[k]) { cur.push(x); seen[k] = 1; added++; } });
      if (added) saveCache(cur);
      var removed = apply(cur);
      if (removed && !sessionStorage.getItem('c10removedReload')) {
        try { sessionStorage.setItem('c10removedReload', '1'); } catch (e) {}
        location.reload();
      }
    }).catch(function () {});
  }
  try { pull(); } catch (e) {}

  function push(title) {
    var cur = cache();
    if (gone(title, cur)) return;
    cur.push({ title: title, at: new Date().toISOString().slice(0, 10), reason: '기기에서 완전 삭제' });
    saveCache(cur);
    try {
      fetch(REMOVED_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'check10-removed-cards', data: { items: cur, v: cur.length, updatedAt: Date.now() } })
      }).catch(function () {});
    } catch (e) {}
  }

  /* 3) 보관함 카드에 '완전 삭제' 버튼 */
  function inject() {
    var cards = document.querySelectorAll('.card[data-id]');
    for (var i = 0; i < cards.length; i++) {
      var acts = cards[i].querySelector('.actions');
      if (!acts || acts.querySelector('[data-act="purge"]')) continue;
      if (!acts.querySelector('[data-act="restore"]')) continue;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'link-danger'; b.setAttribute('data-act', 'purge');
      b.textContent = '완전 삭제';
      acts.appendChild(b);
    }
  }

  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document && !(el.getAttribute && el.getAttribute('data-act') === 'purge')) el = el.parentNode;
    if (!el || el === document) return;
    e.preventDefault(); e.stopPropagation();
    if (el.getAttribute('data-armed') !== '1') {
      el.setAttribute('data-armed', '1'); el.textContent = '한 번 더 누르면 완전 삭제';
      setTimeout(function () { el.removeAttribute('data-armed'); el.textContent = '완전 삭제'; }, 6000);
      return;
    }
    var card = el.closest ? el.closest('.card') : null;
    var id = card && card.getAttribute('data-id');
    var arr = store() || [], idx = -1, i;
    for (i = 0; i < arr.length; i++) { if (String(arr[i].id) === String(id)) { idx = i; break; } }
    if (idx < 0) { location.reload(); return; }
    var title = arr[idx].title;
    arr.splice(idx, 1);
    save(arr);
    push(title);
    location.reload();
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(inject, 300); });
  else setTimeout(inject, 300);
  try { new MutationObserver(function () { inject(); }).observe(document.body || document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();
