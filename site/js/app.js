import { ADDITION_GROUPS, CHECKED_VERSION, COMMON_SIZES, OPTIONS, PAIRS, SECTIONS, SHORTCUTS, byId } from './options.js';
import { LAUNCH_FIELDS, buildCommand, buildParts, check, computeScaling, emptyState, fromQuery, hasAddition, parseCommand, setAddition, toQuery, validate } from './command.js';

const $ = (id) => document.getElementById(id);
const STORE = 'gamescope-generator';

/** Small element builder. Text always goes in as text, never as HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k in node && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k === 'className' ? 'class' : k, v);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

let state = emptyState();
const rows = []; // { node, group, text, ids, launch, sync }
const groups = new Map();

// ---------- this screen ----------

function detectedScreen() {
  const dpr = window.devicePixelRatio || 1;
  const a = Math.round(screen.width * dpr);
  const b = Math.round(screen.height * dpr);
  // A phone is not the display the game will run on.
  return Math.min(screen.width, screen.height) < 600 ? null : [Math.max(a, b), Math.min(a, b)];
}
const here = detectedScreen();
const [baseW, baseH] = here ?? [2560, 1440];

const sizes = (w, h) => ({ 'nested-width': String(w), 'nested-height': String(h), 'output-width': String(baseW), 'output-height': String(baseH) });
const even = (n) => Math.round(n / 2) * 2;
const PRESETS = [
  { name: 'Upscale with FSR', note: 'Render at three quarters size, then sharpen', opts: { ...sizes(even(baseW * .75), even(baseH * .75)), filter: 'fsr', fullscreen: true } },
  { name: 'Pixel-perfect retro', note: '640 × 480 in whole multiples', opts: { ...sizes(640, 480), scaler: 'integer', filter: 'nearest', fullscreen: true } },
  { name: 'Stretched 4:3', note: '1280 × 960 across the whole screen', opts: { ...sizes(1280, 960), scaler: 'stretch', fullscreen: true } },
  { name: 'HDR', note: 'Native size with HDR output', opts: { ...sizes(baseW, baseH), 'hdr-enabled': true, fullscreen: true } },
  { name: 'Borderless, mouse captured', note: 'Native size, pointer stays in the game', opts: { ...sizes(baseW, baseH), borderless: true, 'force-grab-cursor': true } },
  { name: 'Limit to 30 FPS', note: 'Full size, vsynced games only', opts: { ...sizes(baseW, baseH), 'nested-refresh': '30', fullscreen: true } },
];

// ---------- form ----------

function setOpt(id, value) {
  if (value === undefined || value === '' || value === false) delete state.opts[id];
  else state.opts[id] = value;
  update();
}

const flagText = (o) => [o.short && `-${o.short}`, `--${o.id}`].filter(Boolean).join(', ');

function addRow(group, node, info) {
  group.append(node);
  rows.push({ node, group, ...info });
}

function optionRow(opt) {
  const id = `opt-${opt.id}`;
  const error = el('p', { className: 'field-error', id: `${id}-error` });
  const help = opt.help && el('p', { className: 'help', id: `${id}-help` }, opt.help);
  const describedby = [help && `${id}-help`, `${id}-error`].filter(Boolean).join(' ');
  let input;
  let control;
  if (opt.type === 'flag') {
    control = input = el('input', { type: 'checkbox', id, 'aria-describedby': describedby });
    input.addEventListener('change', () => setOpt(opt.id, input.checked));
  } else if (opt.type === 'enum') {
    const defName = opt.values.find(([v]) => v === opt.def);
    control = input = el('select', { id, 'aria-describedby': describedby },
      el('option', { value: '' }, defName ? `Default (${opt.def})` : 'Not set'),
      ...opt.values.map(([v, name]) => el('option', { value: v }, /^\d+$/.test(v) ? name : `${v}: ${name}`)));
    input.addEventListener('change', () => setOpt(opt.id, input.value));
  } else {
    input = el('input', { type: 'text', id, placeholder: opt.placeholder ?? '', spellcheck: 'false', 'aria-describedby': describedby,
      inputmode: opt.type === 'int' ? 'numeric' : opt.type === 'float' ? 'decimal' : 'text' });
    input.addEventListener('input', () => setOpt(opt.id, input.value.trim()));
    control = opt.unit ? el('div', { className: 'with-unit' }, input, el('span', {}, opt.unit)) : input;
  }
  const node = el('div', { className: `row${opt.type === 'flag' ? ' flag-row' : ''}` },
    el('div', {},
      el('label', { for: id }, el('span', { className: 'name' }, opt.label), el('span', { className: 'flag' }, flagText(opt))),
      help, error),
    control);
  const sync = () => {
    const value = state.opts[opt.id];
    if (opt.type === 'flag') input.checked = value === true;
    // Leave the field alone while someone types, or trailing spaces would vanish.
    else if (input.value.trim() !== (value ?? '')) input.value = value ?? '';
    showProblem(input, error, opt);
  };
  return [node, { text: [opt.label, flagText(opt), ...(opt.aliases ?? []), opt.help ?? '', ...(opt.values ?? []).flat()].join(' '), ids: [opt.id], sync }];
}

function showProblem(input, error, opt) {
  const value = state.opts[opt.id];
  const problem = value === undefined ? null : validate(opt, value);
  input.setAttribute('aria-invalid', String(Boolean(problem)));
  const text = problem ? `${opt.label} ${problem}.` : '';
  if (error.textContent !== text) error.textContent = text;
}

function pairRow(pair) {
  const dims = [byId.get(pair.width), byId.get(pair.height)];
  const helpId = `pair-${pair.width}-help`;
  const errors = dims.map(() => el('p', { className: 'field-error' }));
  const inputs = dims.map((o, i) => {
    const input = el('input', { type: 'text', inputmode: 'numeric', id: `opt-${o.id}`, 'aria-label': o.label, 'aria-describedby': helpId, placeholder: i ? 'Height' : 'Width' });
    input.addEventListener('input', () => setOpt(o.id, input.value.trim()));
    return input;
  });
  const choose = (w, h) => {
    if (w) { state.opts[pair.width] = String(w); state.opts[pair.height] = String(h); }
    else { delete state.opts[pair.width]; delete state.opts[pair.height]; }
    update();
  };
  const list = COMMON_SIZES.map(([w, h]) => el('option', { value: `${w}x${h}` }, `${w} × ${h}`));
  const select = el('select', { 'aria-label': `${pair.label}: common sizes` },
    el('option', { value: '' }, 'Not set'),
    here && !COMMON_SIZES.some(([w, h]) => w === here[0] && h === here[1]) && el('option', { value: here.join('x') }, `${here[0]} × ${here[1]} (this screen)`) || null,
    ...list, el('option', { value: 'custom', disabled: true }, 'Custom size'));
  if (here) for (const o of select.options) if (o.value === here.join('x') && !o.text.includes('this')) o.text += ' (this screen)';
  select.addEventListener('change', () => choose(...(select.value ? select.value.split('x') : [])));
  const node = el('div', { className: 'row', role: 'group', 'aria-label': pair.label },
    el('div', {},
      el('span', { className: 'name' }, pair.label),
      el('span', { className: 'flag' }, dims.map((o) => `-${o.short}`).join(', ') + `  ${dims.map((o) => `--${o.id}`).join(', ')}`),
      el('p', { className: 'help', id: helpId }, pair.help), ...errors),
    el('div', { className: 'size' }, select, inputs[0], el('span', { 'aria-hidden': 'true' }, '×'), inputs[1]));
  const sync = () => {
    dims.forEach((o, i) => {
      if (inputs[i].value.trim() !== (state.opts[o.id] ?? '')) inputs[i].value = state.opts[o.id] ?? '';
      showProblem(inputs[i], errors[i], o);
    });
    const [w, h] = dims.map((o) => state.opts[o.id]);
    const key = w || h ? `${w}x${h}` : '';
    select.value = [...select.options].some((o) => o.value === key) ? key : 'custom';
  };
  return [node, { text: `${pair.label} ${pair.help} resolution ${dims.map(flagText).join(' ')}`, ids: dims.map((o) => o.id), sync }];
}

const LAUNCH = [
  { field: 'game', label: 'Program to run', placeholder: 'vkcube', help: 'The command for your game, exactly as you would type it.', only: 'terminal' },
  { field: 'before', label: 'Before gamescope', placeholder: 'DXVK_HDR=1', help: 'Environment variables, separated by spaces. Quote any value that contains spaces.' },
  { field: 'wrapper', label: 'Before the game', placeholder: 'gamemoderun', help: 'A wrapper that runs inside gamescope, around the game.' },
  { field: 'gameArgs', label: 'Game arguments', placeholder: '-novid', help: 'Options for the game itself.', only: 'steam' },
  { field: 'extra', label: 'Extra gamescope options', placeholder: '--new-option', help: 'For options this page does not list.' },
];

function launchRow({ field, label, placeholder, help, only }) {
  const id = `launch-${field}`;
  const input = el('input', { type: 'text', id, className: 'mono', placeholder, spellcheck: 'false', autocapitalize: 'off', 'aria-describedby': `${id}-help` });
  input.addEventListener('input', () => { state[field] = input.value; update(); });
  const node = el('div', { className: 'row launch' },
    el('div', {}, el('label', { for: id, className: 'name' }, label), el('p', { className: 'help', id: `${id}-help` }, help)), input);
  const sync = () => { if (input.value !== state[field]) input.value = state[field]; };
  return [node, { text: `${label} ${help}`, ids: [], launch: field, only, sync }];
}

function makeGroup(id, title, open) {
  const count = el('span', { className: 'count' });
  const node = el('details', { className: 'group', open }, el('summary', {}, title, count));
  groups.set(node, { count, wasOpen: open });
  $('sections').append(node);
  return node;
}

function additionRow(item, only) {
  const id = `add-${item.value.replace(/\W+/g, '-')}`;
  const input = el('input', { type: 'checkbox', id, 'aria-describedby': `${id}-help` });
  input.addEventListener('change', () => {
    try {
      setAddition(state, item, input.checked);
    } catch (e) {
      notice([`Could not change ${item.label}. ${e.message} Check the fields under “Game and environment”.`]);
    }
    update();
  });
  const node = el('div', { className: 'row addition' }, input,
    el('div', {}, el('label', { for: id }, el('span', { className: 'name' }, item.label), el('span', { className: 'flag' }, item.text ?? item.value)),
      el('p', { className: 'help', id: `${id}-help` }, item.help)));
  return [node, { text: `${item.label} ${item.value} ${item.help}`, ids: [], only, used: () => hasAddition(state, item), sync: () => { input.checked = hasAddition(state, item); } }];
}

function buildForm() {
  for (const s of SECTIONS) {
    const group = makeGroup(s.id, s.title, s.open);
    if (s.id === 'resolution') for (const p of PAIRS) addRow(group, ...pairRow(p));
    else for (const o of OPTIONS) if (o.section === s.id) addRow(group, ...optionRow(o));
    if (s.id === 'resolution') {
      const popular = makeGroup('popular', 'Popular additions', true);
      for (const g of ADDITION_GROUPS) {
        const list = el('div', { className: 'additions', role: 'group', 'aria-label': g.title }, el('h3', {}, g.title));
        popular.append(list);
        for (const item of g.items) {
          const [node, info] = additionRow(item, g.only);
          list.append(node);
          rows.push({ node, group: popular, ...info });
        }
      }
      const launch = makeGroup('launch', 'Game and environment', true);
      for (const f of LAUNCH) addRow(launch, ...launchRow(f));
    }
  }
  for (const p of PRESETS) {
    const b = el('button', { type: 'button' }, p.name, el('small', {}, p.note));
    b.addEventListener('click', () => {
      state.opts = { ...p.opts };
      state.extra = '';
      update();
      announce(`${p.name} loaded.`);
    });
    $('presets').append(b);
  }
  for (const [key, what] of SHORTCUTS) $('shortcuts').append(el('div', {}, el('dt', {}, `Super + ${key}`), el('dd', {}, what)));
  $('version').textContent = CHECKED_VERSION;
}

// ---------- search ----------

let searching = false;
function applySearch() {
  const q = $('search').value.trim();
  // Flags are case-sensitive (-w and -W differ), words are not.
  const isFlag = /^-\w$/.test(q);
  const words = q.toLowerCase().split(/\s+/);
  const matches = (r) => !q || (isFlag ? r.ids.some((id) => `-${byId.get(id).short}` === q) : words.every((w) => r.text.toLowerCase().includes(w)));

  if (q && !searching) for (const [node, g] of groups) g.wasOpen = node.open;
  let shown = 0;
  const live = new Set();
  for (const r of rows) {
    const show = matches(r) && (!r.only || r.only === state.target);
    r.node.hidden = !show;
    if (show) { shown++; live.add(r.group); }
  }
  for (const [node, g] of groups) {
    node.hidden = !live.has(node);
    if (q) node.open = true;
    else if (searching) node.open = g.wasOpen;
  }
  searching = Boolean(q);
  $('search-status').textContent = !q ? '' : shown ? `${shown} ${shown === 1 ? 'match' : 'matches'}` : 'No option matches. Try a shorter word.';
}

// ---------- output ----------

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

/** A test card at the game's resolution: any distortion shows in the circle. */
function testCard(w, h) {
  const u = Math.min(w, h) / 100;
  const cx = w / 2;
  const cy = h / 2;
  const cell = 12.5 * u;
  const lines = [];
  for (let x = cx % cell; x < w; x += cell) lines.push(`M${x} 0V${h}`);
  for (let y = cy % cell; y < h; y += cell) lines.push(`M0 ${y}H${w}`);
  const colors = ['#d9d9d2', '#d6b545', '#45aeb0', '#4f9e57', '#a8599b', '#b8473d', '#3d5a9e'];
  const bar = (70 * u) / colors.length;
  return [
    svg('rect', { width: w, height: h, fill: '#34495c' }),
    svg('path', { d: lines.join(''), stroke: '#7f9ab0', 'stroke-width': .5 * u, fill: 'none' }),
    ...colors.map((fill, i) => svg('rect', { x: cx - 35 * u + i * bar, y: cy - 16 * u, width: bar + .1 * u, height: 32 * u, fill })),
    svg('circle', { cx, cy, r: 43 * u, fill: 'none', stroke: '#f2f4f0', 'stroke-width': 1.8 * u }),
    svg('rect', { x: .9 * u, y: .9 * u, width: w - 1.8 * u, height: h - 1.8 * u, fill: 'none', stroke: '#f2f4f0', 'stroke-width': 1.8 * u }),
  ];
}

