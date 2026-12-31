// BGMと効果音。音源ファイルは使わず、すべてその場で合成する
const Sound = (() => {
  let ac, bus, sfxBus, noise, track = null, step = 0, nextAt = 0, timer = 0, ducked = false;
  const on = { bgm: true, sfx: true };
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function init() {
    if (ac) return ac;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createDynamicsCompressor();
    out.connect(ac.destination);
    bus = ac.createGain(); sfxBus = ac.createGain();
    bus.gain.value = 0; bus.connect(out); sfxBus.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }
  function tone(to, m, t, len, vol, type = 'triangle', attack = 0.005) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + len);
    o.connect(g).connect(to); o.start(t); o.stop(t + attack + len + 0.02);
  }
  function hiss(to, t, len, vol, freq, type = 'highpass') {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }
  const bell = (to, m, t, len, vol) => { tone(to, m, t, len, vol, 'sine'); tone(to, m + 24, t, len * 0.35, vol * 0.25, 'sine'); };
  const thump = (to, t, vol, from = 46) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(hz(from), t); o.frequency.exponentialRampToValueAtTime(hz(from - 19), t + 0.13);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(to); o.start(t); o.stop(t + 0.26);
  };

  const cheer = (t, len) => { // 「わーっ」という歓声
    for (const [f, v] of [[700, 0.2], [1250, 0.14], [2500, 0.05]]) {
      const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 3.5;
      b.frequency.setValueAtTime(f * 0.8, t); b.frequency.linearRampToValueAtTime(f * 1.15, t + 0.35); b.frequency.linearRampToValueAtTime(f * 0.9, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(b).connect(g).connect(sfxBus); s.start(t); s.stop(t + len + 0.05);
    }
  };

  // 1文字 = 8分音符1つ。mel は音の高さ（0 = 休み）、chords は1小節ごとの和音
  const T = {
    home: { bpm: 118, vol: 0.5, chords: [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 65, 67, 71]],
      mel: [76, 0, 79, 76, 72, 0, 74, 0, 76, 0, 72, 0, 69, 0, 0, 0, 77, 0, 76, 74, 72, 0, 69, 0, 74, 0, 71, 0, 67, 0, 71, 0,
        76, 0, 79, 76, 84, 0, 79, 0, 81, 0, 79, 76, 72, 0, 0, 0, 77, 0, 79, 81, 79, 0, 74, 0, 72, 0, 0, 67, 72, 0, 0, 0],
      play(t, i, c, m, e) {
        if (i % 4 === 0) tone(bus, c[0], t, 0.32, 0.3);
        if (i % 4 === 2) c.slice(1).forEach((n, k) => tone(bus, n, t + k * 0.012, 0.16, 0.07));
        if (m) bell(bus, m, t, 0.5, 0.15);
        hiss(bus, t, 0.04, i % 2 ? 0.05 : 0.025, 7000);
        if (i % 8 === 0) thump(bus, t, 0.28);
      } },
    train: { bpm: 84, vol: 0.38, chords: [[53, 65, 69, 72], [48, 64, 67, 72], [50, 65, 69, 74], [46, 65, 70, 74]],
      mel: [81, 0, 0, 77, 0, 0, 79, 0, 76, 0, 0, 72, 0, 0, 0, 0, 77, 0, 0, 74, 0, 0, 72, 0, 70, 0, 0, 74, 0, 0, 0, 0,
        81, 0, 0, 84, 0, 0, 81, 0, 79, 0, 0, 76, 0, 0, 0, 0, 74, 0, 0, 77, 0, 0, 81, 0, 77, 0, 0, 0, 0, 0, 0, 0],
      play(t, i, c, m) {
        if (i % 8 === 0) tone(bus, c[0], t, 1.4, 0.2, 'sine', 0.03);
        tone(bus, c[1 + [0, 1, 2, 1][i % 4]], t, 0.5, 0.06, 'triangle', 0.01);
        if (m) bell(bus, m, t, 1.1, 0.1);
      } },
    compete: { bpm: 104, vol: 0.45, chords: [[45, 60, 64, 69], [41, 60, 65, 69], [48, 60, 64, 67], [40, 59, 64, 68]],
      mel: [69, 0, 0, 72, 76, 0, 74, 72, 69, 0, 0, 72, 77, 0, 0, 0, 76, 0, 0, 74, 72, 0, 71, 72, 71, 0, 68, 0, 64, 0, 0, 0,
        69, 0, 0, 72, 76, 0, 77, 79, 81, 0, 0, 77, 72, 0, 0, 0, 79, 0, 76, 0, 72, 0, 76, 0, 71, 0, 74, 0, 76, 0, 0, 0],
      play(t, i, c, m) {
        if (i % 2 === 0) tone(bus, c[0], t, 0.2, 0.28);
        if (i % 8 === 3 || i % 8 === 6) c.slice(1).forEach((n) => tone(bus, n, t, 0.12, 0.055, 'square'));
        if (m) { tone(bus, m, t, 0.3, 0.1); tone(bus, m - 12, t, 0.3, 0.07, 'sine'); }
        if (i % 8 === 0) thump(bus, t, 0.4);
        if (i % 8 === 4) hiss(bus, t, 0.12, 0.07, 1800);
      } },
    // ぼうけん：ザコ戦は軽快に、ボス戦は低く急ぐように
    battle: { bpm: 138, vol: 0.4, chords: [[45, 57, 60, 64], [43, 55, 59, 62], [41, 57, 60, 65], [40, 56, 59, 64]],
      mel: [69, 0, 72, 0, 76, 0, 72, 0, 74, 0, 71, 0, 67, 0, 0, 0, 69, 0, 72, 0, 77, 0, 76, 0, 76, 0, 71, 0, 68, 0, 0, 0],
      play(t, i, c, m) {
        tone(bus, c[0] + (i % 2 ? 12 : 0), t, 0.12, 0.2);
        if (i % 4 === 2) c.slice(1).forEach((n) => tone(bus, n + 12, t, 0.1, 0.045, 'square'));
        if (m) tone(bus, m, t, 0.24, 0.1);
        if (i % 4 === 0) thump(bus, t, 0.36);
        if (i % 4 === 2) hiss(bus, t, 0.08, 0.08, 2400);
      } },
    boss: { bpm: 150, vol: 0.42, chords: [[40, 52, 55, 59], [40, 52, 55, 60], [41, 53, 57, 60], [39, 51, 54, 59]],
      mel: [64, 0, 0, 67, 0, 0, 71, 0, 72, 0, 71, 0, 67, 0, 0, 0, 65, 0, 0, 69, 0, 0, 72, 0, 71, 0, 66, 0, 63, 0, 0, 0],
      play(t, i, c, m) {
        tone(bus, c[0] + (i % 4 === 3 ? 12 : 0), t, 0.11, 0.24);
        if (i % 8 === 0 || i % 8 === 3) c.slice(1).forEach((n) => tone(bus, n + 12, t, 0.16, 0.05, 'sawtooth'));
        if (m) { tone(bus, m, t, 0.26, 0.09, 'square'); tone(bus, m + 12, t, 0.2, 0.05); }
        if (i % 4 === 0) thump(bus, t, 0.45);
        if (i % 8 === 4) hiss(bus, t, 0.12, 0.1, 1600);
      } },
    // 書いている10秒間：チクタク
    write: { bpm: 120, vol: 0.5, chords: [[45, 69, 72, 76], [45, 69, 72, 77], [45, 69, 74, 77], [44, 68, 71, 76]], mel: [0],
      play(t, i, c) {
        if (i % 2 === 0) { hiss(bus, t, 0.03, 0.22, i % 4 ? 2200 : 3400, 'bandpass'); tone(bus, i % 4 ? 84 : 91, t, 0.04, 0.05, 'square'); }
        tone(bus, c[1 + [0, 1, 2, 1][i % 4]] - 12, t, 0.16, 0.1);
        if (i % 4 === 0) tone(bus, c[0] - 12, t, 0.3, 0.25);
      } },
  };
  function schedule() {
    if (!track || ac.state !== 'running') return;
    if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.06; // 画面が裏にあった後などは追いつかずに続ける
    while (nextAt < ac.currentTime + 0.25) {
      const k = T[track];
      k.play(nextAt, step, k.chords[Math.floor(step / 8) % k.chords.length], k.mel[step % k.mel.length]);
      nextAt += 30 / k.bpm; step++;
    }
  }
  function level() {
    if (!ac) return;
    const v = on.bgm && track ? T[track].vol * (ducked ? 0.14 : 1) : 0;
    bus.gain.cancelScheduledValues(ac.currentTime);
    bus.gain.setTargetAtTime(v, ac.currentTime, ducked ? 0.05 : 0.25);
    sfxBus.gain.cancelScheduledValues(ac.currentTime);
    sfxBus.gain.setTargetAtTime(ducked ? 0.3 : 1, ac.currentTime, ducked ? 0.04 : 0.15); // 読み上げ中は効果音も小さくして、声を聞きやすくする
  }
  const S = {
    count: (t) => bell(sfxBus, 81, t, 0.18, 0.3),
    up: (t) => { bell(sfxBus, 88, t, 0.7, 0.35); bell(sfxBus, 81, t + 0.16, 0.9, 0.35); },
    start: (t) => [67, 72, 76, 79].forEach((m, i) => tone(sfxBus, m, t + i * 0.08, 0.3, 0.22)),
    tap: (t) => tone(sfxBus, 79, t, 0.07, 0.14),
    snap: (t) => { hiss(sfxBus, t, 0.05, 0.4, 3000); hiss(sfxBus, t + 0.08, 0.07, 0.3, 1800); bell(sfxBus, 91, t + 0.12, 0.3, 0.16); },
    roll: (t) => { for (let i = 0; i < 26; i++) hiss(sfxBus, t + i * 0.04, 0.05, 0.05 + i * 0.008, 900, 'bandpass'); hiss(sfxBus, t + 1.05, 0.6, 0.25, 4500); },
    good: (t) => [76, 79, 84, 88].forEach((m, i) => bell(sfxBus, m, t + i * 0.09, 0.45, 0.28)),
    // 正解：ファンファーレ、きらきら、拍手と歓声
    yay: (t) => {
      [[72, 0], [76, 0.09], [79, 0.18], [84, 0.27]].forEach(([m, d]) => { tone(sfxBus, m, t + d, 0.22, 0.2, 'sawtooth'); bell(sfxBus, m + 12, t + d, 0.4, 0.2); });
      [60, 72, 76, 79, 84].forEach((m) => tone(sfxBus, m, t + 0.4, 0.9, 0.13));
      thump(sfxBus, t, 0.45); thump(sfxBus, t + 0.4, 0.6); hiss(sfxBus, t + 0.4, 0.9, 0.16, 5500);
      for (let i = 0; i < 12; i++) bell(sfxBus, 91 + [0, 5, 9, 12, 17, 21][i % 6], t + 0.55 + i * 0.07, 0.25, 0.07);
      for (let i = 0; i < 46; i++) { const k = i / 46; hiss(sfxBus, t + 0.3 + k * 1.7 + Math.random() * 0.04, 0.035, 0.2 * (1 - k * 0.8), 1100 + Math.random() * 900, 'bandpass'); }
      cheer(t + 0.3, 1.6);
    },
    bad: (t) => [58, 54].forEach((m, i) => tone(sfxBus, m, t + i * 0.2, 0.32, 0.24)),
    // ぼうけんの技：一刺し → 必殺技 → 女王バチの一撃 の順に派手になる
    sting: (t) => { hiss(sfxBus, t, 0.18, 0.2, 2600, 'bandpass'); thump(sfxBus, t + 0.3, 0.7, 52); hiss(sfxBus, t + 0.3, 0.12, 0.3, 1500); [79, 84, 88].forEach((m, i) => bell(sfxBus, m, t + 0.42 + i * 0.08, 0.4, 0.24)); },
    special: (t) => { for (let i = 0; i < 9; i++) tone(sfxBus, 60 + i * 3, t + i * 0.035, 0.1, 0.12, 'sawtooth'); [0.32, 0.44, 0.56].forEach((d) => { thump(sfxBus, t + d, 0.7, 54); hiss(sfxBus, t + d, 0.14, 0.32, 1700); }); [76, 79, 84, 88, 91].forEach((m, i) => bell(sfxBus, m, t + 0.68 + i * 0.07, 0.5, 0.24)); cheer(t + 0.6, 1.1); },
    queen: (t) => { for (let i = 0; i < 16; i++) tone(sfxBus, 52 + i * 2, t + i * 0.035, 0.14, 0.12, 'sawtooth'); thump(sfxBus, t + 0.6, 1, 60); hiss(sfxBus, t + 0.6, 1, 0.35, 900); [60, 67, 72, 76, 79, 84].forEach((m) => tone(sfxBus, m, t + 0.62, 1.2, 0.12)); for (let i = 0; i < 14; i++) bell(sfxBus, 91 + [0, 5, 9, 12, 17, 21][i % 6], t + 0.75 + i * 0.07, 0.3, 0.09); cheer(t + 0.7, 1.9); },
    ouch: (t) => { thump(sfxBus, t + 0.25, 0.5, 44); [64, 59, 55].forEach((m, i) => tone(sfxBus, m, t + 0.3 + i * 0.13, 0.2, 0.2)); },
    heal: (t) => [72, 76, 79, 84, 88, 91].forEach((m, i) => bell(sfxBus, m, t + i * 0.08, 0.6, 0.22)),
    hint: (t) => [84, 91].forEach((m, i) => bell(sfxBus, m, t + i * 0.07, 0.35, 0.18)),
    win: (t) => {
      [[67, 0], [67, 0.14], [67, 0.28], [72, 0.42], [76, 0.7], [72, 0.84], [79, 0.98]].forEach(([m, d]) => { tone(sfxBus, m, t + d, 0.28, 0.24, 'sawtooth'); tone(sfxBus, m - 12, t + d, 0.28, 0.2); });
      [60, 64, 67, 72, 79, 84].forEach((m) => tone(sfxBus, m, t + 1.26, 1.5, 0.13));
      hiss(sfxBus, t + 1.26, 1.4, 0.2, 5000); thump(sfxBus, t + 1.26, 0.5); cheer(t + 1.1, 2.6);
    },
    end: (t) => [72, 76, 79, 84].forEach((m, i) => bell(sfxBus, m, t + i * 0.14, 0.8, 0.24)),
  };
  return {
    on,
    unlock() { try { init().resume(); if (!timer) timer = setInterval(schedule, 60); level(); } catch {} },
    music(name) { if (name === track) return; track = name; step = 0; nextAt = 0; level(); },
    duck(v) { ducked = v; level(); },
    set(key, v) { on[key] = v; level(); },
    sfx(name) { if (on.sfx && ac?.state === 'running') S[name](ac.currentTime + 0.01); },
    get context() { return ac; },
    // 読み上げの音声を鳴らす。done は最後まで鳴るか止められたときに呼ばれる
    speak(buffer, done) {
      const s = ac.createBufferSource(); // 音量は app.js の louder で調整してある
      s.buffer = buffer; s.onended = done;
      s.connect(ac.destination); s.start();
      return () => { try { s.stop(); } catch {} };
    },
  };
})();
