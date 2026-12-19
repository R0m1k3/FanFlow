/* FanFlow - Dashboard tile: temperatures with their last ten minutes, every fan with its speed.
   Reads /plugins/fanflow/include/status.php every 3 seconds while the tile is on screen. The tile
   is built once; each reading then only touches the texts, bars and curves that changed, so the
   Dashboard is not laid out again and the rotors keep turning without a jump. */
(function () {
  'use strict';
  var F = window.FanFlow, t = F.t, esc = F.esc;
  var box = document.getElementById('fanflow-tile');
  if (!box) return;
  var sub = document.getElementById('fanflow-tile-sub');
  var EVERY = 3000, KEY = 'fanflow.status';

  // --- small DOM helpers ----------------------------------------------------------------------
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  // Writes only what changed: an untouched node costs the browser nothing.
  function text(node, v) { v = String(v); if (node._ffT !== v) { node._ffT = v; node.textContent = v; } }
  function html(node, v) { if (node._ffH !== v) { node._ffH = v; node.innerHTML = v; } }
  function attr(node, name, v) { if (node.getAttribute(name) !== v) node.setAttribute(name, v); }
  function cls(node, v) { if (node.className !== v) node.className = v; }
  function fill(bar, pct) { var v = 'translateX(' + (Math.max(0, Math.min(100, pct)) - 100).toFixed(1) + '%)'; if (bar._ffW !== v) { bar._ffW = v; bar.style.transform = v; } }
  // Keeps the children of a list in step with the rows of a reading, reusing the nodes it has.
  function sync(list, rows, make, update) {
    var map = list._ffRows || (list._ffRows = {}), seen = {};
    rows.forEach(function (r, i) {
      var node = map[r.key] || (map[r.key] = make(r));
      seen[r.key] = 1;
      if (list.children[i] !== node) list.insertBefore(node, list.children[i] || null);
      update(node, r);
    });
    Object.keys(map).forEach(function (k) { if (!seen[k]) { map[k].remove(); delete map[k]; } });
    attr(list, 'data-n', String(rows.length));
    list.hidden = !rows.length;
  }

  // --- the tile, built once -------------------------------------------------------------------
  box.innerHTML = '<div class="ff-banner" hidden></div><div class="ff-temps" hidden></div>' +
    '<p class="ff-empty" hidden></p><div class="ff-fans" hidden></div><div class="ff-fans ff-fans--others" hidden></div>';
  var ui = { banner: box.children[0], temps: box.children[1], empty: box.children[2], fans: box.children[3], others: box.children[4] };

  function banner(s) {
    var m = s.mode;
    if (m === 'detecting' && s.detect) return ['info', t('banner.detecting', { done: s.detect.done, total: s.detect.total || '…' })];
    if (m === 'critical' && s.reason) return ['hot', t('banner.critical', { src: F.sourceName(s.reason.source, s), temp: Math.round(s.reason.temp), limit: s.reason.limit })];
    if (m === 'failsafe') return ['hot', t('banner.failsafe')];
    if (m === 'readonly' && s.conflicts && s.conflicts.length) return ['warm', F.readonlyText(s)];
    if (m === 'bios') return ['info', t('banner.bios')];
    if (m === 'stopped' || m === 'stale') return ['warm', t('banner.stopped')];
    if (m === 'auto' && s.taken && s.taken.length) return ['warm', F.takenText(s)];
    return null;
  }

  function tempRows(s) {
    var rows = [], tt = s.temps || {}, d = s.disks || {};
    rows.push({ key: 'cpu', label: t('src.cpu'), temp: tt.cpu });
    (s.gpus || []).forEach(function (g) { rows.push({ key: g.id, label: F.gpuName(g), temp: tt[g.id] }); });
    if (d.hdd) rows.push({ key: 'hdd', label: t('src.hdd'), temp: tt.hdd, note: tt.hdd == null ? t('allAsleep') : (d.asleep ? t('asleep', { n: d.asleep }) : '') });
    if (d.ssd) rows.push({ key: 'ssd', label: t('src.ssd'), temp: tt.ssd });
    return rows;
  }
  function makeTemp() {
    var n = el('<div class="ff-temp"><div class="ff-temp-head"><span class="ff-temp-label"></span><span class="ff-temp-value"><span></span><small>°C</small></span></div>' +
      '<svg class="ff-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><polyline class="ff-spark-fill"/><polyline class="ff-spark-line"/></svg>' +
      '<div class="ff-gauge"><i></i></div><div class="ff-temp-note" hidden></div></div>');
    n._ff = { label: n.querySelector('.ff-temp-label'), value: n.querySelector('.ff-temp-value span'), unit: n.querySelector('.ff-temp-value small'), area: n.querySelector('.ff-spark-fill'),
      line: n.querySelector('.ff-spark-line'), gauge: n.querySelector('.ff-gauge'), bar: n.querySelector('.ff-gauge i'), note: n.querySelector('.ff-temp-note') };
    return n;
  }
  function tempUpdater(s) {
    var h = (s.history && s.history.temps) || {}, crit = s.critical || {};
    return function (n, r) {
      var p = n._ff, limit = F.limitFor(r.key, crit), sp = F.sparkPoints(h[r.key]);
      cls(n, 'ff-temp ff-heat--' + F.heat(r.temp, limit));
      text(p.label, r.label); attr(p.label, 'title', r.label);
      text(p.value, r.temp == null ? '–' : Math.round(r.temp)); p.unit.hidden = r.temp == null;
      attr(p.area, 'points', sp.area); attr(p.line, 'points', sp.line);
      attr(p.gauge, 'title', limit ? limit + ' °C' : '');
      fill(p.bar, r.temp == null || !limit ? 0 : Math.max(4, r.temp / limit * 100));
      text(p.note, r.note || ''); p.note.hidden = !r.note;
    };
  }

  function makeFan(r) {
    var n = el('<div class="ff-fan">' + F.rotor(0) + '<div class="ff-fan-main"><div class="ff-fan-name"><span></span><span class="ff-tag"></span></div>' +
      (r.other ? '<div class="ff-fan-state"></div>' : '<div class="ff-bar"><i></i></div>') + '</div>' +
      '<div class="ff-fan-num"><b></b><span>' + esc(t('rpm')) + '</span><em></em></div></div>');
    n._ff = { rotor: n.firstChild, name: n.querySelector('.ff-fan-name span'), tag: n.querySelector('.ff-tag'), bar: n.querySelector('.ff-bar i'),
      state: n.querySelector('.ff-fan-state'), rpm: n.querySelector('.ff-fan-num b'), pct: n.querySelector('.ff-fan-num em') };
    n._ff.rotor._ffHeld = !visible;
    return n;
  }
  function fanUpdater(s) {
    return function (n, r) {
      var p = n._ff, f = r.fan;
      if (r.other) {
        var on = f.on != null ? f.on : f.rpm > 0;
        cls(n, 'ff-fan ff-fan--other' + (on ? '' : ' ff-fan--off'));
        text(p.name, F.fanName({ id: f.tach }));
        cls(p.tag, 'ff-tag'); text(p.tag, t('other.tag')); attr(p.tag, 'title', t('other.tip')); p.tag.hidden = false;
        text(p.state, F.otherStatus(f));
        text(p.pct, '');
      } else {
        var by = f.by ? F.sourceName(f.by, s) : '';
        cls(n, 'ff-fan' + (f.stalled ? ' ff-fan--stalled' : ''));
        text(p.name, F.fanName(f));
        cls(p.tag, 'ff-tag' + (f.stalled ? ' ff-tag--hot' : ''));
        text(p.tag, f.stalled ? t('stalled') : by); attr(p.tag, 'title', f.stalled || !by ? '' : t('drivenBy', { src: by }));
        p.tag.hidden = !f.stalled && !by;
        fill(p.bar, f.pct == null ? 0 : f.pct);
        text(p.pct, f.pct == null ? '' : Math.round(f.pct) + ' %');
      }
      text(p.rpm, f.rpm == null ? '–' : f.rpm);
      F.spin(p.rotor, f.rpm || 0);
    };
  }

  function render(s) {
    var b = banner(s), mode = s.mode || 'stopped';
    if (sub) html(sub, '<span class="ff-pill ff-pill--' + esc(mode) + '">' + esc(t('mode.' + mode)) + '</span>' +
      (mode === 'auto' ? '<span class="ff-sub-text">' + esc(t('preset.' + (s.preset || 'balanced'))) + '</span>' : ''));
    cls(ui.banner, 'ff-banner' + (b ? ' ff-banner--' + b[0] : '')); text(ui.banner, b ? b[1] : ''); ui.banner.hidden = !b;
    sync(ui.temps, s.temps || s.fans ? tempRows(s) : [], makeTemp, tempUpdater(s));
    var fans = (s.fans || []).map(function (f) { return { key: f.id, fan: f }; });
    sync(ui.fans, fans, makeFan, fanUpdater(s));
    sync(ui.others, (s.otherFans || []).map(function (o) { return { key: o.tach, fan: o, other: true }; }), makeFan, fanUpdater(s));
    text(ui.empty, t('tile.noFans')); ui.empty.hidden = fans.length > 0 || !s.temps;
    box.classList.toggle('ff-tile--stale', mode === 'stale' && !!last);
  }

  // --- readings -------------------------------------------------------------------------------
  var last = null, lastText = '', timer = null, busy = false, misses = 0, visible = true;
  function show(body) {
    if (body === lastText) return; // nothing moved since the last reading
    var s;
    try { s = JSON.parse(body); } catch (e) { failed(); return; }
    lastText = body; last = s; misses = 0;
    render(s);
    try { localStorage.setItem(KEY, body); } catch (e) {}
  }
  function failed() {
    // One missed reading is a hiccup; after two the tile says so and greys what it last knew.
    if (++misses < 2) return;
    lastText = '';
    var s = {}; Object.keys(last || {}).forEach(function (k) { s[k] = last[k]; });
    s.mode = 'stale';
    render(s);
  }
  function load() {
    if (busy) return; // a slow answer is not doubled by the next tick
    busy = true;
    var ctl = window.AbortController ? new AbortController() : null;
    var kill = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    fetch(F.base + '/include/status.php', { credentials: 'same-origin', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (body) { clearTimeout(kill); busy = false; show(body); }, function () { clearTimeout(kill); busy = false; failed(); });
  }
  function schedule() {
    var run = visible && !document.hidden;
    clearInterval(timer); timer = null;
    F.hold(box, !run);
    if (run) { load(); timer = setInterval(load, EVERY); }
  }

  // What the tile showed last time is drawn at once, so the Dashboard does not jump when the
  // first reading arrives.
  try {
    var kept = localStorage.getItem(KEY);
    if (kept) { last = JSON.parse(kept); render(last); }
  } catch (e) {}

  document.addEventListener('visibilitychange', schedule);
  load(); // once wherever the tile is, so it is already drawn when it scrolls into view
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
      schedule();
    }, { rootMargin: '200px' }).observe(box);
  } else schedule();
})();