function renderPreview() {
  const s = computeScaling(state.opts);
  $('screen').hidden = !s;
  if (!s) {
    $('screen-caption').textContent = 'Fix the resolution settings to see the preview.';
    return;
  }
  const [W, H] = s.output;
  const [w, h] = s.game;
  const [pw, ph] = s.picture;
  const size = (a, b) => `${a} × ${b}`;
  $('screen').style.setProperty('--ratio', W / H);
  $('screen').replaceChildren(svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `The game picture covers ${size(pw, ph)} of a ${size(W, H)} output` },
    svg('svg', { x: s.bars[0], y: s.bars[1], width: Math.max(pw, 1), height: Math.max(ph, 1), viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none' }, ...testCard(w, h))));

  const times = (n) => `${Number(n.toFixed(2))}×`;
  const [sx, sy] = s.scale;
  const uneven = Math.abs(sx - sy) > .005;
  const bits = [`${size(w, h)} game on a ${size(W, H)} output.`];
  if (uneven) bits.push(`Stretched ${times(sx)} across and ${times(sy)} down.`);
  else bits.push(Math.abs(sx - 1) < .005 ? 'Shown at its own size.' : `Scaled ${times(sx)}.`);
  const sides = Math.round(s.bars[0]);
  const ends = Math.round(s.bars[1]);
  if (sides > 0) bits.push(`Black bars of ${sides} px left and right.`);
  if (ends > 0) bits.push(`Black bars of ${ends} px top and bottom.`);
  if (state.opts.fullscreen && !state.opts['output-height']) bits.push('In fullscreen, the output becomes your monitor’s size instead.');
  $('screen-caption').textContent = bits.join(' ');
}

function renderIssues() {
  const issues = check(state);
  const label = { error: 'Fix: ', warn: 'Check: ', info: '' };
  $('issues-section').hidden = !issues.length;
  $('issues').replaceChildren(...issues.map((i) => el('li', { className: i.level }, label[i.level] && el('b', {}, label[i.level]) || null, i.text)));
}

function update() {
  const parts = buildParts(state);
  $('command').replaceChildren(...parts.flatMap((p, i) => [i ? ' ' : '', el('span', { className: p.kind }, p.text)]));
  $('bar-command').textContent = buildCommand(state);
  document.querySelector(`input[name=target][value=${state.target}]`).checked = true;
  $('long-flags').checked = state.longFlags;
  $('target-hint').textContent = state.target === 'steam'
    ? 'In Steam, open the game’s Properties and paste this into Launch Options.'
    : 'Set the program to run under “Game and environment”.';

  const counts = new Map();
  for (const r of rows) {
    r.sync();
    const used = r.used ? (!r.only || r.only === state.target) && r.used() : r.launch ? (!r.only || r.only === state.target) && state[r.launch].trim() !== '' : r.ids.some((id) => state.opts[id] !== undefined);
    r.node.classList.toggle('is-set', used);
    if (used) counts.set(r.group, (counts.get(r.group) ?? 0) + 1);
  }
  for (const [node, g] of groups) g.count.textContent = counts.get(node) ? `${counts.get(node)} set` : '';

  applySearch();
  renderPreview();
  renderIssues();
  try { localStorage.setItem(STORE, toQuery(state)); } catch { /* storage may be blocked */ }
}

// ---------- actions ----------

function announce(text) { $('live').textContent = text; }

function notice(lines) {
  $('notice').hidden = !lines.length;
  $('notice-text').replaceChildren(...lines.map((t) => el('p', {}, t)));
}

async function copy(button) {
  const isLink = button.dataset.copy === 'link';
  const query = toQuery(state);
  const text = isLink ? `${location.origin}${location.pathname}${query ? `#${query}` : ''}` : buildCommand(state);
  let ok = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard API is unavailable on plain http and in some embedded browsers.
    const area = el('textarea', { className: 'sr' });
    area.value = text;
    document.body.append(area);
    area.select();
    ok = document.execCommand('copy');
    area.remove();
    button.focus();
  }
  button.dataset.label ??= button.textContent;
  button.textContent = ok ? 'Copied' : 'Copy failed';
  announce(ok ? (isLink ? 'Link copied.' : 'Command copied.') : 'Copy failed. Select the text and copy it yourself.');
  clearTimeout(button.timer);
  button.timer = setTimeout(() => { button.textContent = button.dataset.label; }, 1800);
}

function loadLink() {
  const query = location.hash.slice(1);
  if (!query) return false;
  state = fromQuery(query);
  // The saved copy takes over from here, so later edits survive a reload.
  history.replaceState(null, '', location.pathname + location.search);
  notice(LAUNCH_FIELDS.some((f) => state[f].trim())
    ? ['These settings came from a link and include custom commands. Read the whole command before you run it.'] : []);
  return true;
}

function wireTheme() {
  const root = document.documentElement;
  const label = () => { $('theme').textContent = root.dataset.theme === 'light' ? 'Dark mode' : 'Light mode'; };
  $('theme').addEventListener('click', () => {
    if (root.dataset.theme === 'light') delete root.dataset.theme;
    else root.dataset.theme = 'light';
    try { localStorage.setItem(`${STORE}-theme`, root.dataset.theme ?? 'dark'); } catch { /* storage may be blocked */ }
    label();
  });
  label();
}

function wire() {
  for (const r of document.querySelectorAll('input[name=target]')) r.addEventListener('change', () => { state.target = r.value; update(); });
  $('long-flags').addEventListener('change', (e) => { state.longFlags = e.target.checked; update(); });
  for (const b of document.querySelectorAll('[data-copy]')) b.addEventListener('click', () => copy(b));
  $('reset').addEventListener('click', () => {
    state = { ...emptyState(), target: state.target, longFlags: state.longFlags };
    notice([]);
    update();
    announce('All settings cleared.');
  });
  $('notice-close').addEventListener('click', () => notice([]));
  $('search').addEventListener('input', applySearch);
  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('import-go').addEventListener('click', () => {
    $('import-error').textContent = '';
    try {
      const { state: next, notes } = parseCommand($('import-text').value);
      state = { ...next, longFlags: state.longFlags };
      notice(notes);
      update();
      $('import-text').value = '';
      $('import').open = false;
      announce('Settings loaded.');
    } catch (e) {
      $('import-error').textContent = e.message;
    }
  });
  addEventListener('hashchange', () => { if (loadLink()) update(); });
  // On small screens, keep the command in reach once the full one has scrolled away.
  new IntersectionObserver(([e]) => $('bar').classList.toggle('show', !e.isIntersecting)).observe(document.querySelector('.command'));
}

buildForm();
wireTheme();
wire();
if (!loadLink()) {
  try { state = fromQuery(localStorage.getItem(STORE) ?? ''); } catch { /* start empty */ }
}
update();
