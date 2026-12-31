import test from 'node:test';
import assert from 'node:assert/strict';
import { ADDITIONS, OPTIONS, SECTIONS } from '../site/js/options.js';
import { buildCommand, check, computeScaling, emptyState, fromQuery, hasAddition, parseCommand, setAddition, shellQuote, toQuery, tokenize, validate } from '../site/js/command.js';

const make = (opts, rest = {}) => ({ ...emptyState(), opts, ...rest });
const texts = (state) => check(state).map((i) => i.text).join('\n');

test('option table is consistent', () => {
  const names = OPTIONS.flatMap((o) => [o.id, ...(o.aliases ?? [])]);
  assert.equal(new Set(names).size, names.length);
  const shorts = OPTIONS.map((o) => o.short).filter(Boolean);
  assert.equal(new Set(shorts).size, shorts.length);
  const sections = new Set(SECTIONS.map((s) => s.id));
  for (const o of OPTIONS) {
    assert.ok(sections.has(o.section), o.id);
    if (o.type === 'enum' && o.def) assert.equal(validate(o, o.def), null, o.id);
  }
});

test('builds Steam and terminal commands', () => {
  assert.equal(buildCommand(emptyState()), 'gamescope -- %command%');
  const opts = { 'nested-height': '720', 'output-height': '1440', scaler: 'integer', fullscreen: true };
  assert.equal(buildCommand(make(opts)), 'gamescope -h 720 -H 1440 -S integer -f -- %command%');
  assert.equal(buildCommand(make(opts, { longFlags: true })), 'gamescope --nested-height 720 --output-height 1440 --scaler integer --fullscreen -- %command%');
  assert.equal(buildCommand(make({}, { before: 'DXVK_HDR=1', wrapper: 'gamemoderun', gameArgs: '-novid' })), 'DXVK_HDR=1 gamescope -- gamemoderun %command% -novid');
  assert.equal(buildCommand(make({}, { target: 'terminal' })), 'gamescope');
  assert.equal(buildCommand(make({}, { target: 'terminal', game: 'vkcube' })), 'gamescope -- vkcube');
});

test('leaves invalid values out', () => {
  const state = make({ sharpness: '99', 'nested-refresh': '59.9', fullscreen: true });
  assert.equal(buildCommand(state), 'gamescope -f -- %command%');
  assert.equal(check(state).filter((i) => i.level === 'error').length, 2);
});

test('quotes shell words', () => {
  assert.equal(shellQuote('DP-1,HDMI-A-1'), 'DP-1,HDMI-A-1');
  assert.equal(shellQuote('~/my cursor.png'), "~/'my cursor.png'");
  assert.equal(shellQuote("a'; rm x"), "'a'\\''; rm x'");
  assert.equal(shellQuote(''), "''");
  assert.equal(tokenize(shellQuote(`it's "$HOME"`))[0].value, `it's "$HOME"`);
});

test('parses every option it can write, in both flag styles', () => {
  const sample = { flag: () => true, int: (o) => String(o.min ?? 1), float: () => '0.5', enum: (o) => o.values.at(-1)[0], text: (o) => (o.pattern ? o.placeholder : 'some file') };
  const opts = Object.fromEntries(OPTIONS.map((o) => [o.id, sample[o.type](o)]));
  for (const longFlags of [false, true]) {
    const { state, notes } = parseCommand(buildCommand(make(opts, { longFlags })));
    assert.deepEqual(state.opts, opts);
    assert.deepEqual(notes, []);
  }
});

test('parses the forms people paste', () => {
  const { state } = parseCommand('LD_PRELOAD="" /usr/bin/gamescope -W1920 -H 1080 -bf --fsr-sharpness=5 -- env FOO="a b" %command% -dx11');
  assert.deepEqual(state.opts, { 'output-width': '1920', 'output-height': '1080', borderless: true, fullscreen: true, sharpness: '5' });
  assert.equal(state.before, 'LD_PRELOAD=""');
  assert.equal(state.wrapper, 'env FOO="a b"');
  assert.equal(state.gameArgs, '-dx11');

  const term = parseCommand('gamescope -f vkcube --c 2').state;
  assert.equal(term.target, 'terminal');
  assert.equal(term.game, 'vkcube --c 2');
});

test('translates removed options and keeps unknown ones', () => {
  const { state, notes } = parseCommand('gamescope -U -i --hdr-itm-enable --brand-new 3 -f -- %command%');
  assert.deepEqual(state.opts, { filter: 'fsr', scaler: 'integer', 'hdr-itm-enabled': true, fullscreen: true });
  assert.equal(state.extra, '--brand-new 3');
  assert.equal(notes.length, 3);
});

test('rejects text it cannot read', () => {
  assert.throws(() => parseCommand('mangohud %command%'), /no gamescope/);
  assert.throws(() => parseCommand('gamescope -- "oops'), /never closed/);
});

