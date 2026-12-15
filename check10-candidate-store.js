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
