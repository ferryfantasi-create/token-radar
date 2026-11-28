// Token Radar dashboard. Reads window.RADAR (data.js), renders the board, the
// detail view, the live-token view, the model sandbox and the methodology.
// No network: every figure comes from the sealed snapshot via data.js.

const D = window.RADAR;
const $ = (s, el) => (el || document).querySelector(s);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmtMoney = (n) => {
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n;
};
const fmtPct = (n) => n === null || n === undefined ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + '%';
const pctClass = (n) => n === null || n === undefined ? '' : (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
const fmtAge = (a) => a === null || a === undefined ? 'unknown' : a + 'd';

/* ---------- the radar-2 model, re-run in the page for the sandbox ---------- */
function sizeFactor(tvl, m) {
  const span = Math.log10(m.size_ceil_usd / m.size_floor_usd);
  const f = 1 + Math.log10(Math.max(tvl, m.size_floor_usd) / m.size_floor_usd) / span;
  return Math.min(2, Math.max(1, f));
}
function lifecycleFactor(age, m) {
  if (age === null || age === undefined) return m.unknown_age_factor;
  if (age < m.lifecycle_ramp_days) return m.lifecycle_floor + (m.lifecycle_peak - m.lifecycle_floor) * (age / m.lifecycle_ramp_days);
  if (age <= m.lifecycle_window_days) return m.lifecycle_peak;
  const over = Math.min(age - m.lifecycle_window_days, m.lifecycle_decay_days);
  return m.lifecycle_peak - (m.lifecycle_peak - m.lifecycle_floor) * (over / m.lifecycle_decay_days);
}
function impliedFor(row, m) {
  const size = sizeFactor(row.tvl_usd, m);
  const g = Math.min(m.growth_cap, Math.max(m.growth_floor, row.change_7d ?? 0));
  const growth = 1 + (g / 100) * m.growth_weight;
  const life = lifecycleFactor(row.age_days, m);
  return { implied: Math.max(1, Math.round(m.base_scale * size * growth * life)), size, growth, life, growthPct: g };
}

/* ---------- farm plans, generated in the page from the row's own record ---------- */
function capitalFor(tvl) { return tvl >= 1e9 ? 250 : tvl >= 1e8 ? 150 : tvl >= 25e6 ? 100 : 50; }
function holdFor(age) { return age === null || age === undefined ? 45 : age < 90 ? 90 : age < 365 ? 60 : 30; }
function actionFor(row, capital, chain) {
  const c = (row.category || '').toLowerCase(), n = row.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Lend $${capital} of USDC into ${n} on ${chain} and leave the deposit earning for the whole hold.`;
  if (c.includes('dex') || c.includes('leveraged farm') || c.includes('liquidity manager')) return `Add $${capital} of liquidity to ${n}'s deepest pool on ${chain} and keep the LP position open.`;
  if (c.includes('yield aggregator') || c.includes('yield') || c.includes('farm')) return `Deposit $${capital} of USDC into ${n}'s highest-TVL vault on ${chain} and let the yield compound.`;
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('basis') || c.includes('options') || c.includes('synthetic')) return `Post $${capital} of USDC as margin on ${n} and open one small hedged trade.`;
  if (c.includes('rwa') || c.includes('reserve currency')) return `Buy $${capital} of ${n}'s yield-bearing asset on ${chain} and hold it in your wallet.`;
  if (c.includes('curator') || c.includes('allocator')) return `Allocate $${capital} to a ${n} vault on ${chain} and hold the vault shares.`;
  if (c.includes('stable') || c.includes('algo-stable')) return `Mint or hold $${capital} of the stable asset issued through ${n} on ${chain}.`;
  if (c.includes('prediction')) return `Fund your account with $${capital} and take one position in a ${n} market.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${n} on ${chain} and keep the policy active.`;
  if (c.includes('launchpad')) return `Stake $${capital} in ${n}'s launch pool on ${chain} and join one sale.`;
  if (c.includes('governance')) return `Lock $${capital} of the governance asset through ${n} and vote once.`;
  if (c.includes('payment')) return `Route $${capital} of payments through ${n} on ${chain} and keep the receipts.`;
  return `Deposit $${capital} of USDC into ${n} on ${chain} and keep the position open.`;
}
function farmSteps(row) {
  const chain = row.chains[0] || 'its main chain';
  const capital = capitalFor(row.tvl_usd), hold = holdFor(row.age_days);
  const steps = [
    { t: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', c: 'under $3 of gas for the first transaction', time: '5 minutes' },
    { t: actionFor(row, capital, chain), c: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`, time: '15 minutes to set up' },
  ];
  if (row.chains.length > 1) {
    steps.push({ t: `Repeat the same position on ${row.chains[1]}, the protocol's second chain, so the activity is visible on more than one network.`, c: `another $${Math.round(capital / 2)} of capital and about $4 of gas`, time: '15 minutes' });
  } else {
    steps.push({ t: `Open a second, smaller position in the same pool on ${chain} a week later, so the activity spans two separate weeks.`, c: `another $${Math.round(capital / 2)} of capital and about $2 of gas`, time: '10 minutes' });
  }
  steps.push(
    { t: 'Do one qualifying action each week — a deposit, a borrow, a swap or a vote — so the wallet stays active.', c: 'about $2 of gas a week', time: '10 minutes a week' },
    { t: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, c: `the $${capital} stays in the position`, time: `${hold} days` },
    { t: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`, c: 'no fee to check, and never pay to claim', time: '10 minutes' },
    { t: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', c: 'nothing but the log', time: '5 minutes' },
  );
  return steps;
}

/* ---------- shared bits ---------- */
function statsStrip() {
  const top = D.rows[0];
  return `<div class="stats">
    <div class="stat"><div class="v">${D.board_size}</div><div class="l">ranked protocols</div></div>
    <div class="stat"><div class="v">${D.watchlist_size}</div><div class="l">on the watchlist</div></div>
    <div class="stat"><div class="v">${D.early_size}</div><div class="l">early, below the $${(D.floor_usd / 1e6).toFixed(0)}M floor</div></div>
    <div class="stat"><div class="v">${esc(top.name)}</div><div class="l">rank #1 · ${fmtMoney(top.implied_value_usd)} implied</div></div>
    <div class="stat"><div class="v">${D.model_version}</div><div class="l">model · snapshot ${D.as_of}</div></div>
  </div>`;
}
function rowHtml(r, rankOverride) {
  return `<tr data-slug="${esc(r.slug)}" class="${r.rank === 1 ? 'top1' : ''}">
    <td><span class="rankbadge">#${rankOverride ?? r.rank}</span></td>
    <td><b>${esc(r.name)}</b><br><span style="color:var(--dim);font-size:12px">${esc(r.slug)}</span></td>
    <td>${esc(r.category || '—')}</td>
    <td>${r.chains.slice(0, 3).map((c) => `<span class="tag">${esc(c)}</span>`).join('')}${r.chains.length > 3 ? `<span class="tag">+${r.chains.length - 3}</span>` : ''}</td>
    <td class="num">${fmtMoney(r.tvl_usd)}</td>
    <td class="num ${pctClass(r.change_7d)}">${fmtPct(r.change_7d)}</td>
    <td class="num"><b>${fmtMoney(r.implied_value_usd)}</b></td>
    <td class="num">${fmtAge(r.age_days)}</td>
  </tr>`;
}
function boardTable(rows, rankOverride) {
  return `<table><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">7d</th><th class="num">Implied value</th><th class="num">Age</th></tr></thead>
  <tbody>${rows.map((r, i) => rowHtml(r, rankOverride ? i + 1 : undefined)).join('')}</tbody></table>`;
}

/* ---------- views ---------- */
function boardView(params) {
  const cats = [...new Set(D.rows.map((r) => r.category).filter(Boolean))].sort();
  const chains = [...new Set(D.rows.flatMap((r) => r.chains))].sort();
  const q = (params.q || '').toLowerCase();
  const cat = params.cat || '', chain = params.chain || '';
  const minTvl = Number(params.mintvl || 0);
  const sort = params.sort || 'implied';
  let rows = D.rows.filter((r) =>
    (!q || r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q)) &&
    (!cat || r.category === cat) && (!chain || r.chains.includes(chain)) && r.tvl_usd >= minTvl);
  const by = {
    implied: (a, b) => b.implied_value_usd - a.implied_value_usd,
    tvl: (a, b) => b.tvl_usd - a.tvl_usd,
    growth: (a, b) => (b.change_7d ?? -999) - (a.change_7d ?? -999),
    age: (a, b) => (b.age_days ?? -1) - (a.age_days ?? -1),
    name: (a, b) => a.name.localeCompare(b.name),
  }[sort];
  rows = [...rows].sort(by);
  const sel = (name, opts, val) => `<select data-f="${name}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `${statsStrip()}
  <h1>Pre-token board</h1>
  <p class="lede">Every protocol on the snapshot's watchlist, plus every other rankable pre-token protocol below the floor — ranked by implied value under model ${D.model_version}. Click a row for its model breakdown and farm plan.</p>
  <div class="controls">
    <label>Search<input data-f="q" type="search" placeholder="name or slug…" value="${esc(params.q || '')}"></label>
    <label>Category${sel('cat', [['', 'All categories'], ...cats.map((c) => [c, c])], cat)}</label>
    <label>Chain${sel('chain', [['', 'All chains'], ...chains.map((c) => [c, c])], chain)}</label>
    <label>Min TVL${sel('mintvl', [[0, 'Any'], [1e7, '≥ $10M'], [25e6, '≥ $25M'], [5e7, '≥ $50M'], [1e8, '≥ $100M'], [5e8, '≥ $500M'], [1e9, '≥ $1B']], minTvl)}</label>
    <label>Sort by${sel('sort', [['implied', 'Implied value'], ['tvl', 'TVL'], ['growth', '7d growth'], ['age', 'Age'], ['name', 'Name A–Z']], sort)}</label>
    <span class="count">${rows.length} of ${D.board_size} rows</span>
  </div>
  ${boardTable(rows, sort !== 'implied')}`;
}

function factorBar(label, value, min, max, cls, note) {
  const w = Math.max(2, Math.min(100, ((value - min) / (max - min)) * 100));
  return `<div class="factor"><div class="row"><span>${label}</span><b>${value.toFixed(2)}×</b></div>
  <div class="bar"><i class="${cls}" style="width:${w.toFixed(0)}%"></i></div><p>${note}</p></div>`;
}

function detailView(slug) {
  const r = D.rows.find((x) => x.slug === slug);
  if (!r) return `<h1>Not on the board</h1><p class="lede">No ranked protocol has the slug “${esc(slug)}”. <a href="#/board">Back to the board →</a></p>`;
  const m = impliedFor(r, D.model);
  const steps = farmSteps(r);
  return `<p><a href="#/board">← Back to the board</a></p>
  <h1>${esc(r.name)} <span style="color:var(--muted);font-size:16px">#${r.rank} · ${fmtMoney(r.implied_value_usd)} implied</span></h1>
  <p class="lede">${esc(r.category || 'Uncategorised')} · ${r.chains.map(esc).join(', ')} · records no token — pre-token.</p>
  <div class="detail-grid">
    <div>
      <div class="card"><h2>Key facts</h2><dl class="kv">
        <dt>TVL</dt><dd>${fmtMoney(r.tvl_usd)}</dd>
        <dt>7-day change</dt><dd class="${pctClass(r.change_7d)}">${fmtPct(r.change_7d)}</dd>
        <dt>Listed</dt><dd>${esc(r.listed_at || 'unknown')} (${fmtAge(r.age_days)})</dd>
        <dt>Chains</dt><dd>${r.chains.map(esc).join(', ') || '—'}</dd>
        <dt>Token status</dt><dd>pre-token (no market cap, no CoinGecko id, no symbol)</dd>
      </dl></div>
      <div class="card"><h2>Farm plan — 7 steps</h2>
        <ol class="steps">${steps.map((s) => `<li>${esc(s.t)}<div class="meta"><b>Cost:</b> ${esc(s.c)} · <b>Time:</b> ${esc(s.time)}</div></li>`).join('')}</ol>
        <p style="color:var(--muted);font-size:12px;margin:12px 0 0">Steps are generated from this protocol's own record — its category, chains, TVL and age — not from a list of names. Never pay to claim an airdrop.</p>
      </div>
    </div>
    <div>
      <div class="card"><h2>Model breakdown · ${D.model_version}</h2>
        ${factorBar('Size factor', m.size, 1, 2, '', `Log-scale TVL: ${fmtMoney(r.tvl_usd)} sits between the $5M floor and the $10B ceiling.`)}
        ${factorBar('Growth multiplier', m.growth, 0.4, 2.2, 'g', `7-day change ${fmtPct(r.change_7d)} clamped to −60…+120%, full weight.`)}
        ${factorBar('Lifecycle multiplier', m.life, 0.8, 1.15, 'a', `${fmtAge(r.age_days)} old: ${r.age_days === null || r.age_days === undefined ? 'age unknown, neutral 1.00×' : r.age_days < 90 ? 'still ramping up' : r.age_days <= 730 ? 'inside the launch window' : 'past the launch window, decaying'}.`)}
        <div class="formula">implied = $${(D.model.base_scale / 1e6).toFixed(0)}M × ${m.size.toFixed(2)} × ${m.growth.toFixed(2)} × ${m.life.toFixed(2)}
         = ${fmtMoney(m.implied)}</div>
        <p style="color:var(--muted);font-size:12px">The submitted board ranks by these same numbers. Change them in the <a href="#/sandbox">model sandbox</a> to see the board re-rank live.</p>
      </div>
    </div>
  </div>`;
}

function liveView() {
  return `${statsStrip()}
  <h1>Live tokens</h1>
  <p class="lede">Protocols whose token already trades, by market cap. These are the market's own values — they are never mixed into the ranked board, which is only for protocols that record no token.</p>
  <div class="note">Not ranked: a live token has a price already, so a model-implied value would be meaningless beside it.</div>
  <table class="plain"><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">7d</th></tr></thead>
  <tbody>${D.live.map((p, i) => `<tr><td>${i + 1}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.category || '—')}</td><td>${p.chains.slice(0, 3).map((c) => `<span class="tag">${esc(c)}</span>`).join('')}</td><td class="num">${fmtMoney(p.tvl_usd)}</td><td class="num">${p.mcap_usd === null ? '—' : fmtMoney(p.mcap_usd)}</td><td class="num ${pctClass(p.change_7d)}">${fmtPct(p.change_7d)}</td></tr>`).join('')}</tbody></table>`;
}

const SANDBOX_DEFAULTS = { base: 100, weight: 1.0, cap: 120, peak: 1.15 };
let sandbox = { ...SANDBOX_DEFAULTS };
function sandboxView() {
  const slider = (key, label, min, max, step, unit, note) => `<div class="slider"><label><span>${label}</span><b id="sv-${key}">${sandbox[key]}${unit}</b></label>
    <input type="range" data-s="${key}" min="${min}" max="${max}" step="${step}" value="${sandbox[key]}"><p>${note}</p></div>`;
  return `${statsStrip()}
  <h1>Model sandbox</h1>
  <p class="lede">Change the model's constants and the board re-ranks live, in this page only. The submitted board keeps the constants in the Methodology — this sandbox never changes it.</p>
  <div class="sandbox-grid">
    <div class="card">
      ${slider('base', 'Base scale', 50, 200, 5, 'M', 'The anchor: what a $1B protocol at zero growth in its window is worth.')}
      ${slider('weight', 'Growth weight', 0, 2, 0.1, '×', 'How much seven-day momentum moves the value. 1.0 is the submitted model.')}
      ${slider('cap', 'Growth cap', 60, 300, 10, '%', 'The fastest seven-day rise the model credits, before clamping.')}
      ${slider('peak', 'Lifecycle peak', 1.0, 1.3, 0.05, '×', 'The boost inside the 90–730 day launch window.')}
      <button class="btn ghost" id="sb-reset">Reset to the submitted model</button>
    </div>
    <div>
      <div id="sb-results">${sandboxResults()}</div>
    </div>
  </div>`;
}

function sandboxResults() {
  const m = { ...D.model, base_scale: sandbox.base * 1e6, growth_weight: sandbox.weight, growth_cap: sandbox.cap, lifecycle_peak: sandbox.peak };
  const rescored = D.rows.map((r) => ({ ...r, ...impliedFor(r, m) })).sort((a, b) => b.implied - a.implied);
  const top10old = new Set(D.rows.slice(0, 10).map((r) => r.slug));
  const moved = rescored.slice(0, 10).filter((r) => !top10old.has(r.slug)).length;
  return `<div class="note">Sandbox top 10: ${moved} protocol${moved === 1 ? '' : 's'} in it ${moved === 1 ? 'is' : 'are'} outside the submitted top 10.</div>
      ${boardTable(rescored.slice(0, 25).map((r) => ({ ...r, implied_value_usd: r.implied })), true)}`;
}

function methodView() {
  const m = D.model;
  const rows = [
    ['Base scale', '$' + (m.base_scale / 1e6).toFixed(0) + 'M', 'Anchor value before the three multipliers.'],
    ['Size factor', '1.00–2.00', '1 + log10(TVL / $5M) / log10(2000). $5M → 1.00, $50M → 1.30, $1B → 1.70, $10B → 2.00.'],
    ['Growth weight', m.growth_weight.toFixed(1) + '×', 'Seven-day change, clamped to −60…+120% (null counts as 0), at full weight.'],
    ['Lifecycle peak', m.lifecycle_peak.toFixed(2) + '×', '0.80 at listing, ramping to the peak over 90 days, held to day 730, decaying to 0.80 by day 1,825. Unknown age → 1.00.'],
  ];
  return `<h1>Methodology</h1>
  <p class="lede">Model ${D.model_version}, run on the sealed DefiLlama snapshot of ${D.as_of} (758 protocols at or above $5M TVL; floor $50M). The snapshot does not move: every run of this radar reads the same bytes.</p>
  <div class="card"><h2>The model</h2>
    <div class="formula">size      = 1 + log10(TVL / $5M) / log10(2000)          1.00–2.00
growth    = clamp(7-day change, −60%, +120%)
implied   = $100M × size × (1 + growth × 1.0) × lifecycle</div>
    <p>Size is logarithmic on purpose: the starter's linear TVL × 0.25 lets the biggest protocol win by brute size. Here a flat $2.7B giant in its window scores about $210M, while a $50M protocol growing 120% in seven days scores about $330M — momentum can beat mass. Growth is clamped because a one-week TVL spike is noisy; the lifecycle factor peaks in the 90–730 day window, when a protocol is proven but has not yet had years to launch.</p>
    <table class="plain"><thead><tr><th>Constant</th><th>Value</th><th>What it does</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
  </div>
  <div class="card"><h2>Coverage — what is ranked, and what is left out</h2>
    <ul style="margin:0;padding-left:20px">
      <li>Ranked: all ${D.watchlist_size} watchlist slugs, plus every other rankable pre-token protocol below the floor — ${D.board_size} rows in all (${D.early_size} early).</li>
      <li>Rankable means: records no token (no market cap, no CoinGecko id, no symbol), not a versioned pool, and not a wrapped, staked or bridged product of a token that already trades — the same product rule the watchlist uses, applied to the whole board. A wrapped product can never launch a token of its own, so it cannot top a farming board.</li>
      <li>Live-token protocols (${D.live_size} shown) are kept apart with the market's own values and never ranked.</li>
      <li>No protocol name is ever special-cased. The same function scores every row; the sandbox re-runs it.</li>
    </ul>
  </div>
  <div class="card"><h2>Sources and limits</h2>
    <ul style="margin:0;padding-left:20px">
      <li>Data: ${esc(D.source)}.</li>
      <li>“Records no token” is what the snapshot says — a protocol on the board may still have a token its DefiLlama record does not carry.</li>
      <li>Implied value is this radar's own claim from the snapshot's figures. It is not a prediction that a token launches, when it launches, or what it would trade at.</li>
      <li>Farm plans are generated from each protocol's own record (category, chains, TVL, age). Costs are estimates in USDC and gas; check the protocol's own pages before moving funds.</li>
    </ul>
  </div>`;
}

/* ---------- routing ---------- */
function parseHash() {
  const h = location.hash.replace(/^#/, '') || '/board';
  const [path, query] = h.split('?');
  const params = {};
  if (query) for (const kv of query.split('&')) { const [k, v] = kv.split('='); if (k) params[k] = decodeURIComponent(v || ''); }
  return { path, params };
}
function render() {
  const { path, params } = parseHash();
  const view = $('#view');
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === path.split('/')[1]));
  if (path === '/board') view.innerHTML = boardView(params);
  else if (path === '/live') view.innerHTML = liveView();
  else if (path === '/sandbox') view.innerHTML = sandboxView();
  else if (path === '/method') view.innerHTML = methodView();
  else if (path.startsWith('/protocol/')) view.innerHTML = detailView(decodeURIComponent(path.slice(10)));
  else view.innerHTML = `<h1>Not found</h1><p class="lede"><a href="#/board">Back to the board →</a></p>`;
  $('#asof').textContent = 'snapshot ' + D.as_of + ' · model ' + D.model_version;
  wire(params);
  window.__shotReady = true;
}
function goBoard(params) {
  const q = Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  location.hash = '#/board' + (q ? '?' + q : '');
}
function bindRows() {
  $('#view').querySelectorAll('tbody tr[data-slug]').forEach((tr) => tr.addEventListener('click', () => { location.hash = '#/protocol/' + tr.dataset.slug; }));
}
function wire(params) {
  const view = $('#view');
  bindRows();
  view.querySelectorAll('[data-f]').forEach((el) => {
    el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', () => {
      const next = { ...params, [el.dataset.f]: el.value };
      if (el.dataset.f === 'q') {
        window.__focusQ = true;
        clearTimeout(window.__qt); window.__qt = setTimeout(() => goBoard(next), 350);
      } else goBoard(next);
    });
  });
  view.querySelectorAll('[data-s]').forEach((el) => el.addEventListener('input', () => {
    sandbox[el.dataset.s] = Number(el.value);
    const b = $('#sv-' + el.dataset.s);
    if (b) b.textContent = el.value + (el.dataset.s === 'base' ? 'M' : el.dataset.s === 'cap' ? '%' : '×');
    clearTimeout(window.__st);
    window.__st = setTimeout(() => { const box = $('#sb-results'); if (box) { box.innerHTML = sandboxResults(); bindRows(); } }, 200);
  }));
  const reset = $('#sb-reset');
  if (reset) reset.addEventListener('click', () => { sandbox = { ...SANDBOX_DEFAULTS }; render(); });
  if (window.__focusQ) {
    window.__focusQ = false;
    const q = view.querySelector('[data-f="q"]');
    if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }
}
window.addEventListener('hashchange', render);
render();