test('share links round-trip and drop bad input', () => {
  const state = make({ filter: 'fsr', fullscreen: true, cursor: '~/a b.png' }, { target: 'terminal', game: 'vkcube', before: 'A=1&B=2' });
  assert.deepEqual(fromQuery(toQuery(state)), state);
  assert.deepEqual(fromQuery('filter=evil&sharpness=x&nope=1&__proto__=1').opts, {});
});

test('scaling matches gamescope', () => {
  const s = (w, h, W, H, extra = {}) => computeScaling({ 'nested-width': w, 'nested-height': h, 'output-width': W, 'output-height': H, ...extra });
  assert.deepEqual(s('1920', '1080', '3440', '1440').bars, [440, 0]);
  assert.deepEqual(s('640', '480', '2560', '1440', { scaler: 'integer' }).picture, [1920, 1440]);
  assert.deepEqual(s('1280', '720', '1920', '1080', { scaler: 'integer' }).picture, [1280, 720]);
  assert.deepEqual(s('1280', '960', '2560', '1440', { scaler: 'stretch' }).picture, [2560, 1440]);
  assert.deepEqual(computeScaling({}).game, [1280, 720]);
  assert.deepEqual(computeScaling({ 'nested-height': '1080' }).game, [1920, 1080]);
  assert.equal(computeScaling({ 'nested-width': '1920' }), null);
});

test('warns about combinations that do nothing or fail', () => {
  assert.match(texts(make({ 'nested-width': '1920' })), /game height too/);
  assert.match(texts(make({ sharpness: '2' })), /Sharpness does nothing/);
  assert.doesNotMatch(texts(make({ sharpness: '2', filter: 'fsr' })), /Sharpness/);
  assert.match(texts(make({ 'vr-overlay-modal': true })), /SteamVR/);
  assert.match(texts(make({ fullscreen: true, backend: 'drm' })), /has no window/);
  assert.match(texts(make({}, { wrapper: 'mangohud' })), /mangohud/);
});

const item = (value) => ADDITIONS.find((a) => a.value === value);

test('every addition switches on, survives import, and switches off cleanly', () => {
  for (const a of ADDITIONS) {
    const state = make({}, { before: 'FOO="a b"', wrapper: 'mywrap', gameArgs: '-x' });
    const original = buildCommand(state);
    setAddition(state, a, true);
    assert.ok(hasAddition(state, a), a.value);
    assert.ok(hasAddition(parseCommand(buildCommand(state)).state, a), a.value);
    setAddition(state, a, false);
    assert.equal(buildCommand(state), original, a.value);
  }
});

test('additions land where they work', () => {
  const state = emptyState();
  for (const v of ['--mangoapp', 'gamemoderun', 'OBS_VKCAPTURE=1', 'ENABLE_VKBASALT=1', 'DXVK_HDR=1', 'LD_PRELOAD=', '-novid']) setAddition(state, item(v), true);
  assert.equal(buildCommand(state), 'DXVK_HDR=1 LD_PRELOAD="" gamescope --mangoapp -- env OBS_VKCAPTURE=1 ENABLE_VKBASALT=1 gamemoderun %command% -novid');
});

test('additions replace conflicting entries', () => {
  const state = make({}, { before: 'ENABLE_VKBASALT=0 mangohud', gameArgs: '-dx11' });
  setAddition(state, item('ENABLE_VKBASALT=1'), true);
  setAddition(state, item('-dx12'), true);
  setAddition(state, item('obs-gamecapture'), true);
  setAddition(state, item('DXVK_HDR=1'), true);
  assert.equal(buildCommand(state), 'DXVK_HDR=1 mangohud gamescope -- env ENABLE_VKBASALT=1 obs-gamecapture %command% -dx12');
  setAddition(state, item('OBS_VKCAPTURE=1'), true);
  assert.equal(state.wrapper, 'env ENABLE_VKBASALT=1 OBS_VKCAPTURE=1');
});

test('additions leave a field with an open quote alone', () => {
  const state = make({}, { wrapper: 'foo "bar' });
  assert.throws(() => setAddition(state, item('gamemoderun'), true), /never closed/);
  assert.equal(state.wrapper, 'foo "bar');
});

test('Wayland additions build a working command and point out what is missing', () => {
  const state = emptyState();
  setAddition(state, item('SDL_VIDEODRIVER=wayland'), true);
  assert.match(texts(state), /Allow native Wayland games/);
  setAddition(state, item('--expose-wayland'), true);
  setAddition(state, item('--backend wayland'), true);
  assert.doesNotMatch(texts(state), /Allow native Wayland games/);
  assert.equal(buildCommand(state), 'gamescope --expose-wayland --backend wayland -- env SDL_VIDEODRIVER=wayland %command%');
  assert.match(texts(make({}, { before: 'SDL_VIDEODRIVER=wayland' })), /removes SDL_VIDEODRIVER/);
});

test('GameMode and game-performance replace each other', () => {
  const state = emptyState();
  setAddition(state, item('gamemoderun'), true);
  setAddition(state, item('game-performance'), true);
  assert.equal(buildCommand(state), 'gamescope -- game-performance %command%');
});
