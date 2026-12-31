// Pure logic: state in, command out, and back again. No DOM access here.
import { ADDITIONS, OPTIONS, LEGACY, byId } from './options.js';

export const LAUNCH_FIELDS = ['before', 'extra', 'wrapper', 'gameArgs', 'game'];

export function emptyState() {
  return { target: 'steam', longFlags: false, opts: {}, before: '', extra: '', wrapper: '', gameArgs: '', game: '' };
}

// ---------- values ----------

const INT_MAX = 2147483647;

/** Returns a problem description, or null if the value can be used. */
export function validate(opt, value) {
  if (opt.type === 'flag') return value === true ? null : 'must be on or off';
  const v = String(value);
  if (opt.type === 'enum') return opt.values.some(([k]) => k === v) ? null : 'is not one of the choices';
  if (opt.type === 'text') return !opt.pattern || opt.pattern.test(v) ? null : `must be ${opt.patternHint}`;
  const isInt = opt.type === 'int';
  if (!(isInt ? /^-?\d+$/ : /^-?(\d+\.?\d*|\.\d+)$/).test(v)) return isInt ? 'must be a whole number' : 'must be a number';
  const n = Number(v);
  const max = opt.max ?? (isInt ? INT_MAX : Infinity);
  if (opt.exclusiveMin && n <= opt.min) return `must be more than ${opt.min}`;
  if (opt.min !== undefined && n < opt.min) return `must be at least ${opt.min}`;
  if (n > max) return `must be at most ${max}`;
  return null;
}

/** Quotes one shell word. A leading ~/ stays outside the quotes so it still expands. */
export function shellQuote(value) {
  const v = String(value);
  if (/^[\w@%+=:,./~-]+$/.test(v)) return v;
  if (v.startsWith('~/')) return `~/${shellQuote(v.slice(2))}`;
  return `'${v.replaceAll("'", `'\\''`)}'`;
}

// ---------- state -> command ----------

/** Splits the command into parts so the page can style them. */
export function buildParts(state) {
  const parts = [];
  const raw = (kind, text) => { const t = text.trim(); if (t) parts.push({ kind, text: t }); };
  raw('raw', state.before);
  parts.push({ kind: 'program', text: 'gamescope' });
  for (const opt of OPTIONS) {
    const value = state.opts[opt.id];
    if (value === undefined || validate(opt, value)) continue;
    const flag = opt.short && !state.longFlags ? `-${opt.short}` : `--${opt.id}`;
    parts.push({ kind: 'option', id: opt.id, text: opt.type === 'flag' ? flag : `${flag} ${shellQuote(value)}` });
  }
  raw('raw', state.extra);
  if (state.target === 'steam') {
    parts.push({ kind: 'sep', text: '--' });
    raw('raw', state.wrapper);
    parts.push({ kind: 'program', text: '%command%' });
    raw('raw', state.gameArgs);
  } else if (state.game.trim()) {
    parts.push({ kind: 'sep', text: '--' });
    raw('raw', state.wrapper);
    raw('raw', state.game);
  }
  return parts;
}

export const buildCommand = (state) => buildParts(state).map((p) => p.text).join(' ');

// ---------- command -> state ----------

/** Splits shell text into words, remembering where each one started and ended. */
export function tokenize(text) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i])) { i++; continue; }
    const start = i;
    let value = '';
    while (i < text.length && !/\s/.test(text[i])) {
      const c = text[i];
      if (c === "'" || c === '"') {
        i++;
        while (i < text.length && text[i] !== c) {
          if (c === '"' && text[i] === '\\' && '"\\$`'.includes(text[i + 1] ?? ' ')) i++;
          value += text[i++];
        }
        if (i >= text.length) throw new Error(`A ${c} quote is never closed.`);
        i++;
      } else if (c === '\\') {
        if (text[i + 1] !== '\n') value += text[i + 1] ?? '';
        i += 2;
      } else {
        value += c;
        i++;
      }
    }
    // A lone line continuation is not a word.
    if (value || /['"]/.test(text.slice(start, i))) tokens.push({ value, start, end: Math.min(i, text.length) });
  }
  return tokens;
}

const longNames = new Map();
for (const o of OPTIONS) for (const n of [o.id, ...(o.aliases ?? [])]) longNames.set(n, o);
const shortNames = new Map(OPTIONS.filter((o) => o.short).map((o) => [o.short, o]));

function findLong(name) {
  if (longNames.has(name)) return longNames.get(name);
  // getopt_long accepts any unambiguous abbreviation.
  const hits = new Set([...longNames].filter(([n]) => n.startsWith(name)).map(([, o]) => o));
  return hits.size === 1 ? [...hits][0] : undefined;
}

