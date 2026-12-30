/* Design copy only. Stands in for ShowBook's server so the page works inside Claude with made-up shows.
   Nothing here reaches the live site, and this file never goes live. */
(function () {
  'use strict';
  var KEY = 'showbook-design-1', real = window.fetch.bind(window), files = {}, rev = 1, docs = null;
  var day = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  var SECS = ['Warehouse', 'Advanced Warehouse', 'Security', 'Transportation', 'Freight (SM & Exhibitors)', 'Deco', 'Exhibitor Custom Booths', 'Show Management Custom Booths', 'Labor Call', 'Equipment/Rentals', 'AV', 'Graphics', 'AFR', 'Load-In', 'Travel: Air & Hotel', 'Load-Out', 'Exhibitor Services', 'Outbound Shipping', 'Service Desk', 'Cleaning', 'Work Orders', 'Fire Marshal + COI', 'Pre-Con Meeting', 'Accounting/Payment', 'Post-Con Meeting'];
  var ROLES = [['Sales', 'Sample Sam'], ['Account Manager', 'Sample Alex'], ['Deco Lead', 'Sample Dana'], ['Exhibitor Services', 'Sample Jo'], ['Freight', ''], ['Driver', '']];
  function show(id, name, city, start, end, kind, tasks) {
    return { id: id, name: name, city: city, start: start, end: end, kind: kind, client: tasks ? 'Sample Client' : '', contract: '', files: [], venue: { name: tasks ? 'Sample Hall' : '', address: '', contact: '', notes: '' },
      team: ROLES.map(function (r, i) { return { id: id + '-r' + i, role: r[0], person: tasks ? r[1] : '' }; }),
      depts: SECS.map(function (n, i) { return { id: id + '-s' + i, name: n, tasks: (tasks || []).filter(function (t) { return t[0] === n; }).map(function (t, j) {
        return { id: id + '-t' + i + '-' + j, text: t[1], owner: t[2] === null ? '' : id + '-r' + t[2], due: t[3] === null ? '' : day(t[3]), done: !!t[4], collab: t[5] || [], note: t[6] || '', dur: '', desc: '', src: '',
          subs: t[7] ? [{ id: id + '-u1', text: 'Measure', done: true }, { id: id + '-u2', text: 'Order', done: false }] : [], comments: t[7] ? [{ id: id + '-c1', by: 'Sample Alex', at: 'Yesterday', text: '@Sample Dana can this fit on the first truck?' }] : [] }; }) }; }) };
  }
  function fresh() {
    return [
      show('d1', 'Sample Medical Expo', 'Orlando, FL', day(12), day(14), 'Expo', [['Warehouse', 'Repair registration desks', 2, -3, 1], ['Warehouse', 'Build crates for TVs', 2, -1, 0, ['Sample Jo'], 'Six crates', 1], ['Transportation', 'Get trailer quote', 1, 2], ['Deco', 'Confirm carpet color', 2, 4], ['Graphics', 'Booth graphics received', 2, null, 0, [], '31 of 60'], ['Load-In', 'Exhibitor move in', null, 11], ['Fire Marshal + COI', 'Plan submitted', 3, 1], ['Accounting/Payment', 'Send deposit request', 0, -10, 1]]),
      show('d2', 'Sample Tech Summit', 'Seattle, WA', day(26), day(28), 'AV', [['AV', 'Confirm screens', 1, 9], ['Labor Call', 'Set up labor call', 1, 15]]),
      show('d3', 'Sample Builders Conference', 'Tampa, FL', day(45), day(48), 'Expo and AV'),
      show('d4', 'Sample Show With No Dates', '', '', '', 'Expo')];
  }
  function load() { if (docs) return; try { docs = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!Array.isArray(docs) || !docs.length) docs = fresh(); docs = docs.map(function (d) { return { id: d.id, rev: rev++, data: d }; }); }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(docs.filter(function (d) { return d.data; }).map(function (d) { return d.data; }))); } catch (e) {} }
  var json = function (o, s) { return new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } }); };
  window.fetch = async function (url, o) {
    if (typeof url !== 'string' || url.indexOf('/api/') !== 0) return real(url, o);
    load(); var u = new URL(url, 'http://x'), q = u.searchParams;
    if (u.pathname === '/api/sync') { var since = Number(q.get('since') || 0); return json({ docs: docs.filter(function (d) { return d.rev > since && (since || d.data); }), me: { id: 'me', name: 'Sample Alex', admin: true } }); }
    if (u.pathname === '/api/write') {
      var b = JSON.parse(o.body), d = docs.find(function (x) { return x.id === b.id; });
      if (!d) { d = { id: b.id }; docs.push(d); }
      d.data = b.op === 'delete' ? null : b.data; d.rev = rev++; keep(); return json({ rev: d.rev, data: d.data });
    }
    if (u.pathname === '/api/file') {
      var id = q.get('id'), n = Number(q.get('part') || 0);
      if (o && o.method === 'POST') { (files[id] = files[id] || { parts: q.get('parts'), type: q.get('type') || '', data: [] }).data[n] = await o.body.arrayBuffer(); return json({ ok: true }); }
      var f = files[id]; if (!f) return json({ code: 'not_found' }, 404);
      return new Response(f.data[n], { headers: { 'X-Parts': f.parts, 'X-Type': encodeURIComponent(f.type) } });
    }
    return json({ code: 'not_found' }, 404);
  };
  /* Data and Sign out only exist on the live site */
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="/"]'); if (a) e.preventDefault(); }, true);
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div'); b.id = 'design-note'; b.textContent = 'Design copy with made-up shows. Changes here do not affect the live site.';
    b.style.cssText = 'background:#111110;color:#fff;text-align:center;font-size:13px;padding:7px 16px'; document.body.prepend(b);
  });
})();
