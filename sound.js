// Звук: всё синтезируется в браузере, без файлов.
const Sound = (() => {
  let ac, out, mus, noiseBuf, on = true, timer, step = 0, next = 0, rainG;
  function init() {
    if (ac) { if (ac.state == 'suspended') ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination);
    mus = ac.createGain(); mus.gain.value = .3; mus.connect(out);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    timer = setInterval(music, 60); next = ac.currentTime + .1;
  }
  function tone(f, t, len, type = 'triangle', vol = .3, to, dest = out) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(dest); o.start(t); o.stop(t + len + .02);
  }
  function noise(t, len, freq, vol, q = 1, dest = out) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * .5, len + .02);
  }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  let sad = false; const SAD = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], SMEL = [76, 0, 0, 72, 0, 0, 71, 0, 69, 0, 0, 0, 72, 0, 71, 0, 67, 0, 0, 0, 72, 0, 0, 0, 74, 0, 71, 0, 67, 0, 0, 0];
  const CH = [[48, 64, 67, 71], [45, 60, 64, 67], [50, 62, 65, 69], [43, 59, 62, 65]], MEL = [76, 0, 79, 0, 83, 81, 0, 79, 76, 0, 72, 0, 74, 76, 0, 0, 77, 0, 81, 0, 84, 81, 0, 77, 74, 0, 71, 0, 74, 79, 0, 0];
  function music() { // спокойная мелодия по кругу
    if (!ac || ac.state != 'running' || document.hidden) return; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const s = step % 64, c = (sad ? SAD : CH)[(step >> 3) % 4], k = s % 8;
      if (k == 0 || k == 3 || k == 6) tone(hz(c[0] - (k == 6 ? 5 : 0)), next, .28, 'triangle', .5, 0, mus);
      if (k == 2 || k == 5) for (const n of c.slice(1)) tone(hz(n), next, .16, 'square', .045, 0, mus);
      if (!sad && k % 2 == 0) noise(next, .04, 7500, .12, 1, mus); if (!sad && k == 4) noise(next, .12, 1800, .3, .7, mus);
      const m = (sad ? SMEL : MEL)[s % 32]; if (m && (s < 32 || s % 3)) tone(hz(m), next, .22, 'triangle', .2, 0, mus);
      step++; next += sad ? .27 : .165;
    }
  }
  const play = fn => (...a) => { if (ac && on && ac.state == 'running') fn(ac.currentTime, ...a); };
  return {
    init, mood(v) { sad = v; }, get on() { return on; },
    set(v) { on = v; if (out) out.gain.value = v ? .5 : 0; },
    ring: play(t => { for (const d of [0, .32]) for (let i = 0; i < 4; i++) tone(hz(i % 2 ? 88 : 83), t + d + i * .06, .07, 'square', .13); }),
    coin: play((t, n = 0) => { tone(hz(84 + n), t, .09, 'square', .12); tone(hz(91 + n), t + .06, .18, 'square', .12); }),
    hit: play(t => { noise(t, .35, 500, 1.2, .6); tone(160, t, .3, 'sawtooth', .4, 45); noise(t + .08, .25, 3200, .4, 3); }),
    ninja: play(t => { noise(t, .28, 2400, .5, 2.5); tone(1180, t, .1, 'square', .07, 1560); tone(1180, t + .16, .12, 'square', .07, 1560); }),
    shove: play(t => { noise(t, .2, 700, .9, .8); tone(180, t, .18, 'sine', .5, 70); }),
    bump: play(t => { noise(t, .15, 260, 1, .8); tone(110, t, .14, 'sine', .5, 60); }),
    bark: play(t => { for (const d of [0, .17]) { tone(420, t + d, .1, 'sawtooth', .22, 190); noise(t + d, .09, 900, .35, 1); } }),
    meow: play(t => { tone(620, t, .16, 'sawtooth', .09, 980); tone(980, t + .15, .32, 'sawtooth', .09, 480); }),
    kick: play(t => tone(210, t, .1, 'sine', .4, 90)),
    caw: play(t => { tone(900, t, .1, 'square', .05, 620); tone(860, t + .14, .12, 'square', .05, 560); }),
    splat: play(t => { noise(t, .16, 650, .9, 1.4); tone(300, t, .12, 'sine', .3, 90); }),
    splash: play(t => { noise(t, .3, 900, .8, .5); noise(t + .05, .25, 2600, .3, .8); }),
    rain(v) { if (!ac) return; if (!rainG) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = .4; rainG = ac.createGain(); rainG.gain.value = 0; s.connect(f).connect(rainG).connect(out); s.start(); } rainG.gain.setTargetAtTime(v ? .13 : 0, ac.currentTime, .4); },
    horn: play(t => { tone(392, t, .3, 'square', .09); tone(494, t, .3, 'square', .09); }),
    bell: play(t => { tone(2100, t, .4, 'sine', .15); tone(2100, t + .11, .5, 'sine', .15); }),
    boost: play(t => noise(t, .4, 1400, .35, .8)),
    brake: play(t => tone(1500, t, .14, 'sawtooth', .04, 1150)),
    turn: play(t => tone(620, t, .07, 'triangle', .25, 820)),
    step: play(t => noise(t, .06, 420, .5, 1)),
    win: play((t, good) => (good ? [72, 76, 79, 84, 88] : [72, 71, 69]).forEach((n, i) => tone(hz(n), t + i * .11, .3, 'triangle', .35))),
    buy: play(t => { tone(700, t, .08, 'square', .1); tone(1050, t + .08, .2, 'square', .1); noise(t, .1, 3000, .3); })
  };
})();