/** Reads an existing command. Returns { state, notes }; throws if it has no gamescope call. */
export function parseCommand(text) {
  const tokens = tokenize(text);
  const at = tokens.findIndex((t) => t.value === 'gamescope' || t.value.endsWith('/gamescope'));
  if (at < 0) throw new Error('There is no gamescope command in that text.');

  const state = emptyState();
  const notes = [];
  const extra = [];
  state.before = text.slice(0, tokens[at].start).trim();

  const set = (opt, value) => {
    const problem = opt.type === 'enum' && validate(opt, value);
    if (problem) notes.push(`Skipped --${opt.id} ${value}: it ${problem}.`);
    else state.opts[opt.id] = value;
  };
  const legacy = (name, shown) => {
    const [id, value] = LEGACY[name];
    set(byId.get(id), value);
    notes.push(`Replaced ${shown}, which gamescope no longer has, with --${id} ${value}.`);
  };
  const hasLaterSeparator = (from) => tokens.slice(from).some((t) => t.value === '--');

  let i = at + 1;
  let rest = text.length;
  for (; i < tokens.length; i++) {
    const { value: word, start, end } = tokens[i];
    if (word === '--') { rest = end; break; }
    if (!word.startsWith('-') || word === '-') { rest = start; break; }

    const needValue = (shown) => {
      const next = tokens[++i];
      if (!next || next.value === '--') {
        i--;
        notes.push(`Skipped ${shown}: it has no value.`);
        return undefined;
      }
      return next.value;
    };

    if (word.startsWith('--')) {
      const eq = word.indexOf('=');
      const name = eq < 0 ? word.slice(2) : word.slice(2, eq);
      const opt = Object.hasOwn(LEGACY, name) ? undefined : findLong(name);
      if (opt) {
        if (opt.type === 'flag') set(opt, true);
        else {
          const v = eq < 0 ? needValue(word) : word.slice(eq + 1);
          if (v !== undefined) set(opt, v);
        }
      } else if (name.length > 1 && Object.hasOwn(LEGACY, name)) {
        legacy(name, word);
      } else {
        // Unknown: keep it as written, along with its value if it seems to have one.
        let stop = end;
        const next = tokens[i + 1];
        if (eq < 0 && next && !next.value.startsWith('-') && hasLaterSeparator(i + 1)) { stop = next.end; i++; }
        extra.push(text.slice(start, stop));
        notes.push(`Kept ${word} as an extra option: this page does not know it.`);
      }
      continue;
    }

    // Short options, possibly bundled: -bf, -W1920
    for (let c = 1; c < word.length; c++) {
      const opt = shortNames.get(word[c]);
      if (!opt) {
        if (Object.hasOwn(LEGACY, word[c])) legacy(word[c], `-${word[c]}`);
        else {
          extra.push(`-${word[c]}`);
          notes.push(`Kept -${word[c]} as an extra option: this page does not know it.`);
        }
      } else if (opt.type === 'flag') {
        set(opt, true);
      } else {
        const v = word.slice(c + 1) || needValue(`-${word[c]}`);
        if (v !== undefined) set(opt, v);
        break;
      }
    }
  }

  state.extra = extra.join(' ');
  const tail = text.slice(rest).trim();
  const cmd = tail.indexOf('%command%');
  if (cmd >= 0) {
    state.wrapper = tail.slice(0, cmd).trim();
    state.gameArgs = tail.slice(cmd + '%command%'.length).trim();
  } else if (tail) {
    state.target = 'terminal';
    state.game = tail;
  }
  return { state, notes };
}

// ---------- popular additions ----------
// The launch fields stay the only record of these, so typing, importing and
// ticking a box can never disagree.

const SLOT_FIELD = { env: 'before', 'game-env': 'wrapper', wrapper: 'wrapper', arg: 'gameArgs' };
const isAssignment = (t) => /^\w+=/.test(t.value);

function findAddition(text, item) {
  const tokens = tokenize(text);
  return tokens.find((t) => t.value === item.value || (item.slot === 'wrapper' && t.value.endsWith(`/${item.value}`)));
}

export function hasAddition(state, item) {
  if (item.slot === 'option') return state.opts[item.id] === (item.setting ?? true);
  try { return Boolean(findAddition(state[SLOT_FIELD[item.slot]], item)); } catch { return false; }
}

const splice = (text, start, end, insert = '') =>
  [text.slice(0, start).trim(), insert, text.slice(end).trim()].filter(Boolean).join(' ');

function removeTokens(text, match) {
  for (const t of tokenize(text).filter(match).reverse()) text = splice(text, t.start, t.end);
  // An `env` with nothing left to set is harmless but pointless.
  const [first, second] = tokenize(text);
  if (first?.value === 'env' && !(second && (isAssignment(second) || second.value.startsWith('-')))) text = splice(text, first.start, first.end);
  return text;
}

