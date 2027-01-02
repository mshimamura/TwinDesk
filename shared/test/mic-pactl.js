// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// Audio › Microphone on Linux without pactl (#1031): the .deb depends on pulseaudio-utils, the only package with pactl, and the
// card says what's missing on the receive side, for a phone and a computer alike, instead of its usual hint.
//   node shared/test/mic-pactl.js
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..'), read = (...f) => fs.readFileSync(path.join(root, ...f), 'utf8');

const build = read('linux', 'installer', 'build.js');
assert.ok(/'pulseaudio-utils'/.test(build), 'the .deb depends on pulseaudio-utils');
assert.ok(!/pipewire-pulse'/.test(build), 'pipewire-pulse has no pactl: it must not stand in for pulseaudio-utils');
const missing = (read('core', 'engine', 'mic.cpp').match(/done\("(pactl isn[^"]*)"\)/) || [])[1];
assert.ok(missing && /install pulseaudio-utils for/.test(missing), 'the engine names the package');

function card() {
  const rows = new Map(), el = () => ({ hidden: false }), sw = () => ({ set() {} }), sel = () => ({ options() {}, set() {} });
  const UI = {
    api: { setAudio() {} }, switch: sw, select: sel, card: el, deviceKind: (s) => s.kind, peer: () => ({ name: 'Phone' }),
    row: (label) => { const r = { ...el(), hint: '', setHint(h) { this.hint = h; } }; rows.set(label, r); return r; },
  };
  const t = (k, v) => String(k).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] != null ? v[n] : n === 'name' ? 'Phone' : n === 'me' ? 'PC' : `{${n}}`));
  vm.runInNewContext(read('shared', 'ui', 'ui-mic.js'), { UI, I18n: { t } });
  const c = UI.micCard();
  return { ...c, recv: () => rows.get('Use Phone’s microphone on PC').hint };
}
const cfg = { micSend: false, micReceive: true, micDevice: '', micOut: '' }, phone = { bridge: { state: 'ready', iosMic: { on: true } } };
const hint = (kind, audio) => { const c = card(); c.update({ kind, audio, phone }); return c.recv(); };
for (const kind of ['android', 'ios', 'computer']) {
  assert.strictEqual(hint(kind, { ...cfg, mic: { error: missing, linux: true, peerAccepts: true } }), missing, `${kind}: the card says pactl is missing`);
  assert.notStrictEqual(hint(kind, { ...cfg, micReceive: false, mic: { error: missing, linux: true } }), missing, `${kind}: off, no error`);
}
assert.ok(/TwinDesk Microphone/.test(hint('android', { ...cfg, mic: { error: 'Allow TwinDesk to use the microphone', linux: true } })), 'another error stays off this row');
console.log('mic-pactl: ok');
