// Token Radar dashboard — renders window.RADAR (written by main.ts) with no network.
// Views: board (sortable, filterable), live tokens, set-aside, method, per-protocol detail.
// Deep links: #slug=<slug> opens a detail view; #view=live|setaside|method switches
// tabs; #verdict=FARM|WATCH, #category=<name> and #q=<text> pre-fill the board filters
// (the filtered screenshot is taken through one of those links).
(function () {
  var R = window.RADAR;
  var rows = R.rows;
  var $ = function (id) { return document.getElementById(id); };
  var state = { sort: 'rank', dir: 1, q: '', cat: '', chain: '', verdict: '', watch: false };

  function money(n) {
    if (n === null || n === undefined) return '—';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(n / 1e6 < 10 ? 2 : 0) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    if (n === null || n === undefined) return '—';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(x) {
    if (x === null || x === undefined) return '—';
    return (x > 0 ? '+' : '') + x.toFixed(1) + '%';
  }
  function ageFmt(d) {
    if (d === null || d === undefined) return '—';
    if (d < 365) return d + 'd';
    return (d / 365).toFixed(1) + 'y';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---- header ----
  $('meta').innerHTML = 'Snapshot <b>' + esc(R.as_of) + '</b> · ' + R.board_size + ' ranked rows · ' +
    R.watchlist_size + ' on the watchlist · ' + R.early_size + ' early · model <b>' + esc(R.model_version) + '</b>';

  // ---- filter options ----
  var cats = {}, chains = {};
  rows.forEach(function (r) {
    cats[r.category || '—'] = 1;
    (r.chains || []).forEach(function (c) { chains[c] = 1; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c === '—' ? '' : c; o.textContent = c; $('f-cat').appendChild(o);
  });
  Object.keys(chains).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; $('f-chain').appendChild(o);
  });

  // ---- board ----
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return rows.filter(function (r) {
      if (state.watch && R.watchlist.indexOf(r.slug) < 0) return false;
      if (state.verdict && r.farm.verdict !== state.verdict) return false;
      if (state.cat && (r.category || '') !== state.cat) return false;
      if (state.chain && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function sorted(list) {
    var k = state.sort, d = state.dir;
    return list.slice().sort(function (a, b) {
      var av = k === 'verdict' ? a.farm.verdict : a[k];
      var bv = k === 'verdict' ? b.farm.verdict : b[k];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'string') return av.localeCompare(bv) * d;
      return (av - bv) * d;
    });
  }
  function renderBoard() {
    var list = sorted(filtered());
    $('count').textContent = list.length + ' of ' + rows.length + ' rows';
    $('rows').innerHTML = list.map(function (r) {
      var watch = R.watchlist.indexOf(r.slug) >= 0;
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (r.farm.verdict === 'WATCH' ? 'watch' : '') + '">' +
        '<td>' + r.rank + '</td>' +
        '<td><b>' + esc(r.name) + '</b> <span class="slug">' + esc(r.slug) + '</span>' + (watch ? ' <span class="pill live">watchlist</span>' : '') + '</td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc((r.chains || []).slice(0, 2).join(', ') || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageFmt(r.age_days) + '</td>' +
        '<td class="num">' + money(r.fitted_value_usd) + '</td>' +
        '<td class="num">' + (r.launch_odds * 100).toFixed(0) + '%</td>' +
        '<td class="num"><b>' + money(r.implied_value_usd) + '</b></td>' +
        '<td><span class="pill ' + r.farm.verdict.toLowerCase() + '">' + r.farm.verdict + '</span> <span class="slug">$' + r.farm.gas_usd.toFixed(2) + ' gas</span></td>' +
        '</tr>';
    }).join('');
  }
  $('rows').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.getAttribute('data-slug'));
  });
  document.querySelectorAll('#board th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () {
      var k = th.getAttribute('data-sort');
      if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === 'name' || k === 'category' || k === 'chains' || k === 'verdict' ? 1 : -1; }
      renderBoard();
    });
  });
  $('q').addEventListener('input', function () { state.q = this.value; renderBoard(); });
  $('f-cat').addEventListener('change', function () { state.cat = this.value; renderBoard(); });
  $('f-chain').addEventListener('change', function () { state.chain = this.value; renderBoard(); });
  $('f-verdict').addEventListener('change', function () { state.verdict = this.value; renderBoard(); });
  $('f-watch').addEventListener('change', function () { state.watch = this.checked; renderBoard(); });

  // ---- detail ----
  function openDetail(slug) {
    var r = rows.filter(function (x) { return x.slug === slug; })[0];
    if (!r) return;
    var m = R.model;
    $('detail').innerHTML = '<div class="card">' +
      '<button class="close" id="d-close">Close ✕</button>' +
      '<h2>' + esc(r.name) + '</h2>' +
      '<div class="slugline">' + esc(r.slug) + ' · ' + esc(r.category || '—') + ' · ' + esc((r.chains || []).join(', ') || '—') + ' · rank #' + r.rank + '</div>' +
      '<h3>Implied value — how it is built</h3>' +
      '<div class="kv">' +
      '<div><div class="k">TVL</div><div class="v">' + money(r.tvl_usd) + '</div></div>' +
      '<div><div class="k">7-day change</div><div class="v">' + pct(r.change_7d) + '</div></div>' +
      '<div><div class="k">Age, tokenless</div><div class="v">' + ageFmt(r.age_days) + '</div></div>' +
      '<div><div class="k">Category multiple</div><div class="v">' + r.category_multiple.toFixed(3) + ' <small>× TVL</small></div></div>' +
      '<div><div class="k">Size tilt</div><div class="v">×' + r.size_multiplier.toFixed(3) + '</div></div>' +
      '<div><div class="k">Growth tilt</div><div class="v">×' + r.growth_multiplier.toFixed(3) + '</div></div>' +
      '<div><div class="k">Fitted launch value</div><div class="v">' + money(r.fitted_value_usd) + '</div></div>' +
      '<div><div class="k">Launch odds</div><div class="v">' + (r.launch_odds * 100).toFixed(0) + '%</div></div>' +
      '<div><div class="k">Implied value</div><div class="v">' + money(r.implied_value_usd) + '</div></div>' +
      '</div>' +
      '<p class="note">Fitted value = TVL × ' + r.category_multiple.toFixed(3) + ' (category median mcap/TVL, shrunk) × ' + r.size_multiplier.toFixed(3) +
      ' (size tilt) × ' + r.growth_multiplier.toFixed(3) + ' (7-day growth, shrunk 90%). Implied value = fitted × ' + (r.launch_odds * 100).toFixed(0) +
      '% launch odds. Category multiples are fitted on the snapshot’s ' + R.validation.peers + ' live-token peers; the global median is ' + m.global_multiple.toFixed(3) + '.</p>' +
      '<h3>Farm plan — ' + r.farm.verdict + '</h3>' +
      '<ol class="steps">' + r.farm.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<div class="verdict ' + r.farm.verdict.toLowerCase() + '"><b>' + r.farm.verdict + '</b> — ' + esc(r.farm.verdict_reason) +
      '. Capital $' + r.farm.capital_usd + ' · gas $' + r.farm.gas_usd.toFixed(2) + ' · about ' + r.farm.hours + ' hours over ' + r.farm.hold_days +
      ' days · break-even airdrop $' + r.farm.break_even_usd.toFixed(2) + ' (' + (r.farm.break_even_pct * 100 < 0.001 ? '<0.001' : (r.farm.break_even_pct * 100).toFixed(3)) + '% of implied value).</div>' +
      '</div>';
    $('detail').hidden = false;
    $('d-close').addEventListener('click', closeDetail);
    if (location.hash !== '#slug=' + slug) history.replaceState(null, '', '#slug=' + slug);
  }
  function closeDetail() {
    $('detail').hidden = true;
    $('detail').innerHTML = '';
    if (location.hash.indexOf('#slug=') === 0) history.replaceState(null, '', location.pathname);
  }
  $('detail').addEventListener('click', function (e) { if (e.target === this) closeDetail(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });

  // ---- live view ----
  $('live-rows').innerHTML = R.live.map(function (p) {
    return '<tr><td><b>' + esc(p.name) + '</b> <span class="slug">' + esc(p.slug) + '</span></td><td>' + esc(p.category || '—') + '</td>' +
      '<td class="num">' + money(p.tvl_usd) + '</td><td class="num">' + money(p.mcap_usd) + '</td>' +
      '<td class="num">' + (p.mcap_usd && p.tvl_usd ? (p.mcap_usd / p.tvl_usd).toFixed(3) : '—') + '</td>' +
      '<td class="num">' + pct(p.change_7d) + '</td></tr>';
  }).join('');

  // ---- set aside ----
  var reasons = {};
  R.set_aside.forEach(function (r) { reasons[r.reason] = (reasons[r.reason] || 0) + 1; });
  $('setaside-summary').textContent = R.set_aside_size + ' protocols are not ranked: ' +
    Object.keys(reasons).map(function (k) { return reasons[k] + ' — ' + k; }).join('; ') + '.';
  function renderSetAside() {
    var q = ($('q2').value || '').trim().toLowerCase();
    var list = R.set_aside.filter(function (r) {
      return !q || (r.name + ' ' + r.slug).toLowerCase().indexOf(q) >= 0;
    });
    $('setaside-rows').innerHTML = list.map(function (r) {
      return '<tr><td><b>' + esc(r.name) + '</b> <span class="slug">' + esc(r.slug) + '</span></td><td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td><td>' + esc(r.reason) + '</td></tr>';
    }).join('');
  }
  $('q2').addEventListener('input', renderSetAside);

  // ---- method ----
  (function () {
    var m = R.model, v = R.validation;
    var oddsRows = m.odds_bands.map(function (b) {
      return '<tr><td>' + b.from_days + '–' + (b.to_days === null ? '∞' : b.to_days) + ' days</td><td class="num">' + (b.odds * 100).toFixed(0) + '%</td></tr>';
    }).join('');
    var gasRows = Object.keys(m.gas_usd).sort().map(function (c) {
      return '<tr><td>' + esc(c) + '</td><td class="num">$' + m.gas_usd[c].toFixed(2) + '</td></tr>';
    }).join('');
    $('method').innerHTML = '<div class="method">' +
      '<h3>The model</h3>' +
      '<p>Implied value = TVL × category multiple × size tilt × growth tilt × launch odds. Every number below is fitted from this snapshot at run time — nothing is asserted and no protocol name is special-cased.</p>' +
      '<ul>' +
      '<li><b>Category multiple</b> — median mcap/TVL of the snapshot’s ' + v.peers + ' live-token peers in the same category, winsorised at the 2nd/98th percentiles [' + m.winsor_low.toFixed(4) + ', ' + m.winsor_high.toFixed(2) + '] and shrunk toward the global median ' + m.global_multiple.toFixed(3) + ' with ' + m.shrink_k + ' pseudo-counts. Categories with few peers fall back toward the global median.</li>' +
      '<li><b>Size tilt</b> — log(mcap/TVL) falls with log(TVL), slope ' + m.size_slope.toFixed(3) + ' per e-fold, centred at $' + money(m.size_center_tvl) + ' TVL. A 10× bigger TVL trades at ' + Math.exp(m.size_slope * Math.log(10)).toFixed(2) + '× the multiple.</li>' +
      '<li><b>Growth tilt</b> — 7-day TVL change, clamped to [' + m.growth_floor + '%, +' + m.growth_cap + '%], slope ' + m.growth_slope_raw.toFixed(2) + ' fitted but shrunk ' + Math.round((1 - m.growth_shrink) * 100) + '%: the raw fit is unstable out of sample, so growth is a bounded tilt, not a driver. Its fitted sign is negative — a TVL spike this week mechanically depresses mcap/TVL.</li>' +
      '<li><b>Launch odds</b> — the chance a protocol still tokenless at its age launches in the next year, from the share of protocols of each age that already have a token (hazard), smoothed and clamped to [' + Math.round(m.odds_floor * 100) + '%, ' + Math.round(m.odds_cap * 100) + '%]. Unknown age: ' + Math.round(m.odds_unknown_age * 100) + '%.</li>' +
      '</ul>' +
      '<h3>Launch odds by age</h3><table><thead><tr><th>Tokenless for</th><th class="num">Odds</th></tr></thead><tbody>' + oddsRows + '</tbody></table>' +
      '<h3>Validation — mean |log error| predicting a live peer’s market cap from its TVL</h3>' +
      '<table><thead><tr><th>Spec</th><th class="num">Leave-one-out</th><th class="num">Held-out A→B</th><th class="num">Held-out B→A</th></tr></thead><tbody>' +
      '<tr><td>Flat 0.25 multiple + growth + maturity (house starter)</td><td class="num">' + v.loo_mean_log_err.starter.toFixed(3) + '</td><td class="num">' + v.heldout_mean_log_err.starter.toFixed(3) + '</td><td class="num">' + v.heldout_mean_log_err['starter-b'].toFixed(3) + '</td></tr>' +
      '<tr><td>Category multiples only</td><td class="num">' + v.loo_mean_log_err.category.toFixed(3) + '</td><td class="num">' + v.heldout_mean_log_err.category.toFixed(3) + '</td><td class="num">' + v.heldout_mean_log_err['category-b'].toFixed(3) + '</td></tr>' +
      '<tr><td><b>This radar (final spec)</b></td><td class="num"><b>' + v.loo_mean_log_err.final.toFixed(3) + '</b></td><td class="num"><b>' + v.heldout_mean_log_err.final.toFixed(3) + '</b></td><td class="num"><b>' + v.heldout_mean_log_err['final-b'].toFixed(3) + '</b></td></tr>' +
      '</tbody></table>' +
      '<p>' + esc(v.note) + '</p>' +
      '<h3>Farm verdicts</h3>' +
      '<p>A plan is <b>FARM</b> when its gas is at most $' + m.farm_gas_cap_usd + ' — no more than 5% of a typical $500 airdrop — and the implied value is at least $' + (m.farm_min_implied_usd / 1e6) + 'm, so the launch is big enough to be worth chasing. Otherwise it is <b>WATCH</b>, with the binding reason stated on the row. Gas per transaction is a stated assumption by primary chain:</p>' +
      '<table><thead><tr><th>Chain</th><th class="num">Gas / tx</th></tr></thead><tbody>' + gasRows +
      '<tr><td>Any other chain</td><td class="num">$' + m.gas_default_usd.toFixed(2) + '</td></tr></tbody></table>' +
      '<h3>What this radar does not do</h3>' +
      '<ul><li>The snapshot is frozen at ' + esc(R.as_of) + ' (' + esc(R.source) + '). Nothing here is live; a protocol that launched since, or whose TVL moved since, is not reflected.</li>' +
      '<li>Implied values are model estimates from TVL and the market’s own multiples, not price predictions and not investment advice. A farm plan is a costed checklist, not a promise of an airdrop.</li>' +
      '<li>92 pre-token protocols at or above the $50m floor are set aside, not ranked: without the snapshot’s parentProtocol field the house rule that kept them out of the watchlist cannot be re-checked, so they are listed with their reason instead of guessed at.</li></ul>' +
      '</div>';
  })();

  // ---- tabs + hash ----
  function showView(name) {
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === name); });
    ['board', 'live', 'setaside', 'method'].forEach(function (v) { $('view-' + v).hidden = v !== name; });
  }
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () { showView(b.getAttribute('data-view')); });
  });
  function readHash() {
    var h = location.hash.replace(/^#/, '');
    var parts = {};
    h.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) parts[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    if (parts.view) showView(parts.view);
    if (parts.verdict) { state.verdict = parts.verdict; $('f-verdict').value = parts.verdict; }
    if (parts.category) { state.cat = parts.category; $('f-cat').value = parts.category; }
    if (parts.q) { state.q = parts.q; $('q').value = parts.q; }
    if (parts.watch) { state.watch = true; $('f-watch').checked = true; }
    renderBoard();
    if (parts.slug) openDetail(parts.slug);
  }
  renderBoard();
  renderSetAside();
  readHash();
})();