/** Turns an addition on or off in place. Throws if a field has an unclosed quote. */
export function setAddition(state, item, on) {
  if (item.slot === 'option') {
    if (on) state.opts[item.id] = item.setting ?? true;
    else delete state.opts[item.id];
    return;
  }
  const field = SLOT_FIELD[item.slot];
  if (!on) {
    state[field] = removeTokens(state[field], (t) => t.value === item.value || (item.slot === 'wrapper' && t.value.endsWith(`/${item.value}`)));
    return;
  }
  for (const other of ADDITIONS) if (item.group && other.group === item.group && other !== item && hasAddition(state, other)) setAddition(state, other, false);
  if (hasAddition(state, item)) return;

  const add = item.text ?? item.value;
  if (item.slot === 'wrapper' || item.slot === 'arg') {
    tokenize(state[field]); // refuse to add inside an open quote
    state[field] = `${state[field].trim()} ${add}`.trim();
    return;
  }
  // Replace any other value for the same variable, wherever it was set.
  const name = item.value.slice(0, item.value.indexOf('=') + 1);
  for (const f of ['before', 'wrapper']) state[f] = removeTokens(state[f], (t) => t.value.startsWith(name));
  // Variables go after the ones already leading the field, ahead of any program.
  const text = state[field];
  const tokens = tokenize(text);
  const usesEnv = tokens[0]?.value === 'env' && !tokens[1]?.value.startsWith('-');
  let n = usesEnv ? 1 : 0;
  while (tokens[n] && isAssignment(tokens[n])) n++;
  const at = n ? tokens[n - 1].end : 0;
  state[field] = splice(text, at, at, item.slot === 'game-env' && !usesEnv ? `env ${add}` : add);
}

// ---------- share links ----------

export function toQuery(state) {
  const q = new URLSearchParams();
  if (state.target !== 'steam') q.set('_target', state.target);
  if (state.longFlags) q.set('_long', '1');
  for (const f of LAUNCH_FIELDS) if (state[f].trim()) q.set(`_${f}`, state[f].trim());
  for (const o of OPTIONS) if (state.opts[o.id] !== undefined) q.set(o.id, o.type === 'flag' ? '1' : state.opts[o.id]);
  return q.toString();
}

/** Anyone can write a link, so only known keys and usable values are read. */
export function fromQuery(query) {
  const q = new URLSearchParams(query);
  const state = emptyState();
  if (q.get('_target') === 'terminal') state.target = 'terminal';
  state.longFlags = q.get('_long') === '1';
  for (const f of LAUNCH_FIELDS) state[f] = (q.get(`_${f}`) ?? '').replace(/[\r\n]+/g, ' ');
  for (const o of OPTIONS) {
    if (!q.has(o.id)) continue;
    const value = o.type === 'flag' ? true : q.get(o.id).replace(/[\r\n]+/g, ' ');
    if (!validate(o, value)) state.opts[o.id] = value;
  }
  return state;
}

// ---------- scaling, as in calc_scale_factor_scaler() ----------

/** Assumes the game fills the resolution it is given. Returns null if a size is unusable. */
export function computeScaling(opts) {
  const size = (id) => {
    if (opts[id] === undefined) return 0;
    return validate(byId.get(id), opts[id]) ? NaN : Number(opts[id]);
  };
  let [w, h, W, H] = ['nested-width', 'nested-height', 'output-width', 'output-height'].map(size);
  if ([w, h, W, H].some(Number.isNaN) || (w && !h) || (W && !H)) return null;
  H ||= 720;
  W ||= Math.floor((H * 16) / 9);
  if (!h) { w = W; h = H; }
  w ||= Math.floor((h * 16) / 9);
  if (!w || !W) return null;

  const scaler = opts.scaler ?? 'auto';
  let sx = W / w;
  let sy = H / h;
  if (scaler !== 'stretch') {
    let s = Math.min(sx, sy);
    const max = opts['max-scale'];
    if (scaler === 'auto' && max !== undefined && !validate(byId.get('max-scale'), max)) s *= Math.min(1, Number(max));
    if (scaler === 'integer' && s > 1) s = Math.floor(s);
    sx = sy = s;
  }
  const pw = Math.round(w * sx);
  const ph = Math.round(h * sy);
  return { game: [w, h], output: [W, H], picture: [pw, ph], scale: [sx, sy], bars: [(W - pw) / 2, (H - ph) / 2] };
}

// ---------- advice ----------

