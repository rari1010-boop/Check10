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

/* ── 원격 삭제 반영 패치 v2 (2026-12-31) ────────────────────────────
   1) 공용 삭제 목록(check10-removed-cards)에 있는 카드는 이 기기에서 지웁니다.
      페이지가 다 불러온 뒤에도 한 번 더 지우므로, 동기화가 되살려도 사라집니다.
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
  function bridge() { return window.__c10Bridge || null; }

  function gone(title, list) {
    var k = tkey(title), c = core(title);
    for (var i = 0; i < list.length; i++) {
      var rk = tkey(list[i].title), rc = core(list[i].title);
      if (!rk) continue;
      if (rk === k || (rc && c && rc.length >= 6 && (c === rc || c.indexOf(rc) >= 0 || rc.indexOf(c) >= 0))) return true;
    }
    return false;
  }

  /* 목록에 있는 카드를 지금 화면/저장소에서 지운다 */
  function purge() {
    var list = cache();
    if (!list.length) return 0;
    var b = bridge(), items = null;
    if (b && typeof b.items === 'function') items = b.items();
    if (Object.prototype.toString.call(items) !== '[object Array]') items = store();
    if (!items) return 0;
    var n = 0, i;
    for (i = items.length - 1; i >= 0; i--) { if (gone(items[i].title, list)) { items.splice(i, 1); n++; } }
    if (!n) return 0;
    if (b && typeof b.saveLocalOnly === 'function') b.saveLocalOnly();
    else save(items);
    return n;
  }

  /* 페이지가 카드 목록을 만든 직후(bridge init)에 붙잡아서 지운다 */
  function hook() {
    var s = window.__c10Sync;
    if (!s || typeof s.init !== 'function' || s.__c10PurgePatched) return !!s;
    var orig = s.init;
    s.init = function (b) {
      try { window.__c10Bridge = b; } catch (e) {}
      var r = orig.apply(s, arguments);
      try { purge(); } catch (e) {}
      setTimeout(function () { try { purge(); } catch (e) {} }, 1200);
      setTimeout(function () { try { purge(); } catch (e) {} }, 4000);
      return r;
    };
    s.__c10PurgePatched = true;
    return true;
  }
  if (!hook()) { var tries = 0; var iv = setInterval(function () { if (hook() || ++tries > 50) clearInterval(iv); }, 200); }

  /* 공용 삭제 목록 받아오기 */
  function pull() {
    fetch(REMOVED_URL + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var d = j && j.data;
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
      if (!d || Object.prototype.toString.call(d.items) !== '[object Array]') return;
      var cur = cache(), seen = {}, added = 0;
      cur.forEach(function (x) { seen[tkey(x.title)] = 1; });
      d.items.forEach(function (x) { var k = tkey(x.title); if (k && !seen[k]) { cur.push(x); seen[k] = 1; added++; } });
      if (added) { saveCache(cur); purge(); }
    }).catch(function () {});
  }
  try { pull(); } catch (e) {}
  try { purge(); } catch (e) {}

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

  /* 보관함 카드에 '완전 삭제' 버튼 */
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
    var b = bridge(), items = (b && typeof b.items === 'function') ? b.items() : store();
    if (!items) return;
    var idx = -1, i;
    for (i = 0; i < items.length; i++) { if (String(items[i].id) === String(id)) { idx = i; break; } }
    if (idx < 0) { location.reload(); return; }
    var title = items[idx].title;
    items.splice(idx, 1);
    if (b && typeof b.saveLocalOnly === 'function') b.saveLocalOnly(); else save(items);
    push(title);
    setTimeout(function () { try { if (b && b.toast) b.toast('카드를 완전히 지웠어요'); } catch (e) {} }, 50);
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(inject, 300); });
  else setTimeout(inject, 300);
  try { new MutationObserver(function () { inject(); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();

/* ── 신청 요청 원클릭 패치 v3 (2027-01-01) ──────────────────────────
   1) '선택한 후보 신청 요청'에서 확인을 누르면, 알림(check10-signal)에
      체크된 후보 id 목록(ids)까지 함께 기록합니다. (복사·붙여넣기 없이 접수)
   2) 확인 패널 문구를 '바로 접수'로 바꾸고, 20건 이상이면 전체 선택이 아닌지
      경고를 띄웁니다. 체크 상태는 건드리지 않습니다. */
(function () {
  'use strict';
  var SIGNAL = 'https://textdb.dev/api/data/check10-signal-6420318a477447e4';
  var MANIFEST = 'check10-cand-v2-6055ca4c6ee24ea9ac637e647ad2de6a-manifest';

  function tickedFromDom() {
    var out = [], els = document.querySelectorAll('#candList input[type=checkbox][data-cid]');
    for (var i = 0; i < els.length; i++) {
      if (els[i].checked && !els[i].disabled) out.push(els[i].getAttribute('data-cid'));
    }
    return out.sort();
  }
  async function tickedIds() {
    var s = window.Check10CandidateStore;
    if (s && typeof s.load === 'function') {
      try {
        var d = await s.load(MANIFEST);
        var rows = (d && d.data && d.data.items) || [];
        var ids = rows.filter(function (x) { return x && x.checked && x.status !== 'applied'; })
                      .map(function (x) { return x.id; }).sort();
        if (ids.length) return ids;
      } catch (e) {}
    }
    return tickedFromDom();
  }
  /* 알림 문서에 ids 를 붙인다 (순수 함수 — 테스트용으로도 씁니다) */
  function addIds(doc, ids) {
    if (!doc || !doc.latest || typeof doc.latest.at !== 'string') return doc;
    doc.latest.ids = ids.slice();
    if (Object.prototype.toString.call(doc.history) === '[object Array]') {
      for (var i = 0; i < doc.history.length; i++) {
        var h = doc.history[i];
        if (h && h.at === doc.latest.at && h.checked === doc.latest.checked) h.ids = ids.slice();
      }
    }
    return doc;
  }
  window.__c10AddIds = addIds;

  var origFetch = window.fetch;
  if (origFetch && !origFetch.__c10SigPatched) {
    var wrapped = async function (input, init) {
      try {
        var url = (typeof input === 'string') ? input : ((input && input.url) || '');
        var method = String((init && init.method) || 'GET').toUpperCase();
        if (method === 'POST' && url.indexOf(SIGNAL) === 0 && init && typeof init.body === 'string') {
          var payload = JSON.parse(init.body);
          if (payload && payload.data && payload.data.latest) {
            var ids = await tickedIds();
            addIds(payload.data, ids);
            init = Object.assign({}, init, { body: JSON.stringify(payload) });
          }
        }
      } catch (e) {}
      return origFetch.apply(this, arguments.length > 1 ? [input, init] : [input]);
    };
    wrapped.__c10SigPatched = true;
    window.fetch = wrapped;
  }

  /* 확인 패널 문구: 복사 단계 없이 바로 접수 */
  function polishPanel() {
    var panel = document.getElementById('candDonePanel');
    if (!panel || panel.hidden) return;
    var box = document.getElementById('candRequestText');
    var n = 0;
    if (box) { var m = String(box.value || '').match(/(\d+)\s*건/); if (m) n = parseInt(m[1], 10); }
    var detail = document.getElementById('candDoneDetail');
    if (detail) {
      var t = '체크한 ' + (n || '') + '건을 신청 요청으로 접수합니다. 아래 \'신청 요청 보내기\'를 누르면 바로 전달돼요(복사 필요 없음).';
      if (n >= 20) t += ' ⚠️ ' + n + '건 — 전체 선택이 아닌지 꼭 확인해 주세요.';
      if (detail.textContent !== t) detail.textContent = t;
    }
    var label = document.querySelector('label[for="candRequestText"]');
    if (label) label.style.display = 'none';
    if (box) box.style.display = 'none';
    var copyBtn = document.getElementById('candRequestCopy');
    if (copyBtn && copyBtn.parentNode) copyBtn.parentNode.style.display = 'none';
    var ok = document.getElementById('candDoneConfirm');
    if (ok && ok.textContent !== '신청 요청 보내기') ok.textContent = '신청 요청 보내기';
  }
  function polishStatus() {
    var st = document.getElementById('candDoneStatus');
    if (!st) return;
    var t = String(st.textContent || '');
    if (t.indexOf('신청은 별도 요청이 필요해요') >= 0) {
      st.textContent = t.replace('신청은 별도 요청이 필요해요.', '신청 요청까지 접수됐어요.');
    }
  }
  try {
    var mo = new MutationObserver(function () { polishPanel(); polishStatus(); });
    var panel = document.getElementById('candDonePanel');
    var status = document.getElementById('candDoneStatus');
    if (panel) mo.observe(panel, { attributes: true, childList: true, subtree: true, characterData: true });
    if (status) mo.observe(status, { childList: true, subtree: true, characterData: true });
    document.addEventListener('DOMContentLoaded', function () { polishPanel(); polishStatus(); });
    setTimeout(function () { polishPanel(); polishStatus(); }, 500);
  } catch (e) {}
})();