/** Problems with a setup, most serious first. level: error | warn | info */
export function check(state) {
  const o = state.opts;
  const has = (id) => o[id] !== undefined;
  const out = [];
  const add = (level, text) => out.push({ level, text });
  const names = (list) => list.map((x) => `--${x.id}`).join(', ');

  for (const opt of OPTIONS) {
    const problem = has(opt.id) && validate(opt, o[opt.id]);
    if (problem) add('error', `${opt.label} ${problem}. It is left out of the command.`);
  }
  if (has('nested-width') && !has('nested-height')) add('error', 'Set a game height too. gamescope exits if it gets a width alone.');
  if (has('output-width') && !has('output-height')) add('error', 'Set an output height too. gamescope exits if it gets a width alone.');

  const backend = o.backend ?? 'auto';
  const used = OPTIONS.filter((x) => has(x.id));
  const misplaced = (key, ok, text) => {
    const list = used.filter((x) => x[key]);
    if (list.length && !ok) add('warn', `${text}: ${names(list)}.`);
  };
  misplaced('vr', backend === 'openvr', 'Only the SteamVR overlay backend uses');
  misplaced('embedded', ['auto', 'drm'].includes(backend), `Only the DRM backend uses`);
  misplaced('nested', backend !== 'drm', 'The DRM backend has no window, so it ignores');

  if (has('display-index') && backend !== 'sdl' && backend !== 'drm') add('warn', 'Monitor number only works with the SDL backend. On a Wayland desktop, automatic picks Wayland instead.');
  if (has('sharpness') && !['fsr', 'nis', 'sgsr'].includes(o.filter)) add('warn', 'Sharpness does nothing until the filter is FSR, NIS or SGSR.');
  if (has('max-scale') && has('scaler') && o.scaler !== 'auto') add('warn', 'Maximum window scale only applies when the scaling mode is automatic.');
  if (!has('hdr-enabled') && ['hdr-sdr-content-nits', 'hdr-itm-enabled', 'hdr-itm-sdr-nits', 'hdr-itm-target-nits'].some(has)) add('warn', 'Turn on HDR output for the other HDR settings to matter.');
  else if (!has('hdr-itm-enabled') && (has('hdr-itm-sdr-nits') || has('hdr-itm-target-nits'))) add('warn', 'Turn on “Convert SDR to HDR” for the conversion brightness to matter.');
  if (/\bmangohud\b/i.test(`${state.before} ${state.wrapper}`)) add('warn', 'gamescope advises against wrapping with mangohud. Use the MangoHud overlay option instead.');
  if (/(^|\s)ENABLE_VKBASALT=/.test(state.before)) add('warn', 'gamescope removes ENABLE_VKBASALT before it starts the game. Use the vkBasalt switch, which sets it inside gamescope.');
  const vars = `${state.before} ${state.wrapper}`;
  const protonWayland = /\bPROTON_(ENABLE|USE)_WAYLAND=1/.test(vars);
  if ((protonWayland || /\bSDL_VIDEO_?DRIVER=wayland/.test(state.wrapper)) && !has('expose-wayland')) add('warn', 'Turn on “Allow native Wayland games” too, or the game has no Wayland display to connect to.');
  if (protonWayland) add('info', 'GE-Proton recommends its default Xwayland driver with gamescope. If the game misbehaves, turn off Wayland in Proton games first.');
  if (/\bSDL_VIDEO_?DRIVER=/.test(state.before)) add('warn', 'gamescope removes SDL_VIDEODRIVER before it starts the game. Use the “Wayland in SDL games” switch, which sets it inside gamescope.');
  if (/\bDXVK_HDR=1/.test(vars) && !has('hdr-enabled')) add('warn', 'HDR in Proton games needs HDR output turned on as well.');
  if (has('steam') && state.target === 'steam') add('warn', 'Steam integration is for running the Steam client inside gamescope, not for a single game’s launch options.');

  const s = computeScaling(o);
  if (backend !== 'drm' && backend !== 'openvr') {
    if (!has('nested-height') && !has('output-height') && !has('output-width') && !has('nested-width')) add('info', 'With no sizes set, the game sees a 1280 × 720 screen, even in fullscreen.');
    else if (s && (has('output-height') || !has('fullscreen')) && s.scale[0] < 1 && s.scale[1] < 1) add('info', 'The game renders larger than the output, so the picture is shrunk to fit.');
  }
  if (has('fullscreen') && has('borderless')) add('info', 'Fullscreen already has no border, so borderless only matters once you leave fullscreen.');
  if (state.target === 'terminal' && !state.game.trim()) add('info', 'Enter a program to run, or gamescope opens with nothing in it.');

  const newer = used.filter((x) => x.since);
  if (o.filter === 'sgsr') newer.push({ id: 'filter sgsr', since: '3.16.29' });
  if (newer.length) add('info', `Needs a recent gamescope: ${newer.map((x) => `--${x.id} (${x.since})`).join(', ')}.`);

  const rank = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
