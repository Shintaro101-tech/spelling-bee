{
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('bee.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bee.' + k, JSON.stringify(v)); } catch {} },
};
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ALL = [...new Map([...LISTS.G2, ...LISTS.G3].map((x) => [x.w, x])).values()];

/* ---------- 設定と にがて単語 ---------- */
const MAX = 5; // いっしょに遊べる人数
const cfg = { n: 1, names: [], list: 'G2', count: 10, sec: 15, trainSec: 0, pic: 'on', input: 'cam', camera: '', bgm: true, sfx: true, ...store.get('cfg', {}) };
const save = () => store.set('cfg', cfg);
if (cfg.base !== 2) { Object.assign(cfg, { base: 2, list: 'G2', count: 10, sec: 15, pic: 'on' }); save(); } // 初期設定を変えたので、前の設定が残っている端末でも一度だけそろえる
Sound.on.bgm = cfg.bgm; Sound.on.sfx = cfg.sfx;
const weak = store.get('weak', {}); // { 名前: [単語, ...] }
const seatName = (i) => L(`プレイヤー${i + 1}`, `Player ${i + 1}`);
const plain = (s) => seatNo(s.trim()) ? '' : s.trim(); // 自分で付けた名前だけ。初期の名前は、言語に合わせて出し直す
const nameOf = (i) => plain(cfg.names[i] || '') || seatName(i);
const weakKey = (name) => (seatNo(name) ? `プレイヤー${seatNo(name)}` : name); // 言語を変えても、にがての記録を引き継ぐ
function markWeak(name, w, bad) {
  name = weakKey(name);
  const s = new Set(Object.hasOwn(weak, name) ? weak[name] : []);
  bad ? s.add(w) : s.delete(w);
  weak[name] = [...s];
  store.set('weak', weak);
}
function poolOf(list) {
  if (list === 'weak') {
    const s = new Set();
    const names = !lobbyFor ? Array.from({ length: cfg.n }, (_, i) => nameOf(i)) : Room.seats.map((_, i) => Room.name(i));
    for (const n of names.map(weakKey)) if (Object.hasOwn(weak, n)) weak[n].forEach((w) => s.add(w));
    return ALL.filter((x) => s.has(x.w));
  }
  return list === 'both' ? ALL : LISTS[list];
}

/* ---------- 読み上げ ---------- */
const synth = window.speechSynthesis;
let voice = null, sayId = 0;
function pickVoice() {
  const vs = (synth?.getVoices() || []).filter((v) => /^en[-_]/i.test(v.lang));
  const like = (re) => vs.find((v) => re.test(v.name) && /US/i.test(v.lang));
  voice = like(/Premium|プレミアム/i) || like(/Enhanced|拡張/i) || like(/Natural/i) || like(/^(Ava|Zoe|Allison)/i) || like(/Samantha/i) || like(/Google|Natural|Aria|Jenny/i) || vs.find((v) => /US/i.test(v.lang)) || vs[0] || null;
}
pickVoice();
synth?.addEventListener?.('voiceschanged', pickVoice);
// Macアプリから開いたときは、アプリが作る自然な音声を使う。作れないときはブラウザの読み上げにもどる
const voiceFile = (text, rate) => {
  if (Object.hasOwn(VOICES, text)) return VOICES[rate < 0.6 ? text + '-slow' : text];
  const x = ALL.find((w) => w.ex === text);
  return x && VOICES[x.w + '-ex'];
};
// 声を gain 倍する。上限をこえる所だけ、前後30ミリ秒ほどでなめらかに下げて、音割れを防ぐ
const VOICE_TOP = 0.7; // 効果音と重なっても割れないように、すき間を残す
function louder(b, gain) {
  const n = b.length, size = Math.max(1, Math.round(b.sampleRate * 0.005)), k = Math.ceil(n / size), chs = [...Array(b.numberOfChannels)].map((_, c) => b.getChannelData(c));
  const need = Array(k).fill(1), at = (a, i) => a[Math.min(k - 1, Math.max(0, i))];
  for (const d of chs) for (let i = 0; i < n; i++) { const v = Math.abs(d[i]) * gain; if (v * need[Math.floor(i / size)] > VOICE_TOP) need[Math.floor(i / size)] = VOICE_TOP / v; }
  const near = need.map((_, i) => { let m = 1; for (let j = -4; j <= 4; j++) m = Math.min(m, at(need, i + j)); return m; });
  const env = near.map((_, i) => { let s = 0; for (let j = -3; j <= 3; j++) s += at(near, i + j); return s / 7; });
  for (const d of chs) for (let i = 0; i < n; i++) { const p = (i + 0.5) / size - 0.5, q = Math.floor(p), f = p - q; d[i] *= gain * (at(env, q) * (1 - f) + at(env, q + 1) * f); }
  return b;
}
const VOICE_GAIN = 1.5;
function trim(b) { // 音声ファイルの前後の無音を切り（あとの余韻は0.2秒残す）、音量をアプリの声にそろえる
  const d = b.getChannelData(0), loud = 0.003, r = b.sampleRate;
  let i = 0, j = d.length - 1;
  while (i < j && Math.abs(d[i]) < loud) i++;
  while (j > i && Math.abs(d[j]) < loud) j--;
  i = Math.max(0, i - Math.round(r * 0.03)); j = Math.min(d.length, j + Math.round(r * 0.2));
  if (j - i < r * 0.1) return louder(b, 1); // ほとんど無音なら、そのまま
  const out = Sound.context.createBuffer(b.numberOfChannels, j - i, r);
  const top = Float32Array.from(d.subarray(i, j), (x) => x * x).sort().slice(-Math.round(r * 0.25)), rms = Math.sqrt(top.reduce((a, x) => a + x, 0) / top.length);
  const gain = Math.min(0.2 / rms, 4) * VOICE_GAIN;
  for (let c = 0; c < b.numberOfChannels; c++) out.copyToChannel(b.getChannelData(c).subarray(i, j), c);
  return louder(out, gain);
}
const clips = new Map();
let stopClip = () => {};
function clip(text, rate) {
  const key = rate + text;
  if (!Sound.context) return Promise.resolve(null);
  const file = voiceFile(text, rate);
  if (file) { // audio フォルダに音声ファイルがあれば、それを優先する
    if (!clips.has(key)) clips.set(key, fetch('audio/' + encodeURIComponent(file), { cache: 'no-cache' }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => Sound.context.decodeAudioData(b)).then(trim).catch(() => { VOICES[Object.keys(VOICES).find((k) => VOICES[k] === file)] = ''; clips.delete(key); return clip(text, rate); }));
    return clips.get(key);
  }
  if (!reader) return Promise.resolve(null);
  if (!clips.has(key)) {
    if (clips.size > 150) clips.clear();
    const p = fetch('api/say', { method: 'POST', body: JSON.stringify({ text, rate }), signal: AbortSignal.timeout?.(6000) })
      .then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => b && Sound.context.decodeAudioData(b)).then((b) => b && louder(b, VOICE_GAIN))
      .catch(() => { clips.delete(key); return null; });
    clips.set(key, p);
  }
  return clips.get(key);
}
const hush = () => { sayId++; synth?.cancel(); stopClip(); Sound.duck(false); };
// [文, 速さ] を順番に読む。読み終わると進む。読み上げ中はBGMを小さくする
async function say(...parts) {
  const id = ++sayId;
  synth?.cancel(); stopClip();
  Sound.duck(true);
  parts.forEach(([text, rate]) => clip(text, rate));
  for (const [text, rate, gap = 0] of parts) {
    const c = await clip(text, rate);
    if (id !== sayId) return;
    if (c && Sound.context.state === 'running') await new Promise((done) => {
      stopClip = Sound.speak(c, done);
      setTimeout(() => { if (id === sayId) stopClip(); done(); }, c.duration * 1000 + 800); // 音が遅れている端末で、次の声と重ならないように止める
    });
    else if (synth) await new Promise((done) => {
      const u = say.keep = new SpeechSynthesisUtterance(text); // 参照を残さないと途中で止まるブラウザがある
      u.lang = 'en-US'; u.rate = rate; if (voice) u.voice = voice;
      u.onend = u.onerror = done;
      setTimeout(done, 2500 + text.length * 160 / rate); // 終わりの合図が来ないときの保険
      synth.speak(u);
    });
    if (id !== sayId) return;
    if (gap) await wait(gap);
    if (id !== sayId) return;
  }
  Sound.duck(false);
}
const spellOut = (w) => [w.toUpperCase().split('').join(', '), 0.8];
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16 8q3 4 0 8M19 5q6 7 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const soundButtons = () => `<div class="snd">${[['bgm', L('BGM', 'BGM')], ['sfx', L('効果音', 'Sounds')]].map(([k, t]) => `<button type="button" data-snd="${k}" aria-pressed="${cfg[k]}">${t} ${cfg[k] ? L('オン', 'on') : L('オフ', 'off')}</button>`).join('')}</div>`;

/* ---------- 文字の読み取り（Macアプリから開いたときだけ使える） ---------- */
let reader = false;
const ping = () => fetch('api/health').then((r) => r.json()).then((j) => j.app === 'spelling-bee').catch(() => false);
const inputMode = () => ((!reader && cfg.input === 'cam') || (!CAN_LINK && cfg.input === 'remote') ? 'finger' : cfg.input); // 'cam' | 'finger' | 'type' | 'remote'
const usesCam = () => inputMode() === 'cam';
const letters = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[|!1]/g, 'l').replace(/0/g, 'o').toLowerCase().replace(/[^a-z]/g, '');
async function readImage(canvas) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
  const res = await fetch('api/ocr', { method: 'POST', body: blob });
  if (!res.ok) throw new Error('ocr');
  const data = await res.json(), reads = data.reads.map(joinText), votes = (s) => reads.filter((r) => r.text === s).length;
  // 3通りに読んだうち、いちばん多い読みを採用する（同数なら、文字の抜けが少ない長いほう）
  const best = reads.filter((r) => r.text).sort((a, b) => votes(b.text) - votes(a.text) || b.text.length - a.text.length)[0];
  return { text: best?.text || '', sure: !!best && votes(best.text) > 1, all: reads.map((r) => r.text), cands: reads.flatMap((r) => r.cands), glyphs: glyphsIn(data.shapes, best?.box) };
}
// 画面に書いた字を読む。Macアプリの読み取りがあればそれも使い、なければブラウザの中だけで読む（ink.js）
async function readInk(canvas) {
  const [r, k] = await Promise.all([reader ? readImage(canvas).catch(() => null) : null, Ink.read(canvas, G.w.w).catch(() => null)]);
  if (!k) return r;
  if (!reader) return { text: k.text, ok: k.ok };
  const m = judge(r, G.w.w); // 2つの読みが食いちがったら、人に聞く
  return { ...r, text: r?.text || k.text, ok: m === null ? k.ok : k.ok === null || k.ok === m ? m : null };
}
function joinText(found) {
  let items = found.filter((o) => letters(o.cands[0]));
  if (!items.length) return { text: '', cands: [] };
  // いちばん大きい字と同じくらいの大きさのものだけを、上の行から左→右につなぐ
  const big = Math.max(...items.map((o) => o.h));
  items = items.filter((o) => o.h > big * 0.5).sort((a, b) => (Math.abs(a.y - b.y) > big * 0.6 ? a.y - b.y : a.x - b.x));
  return { text: items.map((o) => letters(o.cands[0])).join(''), cands: items.length === 1 ? items[0].cands.map(letters) : [],
    box: { x: Math.min(...items.map((o) => o.x)), y: Math.min(...items.map((o) => o.y)), r: Math.max(...items.map((o) => o.x + o.w)), b: Math.max(...items.map((o) => o.y + o.h)) } };
}
function glyphsIn(shapes, box) { // 読めた文字のあたりにある線のかたまりを、左から1文字ずつにまとめる（i の点は下の線といっしょにする）
  if (!box) return [];
  const out = [];
  for (const s of shapes.filter((s) => { const x = s.x + s.w / 2, y = s.y + s.h / 2; return x > box.x - 0.03 && x < box.r + 0.03 && y > box.y - 0.02 && y < box.b + 0.02; }).sort((a, b) => b.h - a.h)) {
    if (!out.some((o) => Math.min(o.x + o.w, s.x + s.w) - Math.max(o.x, s.x) > Math.min(o.w, s.w) * 0.5)) out.push(s);
  }
  return out.sort((a, b) => a.x - b.x);
}
// 「r」が「t」と読まれたとき：横線が縦線の左にほとんど出ていなくて背も低ければ r。はっきりしなければ false
function looksR(r, word, text) {
  if (r.glyphs.length !== word.length) return false;
  const low = r.glyphs.filter((_, i) => /[aceimnosuvwxz]/.test(word[i])).map((g) => g.h).sort((a, b) => a - b), xh = low[low.length >> 1];
  return [...word].every((ch, i) => { const g = r.glyphs[i]; return text[i] === ch || (g.left >= 0 && g.left < 0.07 && g.right > 0.1 && xh && g.h < xh * 1.75); });
}
// 形が似ていて機械が読みまちがえやすい組は、×と決めつけずに人に聞く
const fold = (s) => s.replace(/cl/g, 'd').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/[il]/g, 'l');
function judge(r, word) {
  if (r && 'ok' in r) return r.ok;
  if (!r || !r.text) return null;
  if (r.all.includes(word)) { // l は抜けて読まれやすい。ほかの2通りで l が多く読めているなら、余分に書いた可能性がある
    const more = r.all.filter((s) => s.length > word.length && s.replace(/[il]/g, '') === word.replace(/[il]/g, ''));
    return more.length > 1 ? null : true;
  }
  const rt = r.all.find((s) => s.length === word.length && [...s].every((c, i) => c === word[i] || (c === 't' && word[i] === 'r')));
  if (rt) return looksR(r, word, rt) || null;
  // 書いた字のかたまりは文字数どおりあるのに、読めた文字が足りない＝読み落とし
  let k = 0; for (const c of word) if (c === r.text[k]) k++;
  if (r.text.length < word.length && k === r.text.length && r.glyphs.length === word.length) return null;
  return !r.sure || r.cands.includes(word) || fold(r.text) === fold(word) ? null : false; // 読みが割れたときも人に聞く
}

/* ---------- カメラ ---------- */
const vid = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true });
vid.setAttribute('playsinline', '');
let stream = null, cameras = [];
function closeCam() { stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); stream = null; vid.srcObject = null; }
async function listCams() { cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); }
const isPhone = (d) => /iphone/i.test(d.label) && !/desk|デスク/i.test(d.label);
async function useCam(id) {
  closeCam();
  stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: id ? { exact: id } : undefined, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  stream.getVideoTracks()[0].onended = () => { const m = $('#cam-lost'); closeCam(); if (m) m.hidden = false; };
  vid.srcObject = stream;
  await vid.play().catch(() => {});
}
async function openCam() { // iPhone を優先。なければ勝手に別のカメラは使わず、選んでもらう
  if (!navigator.mediaDevices) throw new Error('none');
  await useCam(''); // 1回許可をもらうまで、カメラの名前は見えない
  await listCams();
  const want = cameras.find(isPhone) || cameras.find((d) => cfg.camera && d.deviceId === cfg.camera);
  if (!want) return closeCam();
  if (stream.getVideoTracks()[0].getSettings().deviceId !== want.deviceId) await useCam(want.deviceId);
}
const frameOf = (i, n) => { // 4人からは2段（4人は2+2、5人は3+2）。1段だと、わくが細くて字が読めない
  const cols = n > 3 ? Math.ceil(n / 2) : n, low = i >= cols, k = low ? n - cols : cols, w = Math.min(0.94 / cols, 0.7), gap = (1 - w * cols) / (cols + 1);
  return { x: (1 - w * k - gap * (k - 1)) / 2 + (low ? i - cols : i) * (w + gap), y: low ? 0.52 : n > 3 ? 0.04 : 0.06, w, h: n > 3 ? 0.44 : 0.88 };
};
function grab(i, n) {
  const f = frameOf(i, n), W = vid.videoWidth, H = vid.videoHeight, c = document.createElement('canvas');
  const k = Math.min(1, 1100 / (f.w * W));
  c.width = f.w * W * k; c.height = f.h * H * k;
  c.getContext('2d').drawImage(vid, f.x * W, f.y * H, f.w * W, f.h * H, 0, 0, c.width, c.height);
  return c;
}
function mountCam(box, players) {
  box.innerHTML = players.map((p, i) => { const f = frameOf(i, players.length); return `<div class="frame p${i}" data-f="${i}" style="left:${f.x * 100}%;top:${f.y * 100}%;width:${f.w * 100}%;height:${f.h * 100}%"><b>${esc(p.name)}</b><span></span></div>`; }).join('');
  box.prepend(vid);
  const fit = () => { if (vid.videoWidth) box.style.setProperty('--ar', vid.videoWidth / vid.videoHeight); };
  vid.onloadedmetadata = vid.onresize = fit; fit();
  vid.play().catch(() => {});
}

const BEE = `<ellipse cx="-34" cy="-74" rx="34" ry="58" fill="#e8f6ff" transform="rotate(-24 -34 -74)"/><ellipse cx="26" cy="-78" rx="34" ry="60" fill="#fff" transform="rotate(16 26 -78)"/>
    <path d="M108 6l34 8-34 12z" fill="#2b1a10"/><ellipse rx="112" ry="68" fill="#ffb400"/>
    <path d="M-26-66q-18 66 0 132h30q-18-66 0-132zM34-65q-14 65 0 130 16-4 28-10-12-55 0-110-14-7-28-10z" fill="#2b1a10"/>
    <path d="M-104 26q100 60 204 2-30 40-100 40T-104 26" fill="#c97a00" opacity=".45"/>
    <circle cx="-108" cy="-8" r="54" fill="#ffcf3f"/><path d="M-130-56q-14-40-42-36M-98-60q4-40-20-52" stroke="#2b1a10" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="-174" cy="-92" r="9" fill="#2b1a10"/><circle cx="-120" cy="-114" r="9" fill="#2b1a10"/>
    <circle cx="-128" cy="-14" r="9" fill="#2b1a10"/><circle cx="-92" cy="-14" r="9" fill="#2b1a10"/><path d="M-126 12q16 18 32 0" stroke="#2b1a10" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="-144" cy="8" r="9" fill="#f58a6b"/><circle cx="-76" cy="8" r="9" fill="#f58a6b"/>`;

/* ---------- お祝い ---------- */
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const Party = (() => {
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.className = 'party'; cv.setAttribute('aria-hidden', 'true');
  const fun = document.createElement('div');
  fun.className = 'fun'; fun.setAttribute('aria-hidden', 'true');
  document.body.append(cv, fun);
  const colors = ['#ffc526', '#ff5c8a', '#3d9be0', '#2fb36a', '#ff8a2b', '#a66bff', '#ffffff'];
  const rnd = (a, b) => a + Math.random() * (b - a);
  let bits = [], raf = 0, prev = 0, timers = [];
  function add(x, y, angle, speed, spread) {
    if (bits.length > 700) return;
    const a = angle + rnd(-spread, spread), v = speed * rnd(0.25, 1.15);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rnd(7, 15), c: colors[Math.floor(Math.random() * colors.length)], k: Math.floor(Math.random() * 3), r: rnd(0, 6), vr: rnd(-9, 9), w: rnd(0, 6), life: rnd(2.2, 3.8) });
  }
  const shape = [
    (s) => g.fillRect(-s / 2, -s / 3, s, s * 0.66),
    (s) => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5, l = i % 2 ? s * 0.4 : s * 0.9; g.lineTo(Math.sin(q) * l, -Math.cos(q) * l); } g.fill(); },
    (s) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.sin(i * Math.PI / 3) * s * 0.7, Math.cos(i * Math.PI / 3) * s * 0.7); g.fill(); },
  ];
  function frame(now) {
    const dt = Math.min(0.04, (now - prev) / 1000 || 0.016); prev = now;
    g.clearRect(0, 0, cv.width, cv.height);
    bits = bits.filter((b) => (b.life -= dt) > 0 && b.y < innerHeight + 40);
    for (const b of bits) {
      b.vx *= 1 - 1.3 * dt; b.vy = b.vy * (1 - 1.3 * dt) + 900 * dt;
      b.w += 6 * dt; b.r += b.vr * dt; b.x += (b.vx + Math.sin(b.w) * 45) * dt; b.y += b.vy * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); if (!b.k) g.scale(1, Math.cos(b.w * 1.6));
      g.globalAlpha = Math.min(1, b.life * 2); g.fillStyle = b.c; shape[b.k](b.s); g.restore();
    }
    raf = bits.length ? requestAnimationFrame(frame) : 0;
  }
  function burst(x, y, n, angle = -Math.PI / 2, speed = 1000, spread = 1.7) {
    if (calm.matches) return;
    if (!raf) { cv.width = innerWidth; cv.height = innerHeight; prev = performance.now(); raf = requestAnimationFrame(frame); }
    for (let i = 0; i < n; i++) add(x, y, angle, speed, spread);
  }
  const later = (ms, f) => timers.push(setTimeout(f, ms));
  function cannons(n) { // 左右の下から打ち上げる
    const v = Math.max(1100, innerHeight * 2.3);
    burst(0, innerHeight, n, -1.05, v, 0.5); burst(innerWidth, innerHeight, n, -Math.PI + 1.05, v, 0.5);
  }
  function show(text, bees) {
    fun.innerHTML = (text ? `<p class="yay">${text}</p>` : '') + (calm.matches ? '' : Array.from({ length: bees }, (_, i) => `<svg class="fly" viewBox="-190 -150 350 230" style="--d:${i * 0.22}s;--y:${12 + (i * 29) % 62}vh">${BEE}</svg>`).join(''));
    const y = $('.yay', fun); // 長い言語でも、画面からはみ出さない大きさにする
    if (y && y.scrollWidth > innerWidth * 0.86) y.style.fontSize = `${parseFloat(getComputedStyle(y).fontSize) * innerWidth * 0.86 / y.scrollWidth}px`;
    later(3600, () => { fun.innerHTML = ''; });
  }
  return {
    clear() { timers.forEach(clearTimeout); timers = []; bits = []; fun.innerHTML = ''; },
    correct(pis, all, text, bees) { // text・bees: バトルでは技の名前と、とぶハチの数
      // 正解した人のカードから吹き出す。全員正解なら画面いっぱいに
      for (const pi of pis) {
        const el = $(`.panel.p${pi}`);
        if (!el) continue;
        el.classList.add('hooray');
        const b = el.getBoundingClientRect();
        burst(b.left + b.width / 2, Math.min(b.top + b.height * 0.4, innerHeight * 0.8), 90);
      }
      show(text ?? (all ? L(['せいかい！', 'すごい！', 'やったね！'], ['Correct!', 'Amazing!', 'You did it!'])[Math.floor(Math.random() * 3)] : ''), bees ?? (all ? 3 : 1));
      if (all) { cannons(70); later(450, () => cannons(50)); later(950, () => cannons(35)); }
    },
    finale() {
      show('', 5);
      for (let i = 0; i < 7; i++) later(i * 480, () => { cannons(40); burst(rnd(0.2, 0.8) * innerWidth, innerHeight * 0.35, 40); });
    },
  };
})();

/* ---------- ホーム ---------- */
function home() {
  leave(); Sound.music('home');
  document.body.className = '';
  const hex = (x, y, r, f, t = '') => `<path d="M${x} ${y - r}l${r * .866} ${r / 2}v${r}l${-r * .866} ${r / 2}l${-r * .866} ${-r / 2}v${-r}z" fill="${f}"/>${t ? `<text x="${x}" y="${y + r * .28}" font-size="${r * .95}" text-anchor="middle" fill="#2b1a10">${t}</text>` : ''}`;
  let cells = '';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 15; c++) if ((r * 7 + c * 5) % 4) cells += hex(c * 92 + (r % 2) * 46 - 40, r * 79 - 10, 49, ['#ffce45', '#f9b612', '#ffd663'][(r + c * 2) % 3]);
  const word = (s, x, y) => [...s].map((ch, i) => hex(x + i * 96, y, 52, '#fffaf0', ch)).join('');
  app.innerHTML = `<div class="home"><div class="poster"><h1 style="position:absolute;opacity:0">Spelling Bee</h1><div class="tools">${langButtons()}<button type="button" class="upd" data-update><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L3 10M3 4.5v5.5h5.5M4 13a8 8 0 0 0 14.5 3.5L21 14M21 19.5V14h-5.5"/></svg><span role="status">${L('更新', 'Update')}</span></button></div>${soundButtons()}
  <svg viewBox="0 0 1200 470" preserveAspectRatio="xMidYMid slice" aria-hidden="true" >${cells}</svg>
  <svg viewBox="180 30 840 420" preserveAspectRatio="xMidYMid meet" aria-hidden="true" font-family='Futura,"Century Gothic",sans-serif' font-weight="700"><g>${word('spelling', 264, 178)}${word('bee', 312, 262)}
  <g class="bee"><g transform="translate(790 330) rotate(-8)">
    ${BEE}
  </g></g></g></svg></div>
  <div class="modes"><button class="m1" data-mode="compete"><strong>${L('大会モード', "Contest")}</strong><span>${L('2回聞いて、時間内に正しくつづる。', "Hear it twice, then spell it before time runs out.")}</span></button>
  <button class="m2" data-mode="train"><strong>${L('トレーニング', "Training")}</strong><span>${L('絵と音とヒントを使って、書けるまで練習する。', "Practice with pictures, sounds and hints until you can spell it.")}</span></button><button class="m0" data-mode="quest"><strong>${L('ハチの巣ぼうけん', "Hive Quest")}</strong><span>${L('虫たちとたたかって、127の言葉をぜんぶおぼえる。', "Battle the bugs and learn all 127 words.")}</span></button>${CAN_LINK ? `<button class="m3" data-join>📱 ${L('リモコンとして参加（番号を入れる）', "Join as a remote (enter a code)")}</button>` : ''}</div></div>`;
  Room.push();
}


/* ---------- 準備 ---------- */
function leave() { lobbyFor = null; document.body.style.removeProperty('--bg'); $('#net').hidden = true; Party.clear(); if (G) G.tok++; G = null; checking = 0; clearInterval(tick); hush(); closeCam(); }
function setup(mode) {
  document.body.className = mode;
  const w = poolOf('weak').length;
  if (cfg.list === 'weak' && !w) cfg.list = 'G2';
  const one = cfg.n === 1, way = (k, icon, t, sub) => `<button type="button" class="way" data-way="${k}"><i aria-hidden="true">${icon}</i><span><strong>${t}</strong>${sub}</span></button>`;
  const cam = reader ? way('cam', '📷', L('ホワイトボードをカメラで読み取る', "Whiteboard and camera"), L('書いたボードをiPhoneのカメラに見せます', "Show your board to the iPhone camera")) : ''; // 文字の読み取りはMacのアプリが行うので、ウェブで開いたときは出さない
  const link = way('remote', '📱', L('QRコードで別のデバイスをつなぐ', "Connect other devices with a QR code"), L('それぞれの端末で、タイピングか手書きで答えます', "Everyone types or writes on their own device"));
  const less = (label, items) => `<p class="less">${label && `<span>${label}</span>`}${items.map(([k, t]) => `<button type="button" data-way="${k}">${t}</button>`).join('')}</p>`;
  app.innerHTML = `<section class="setup" data-mode="${mode}"><h1>${mode === 'compete' ? L('大会モード', "Contest") : mode === 'quest' ? L('ハチの巣ぼうけん', "Hive Quest") : L('トレーニング', "Training")}</h1>
  <fieldset><legend>${L('何人でやる？', "How many players?")}</legend><div class="people">${[...Array(MAX)].map((_, i) => i + 1).map((n) => `<button type="button" data-n="${n}" aria-pressed="${cfg.n === n}">${L(`${n}人`, n > 1 ? `${n} players` : '1 player')}</button>`).join('')}</div></fieldset>
  <fieldset><legend>${L('どうやって答える？', "How will you answer?")}</legend><div class="ways">${one ? cam + way('finger', '✏️', L('画面に書く', "Write on this screen"), L('この画面に、指やペンで書きます', "Write with a finger or a pen")) + way('type', '⌨️', L('タイピング', "Typing"), L('この画面で、キーボードで打ちます', "Type with the keyboard")) : cam + (CAN_LINK ? link : way('finger', '✏️', L('画面に書く', "Write on this screen"), L('この画面に、いっしょに書きます', "Write side by side on this screen")) + way('type', '⌨️', L('タイピング', "Typing"), L('1人ずつ順番に打ちます', "Take turns typing")))}</div>
  ${!CAN_LINK ? '' : one ? less('', [['remote', L('スマホやタブレットに書く（QRコード）', "Write on a phone or tablet (QR code)")]]) : less(L('端末が足りないとき：', "Not enough devices?"), [['finger', L('この画面にいっしょに書く', "Write together on this screen")], ['type', L('1人ずつ順番にタイピング', "Take turns typing")]])}</fieldset>
  <fieldset><legend>${one ? L('なまえ', "Name") : L('なまえ（QRコードのときは、それぞれの端末で入れます）', "Names (with a QR code, enter them on each device)")}</legend><div class="names">${[...Array(cfg.n).keys()].map((i) => `<input class="p${i}" id="name${i}" maxlength="10" aria-label="${L(`${i + 1}人目の名前`, `Name of player ${i + 1}`)}" value="${esc(nameOf(i))}">`).join('')}</div></fieldset>
  ${mode === 'quest' ? '' : confHTML(mode)}
  <div class="row"><button type="button" data-home>${L('もどる', "Back")}</button></div></section>`;
}
const listName = () => ({ G2: 'G2', G3: 'G3', both: L('G2とG3', 'G2 and G3'), weak: L('にがて', 'My tricky words') })[cfg.list];
const secs = (n) => L(`${n}秒`, `${n} sec`);
const confText = (mode) => [listName(), cfg.count === 999 ? L('ぜんぶ', 'all words') : L(`${cfg.count}問`, `${cfg.count} words`), ...(mode === 'compete' ? [secs(cfg.sec), cfg.pic === 'on' ? L('絵あり', 'with pictures') : L('絵なし', 'no pictures')] : [cfg.trainSec ? secs(cfg.trainSec) : L('時間は無制限', 'no time limit')])].map(iso).join(L('・', ' · '));
const weakText = (w) => L(`にがて（${w}語）`, `My tricky words (${w})`);
function confHTML(mode) { // 前回の設定を1行で見せて、変えたいときだけ開く
  const radio = (key, items) => `<div class="opts">${items.map(([v, t, off]) => `<label><input type="radio" name="${key}" value="${v}" ${String(cfg[key]) === String(v) ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const w = poolOf('weak').length;
  return `<details class="conf" data-mode="${mode}"><summary><b>${confText(mode)}</b><span>${L('変更', "Change")}</span></summary><div>
  <fieldset><legend>${L('単語', "Words")}</legend>${radio('list', [['G2', L('G2（64語）', 'G2 (64 words)')], ['G3', L('G3（64語）', 'G3 (64 words)')], ['both', L('G2とG3', 'G2 and G3')], ['weak', weakText(w), !w]])}</fieldset>
  <fieldset><legend>${L('問題数', "Number of words")}</legend>${radio('count', [[5, 5], [10, 10], [20, 20]].map(([n]) => [n, L(`${n}問`, `${n} words`)]).concat([[999, L('ぜんぶ', 'All')]]))}</fieldset>
  ${mode === 'compete' ? `<fieldset><legend>${L('回答時間（1問）', "Time for each word")}</legend>${radio('sec', [10, 15, 20, 30].map((n) => [n, secs(n)]))}</fieldset><fieldset><legend>${L('単語の絵', "Pictures")}</legend>${radio('pic', [['off', L('出さない', "Hide")], ['on', L('出す', "Show")]])}</fieldset>` : `<fieldset><legend>${L('回答時間（1問）', "Time for each word")}</legend>${radio('trainSec', [...[5, 10, 15, 20, 30, 45, 60].map((n) => [n, secs(n)]), [0, L('無制限', "No limit")]])}</fieldset>`}</div></details>`;
}
app.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id.startsWith('name')) { cfg.names[+t.id[4]] = t.value; save(); }
});
app.addEventListener('change', async (e) => {
  const t = e.target, f = t.closest('.setup');
  if (t.id === 'camera') { cfg.camera = t.value; save(); try { await useCam(t.value); } catch { closeCam(); } return drawCheck(); }
  const conf = t.closest('.conf');
  if (conf && t.type === 'radio') {
    cfg[t.name] = /^(count|sec|trainSec)$/.test(t.name) ? +t.value : t.value;
    save();
    $('summary b', conf).textContent = confText(conf.dataset.mode);
  } else if (f) { // 名前が変わると にがて単語 の数も変わる
    const label = $('input[value="weak"]'), w = poolOf('weak').length;
    label.disabled = !w; label.nextElementSibling.textContent = weakText(w);
  }
});
function begin(mode, words) {
  if (mode === 'quest') { // words は、地図でえらんだバトル。まだなら、先に地図を開く
    if (inputMode() === 'remote') return Room.seats.some((s) => s.on) && words ? start(mode, words) : lobby(mode, words);
    if (!words) return Quest.map();
    if (usesCam() && camReady) {
      const at = app.firstElementChild, here = (f) => () => { if (app.firstElementChild === at) f(); else if (!G && !checking) closeCam(); }; // 待つ間に画面が変わっていたら、始めない
      return openCam().then(here(() => (stream ? start(mode, words) : cameraCheck(mode, words))), here(() => cameraCheck(mode, words)));
    }
  }
  inputMode() === 'remote' ? lobby(mode, words) : usesCam() ? cameraCheck(mode, words) : start(mode, words);
}
let camReady = false; // 一度カメラの準備ができたら、ぼうけんのバトルごとには聞かない

/* ---------- それぞれの端末で答える（QRコードで参加） ---------- */
// 進行と判定はすべてこの画面（親機）が持ち、端末には「いまの場面」だけを送る。答えの単語は、答え合わせまで送らない
const Room = {
  code: '', link: null, on: false, seats: [], ask: Date.now(), // seats: [{ id, no, name, kind, on }]。ask は問題の通し番号（読み込み直しても、前と同じ番号にならない）
  open() {
    if (this.link) return;
    const old = session.get('room') || { code: String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000), key: randomKey() };
    session.set('room', old); this.code = old.code; // 読み込み直しても、同じ番号でつなぎ直せる
    this.link = openLink(`/room/${old.code}?role=host&key=${old.key}`, {
      msg: (m) => this.got(m.from, m.m || {}),
      state: (on) => { this.on = on; paintNet(); },
      end: (c) => { this.link = null; this.on = false; session.set('room', null); if (c === 4409) { this.open(); if (lobbyFor) drawLobby(); } else paintNet(); },
    });
  },
  got(id, m) {
    let s = this.seats.find((x) => x.id === id);
    if (m.t === 'hello') {
      if (!s) {
        const gone = this.seats.findIndex((x) => !x.on); // いなくなった人の席は、ゆずる（あそんでいる途中はそのまま）
        if (!G?.remote && this.seats.length >= cfg.n && gone >= 0) this.seats.splice(gone, 1);
        if (G?.remote && G.phase !== 'end' || this.seats.length >= cfg.n) return this.link?.send({ to: id, m: { t: 'full' } });
        this.seats.push(s = { id, no: this.number(id) }); Sound.sfx('tap');
      }
      s.name = String(m.name || '').trim().slice(0, 10); s.kind = m.kind === 'type' ? 'type' : 'ink'; s.on = true; s.seen = '';
      changed();
    } else if (!s) return;
    else if (m.t === 'off') { s.on = false; changed(); }
    else if (m.t === 'ans') answered(s, m);
  },
  name(i) { return this.seats[i].name || seatName(this.seats[i].no); },
  number(id) { // 名前のない端末の番号。だれかが抜けても、読み込み直しても、変わらない
    const nos = session.get('nos') || {}, used = this.seats.map((s) => s.no);
    let no = nos[id] ?? 0;
    if (used.includes(no)) for (no = 0; used.includes(no);) no++;
    session.set('nos', { ...nos, [id]: no });
    return no;
  },
  drop(id) { this.link?.send({ to: id, m: { t: 'bye' } }); this.seats = this.seats.filter((s) => s.id !== id); changed(); },
  push() { for (const s of this.seats) if (s.on) this.link?.send({ to: s.id, m: { t: 'view', v: viewFor(s) } }); },
};
function viewFor(s) {
  const pi = G?.remote ? G.players.findIndex((p) => p.id === s.id) : -1;
  if (pi < 0) return { phase: 'lobby', name: s.name, pi: Math.max(0, Room.seats.indexOf(s)), mode: G?.mode || lobbyFor?.mode };
  const pl = G.players[pi], p = G.panels.find((x) => x.pi === pi), v = { phase: G.phase, mode: G.mode, name: pl.name, pi, no: G.i + 1, total: G.queue.length, ...(G.quest ? Quest.view(pi) : {}) };
  if (G.phase === 'end') return { ...v, no: 0, score: pl.ok, asked: pl.asked, win: G.win };
  if (!p) return { ...v, phase: 'rest' };
  if (G.phase === 'listen') return { ...v, nth: G.nth };
  if (G.phase === 'judge') return { ...v, q: G.q, ok: p.ok, ...(G.reveal ? { word: G.w.w, ja: G.w.ja, en: DEFS[G.w.w] } : {}) };
  return { ...v, q: G.q, done: p.done || !!p.sent, left: G.reading || !G.limit ? null : G.left, ...(training() ? { ja: G.w.ja, en: DEFS[G.w.w] } : {}) };
}
function changed() { // だれかが参加した・切れた・答えかたを変えた
  if (lobbyFor) drawSeats();
  else if (G?.remote && (G.phase === 'write' || G.phase === 'listen')) paintRemote();
  Room.push();
}
function clean(m) { // 端末から届いた答えを、決まった形だけにする
  if (m.kind === 'type') return { typed: String(m.typed || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 16) };
  const lines = (Array.isArray(m.lines) ? m.lines : []).slice(0, 200).map((l) => (Array.isArray(l) ? l : []).slice(0, 1200).map(Number)).filter((l) => l.length > 1 && l.length % 2 === 0 && l.every(Number.isFinite));
  return { lines };
}
function answered(s, m) {
  if (!G?.remote || G.phase !== 'write' || m.q !== G.q) return;
  const p = G.panels.find((x) => G.players[x.pi].id === s.id);
  if (!p || p.done || p.sent) return;
  p.draft = clean(m);
  if (m.final) settle(p); else paintRemote();
}
async function settle(p) { // その人の答えを決定する
  if (p.done || p.sent) return;
  p.sent = true;
  const { typed = '', lines = [] } = p.draft || {};
  paintRemote(); Room.push();
  if (!lines.length) {
    const kind = typed || Room.seats.find((s) => s.id === G.players[p.pi].id)?.kind === 'type';
    Object.assign(p, { done: true, text: typed, ok: typed === G.w.w, byKey: !!kind });
    Sound.sfx('tap');
    if (G.panels.every((x) => x.done)) toJudge();
    return;
  }
  const c = Object.assign(document.createElement('canvas'), { width: INK.w, height: INK.h }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); drawInk(c, lines);
  p.ink = true;
  const r = await readInk(c);
  if (G?.panels.includes(p)) lock(p, c, r);
}
function timeUp(t) { // 端末に「時間です」と伝え、最後の答えが届くのを少しだけ待つ
  for (const s of Room.seats) Room.link?.send({ to: s.id, m: { t: 'up' } });
  setTimeout(() => { if (alive(t)) G.panels.forEach(settle); }, 1500);
}
const remoteState = (p) => {
  const s = Room.seats.find((x) => x.id === G.players[p.pi].id);
  if (p.done || p.sent) return ['✅', L('できた！', "Done!")];
  if (!s?.on) return ['📡', L('つながっていません', "Not connected")];
  if (G.phase === 'listen') return ['👂', L('よく聞いてね', "Listen carefully")];
  const busy = p.draft && (p.draft.typed || p.draft.lines?.length);
  return s.kind === 'type' ? ['⌨️', busy ? L('打っています…', "Typing…") : L('かんがえ中', "Thinking…")] : ['✏️', busy ? L('書いています…', "Writing…") : L('かんがえ中', "Thinking…")];
};
function paintRemote() {
  for (const p of G.panels) { const el = $(`.panel.p${p.pi} .far`); if (!el) continue; const [e, t] = remoteState(p); el.innerHTML = `<i aria-hidden="true">${e}</i>${t}`; el.closest('.panel').classList.toggle('done', p.done || !!p.sent); }
}
function paintNet() { const el = $('#net'); el.hidden = Room.on || !(lobbyFor || G?.remote); el.textContent = Room.link ? L('中継サーバーにつないでいます…', "Connecting…") : L('このページは、別の画面で開かれています。読み込み直してください。', "This game is open in another window. Please reload this page."); if (lobbyFor) drawSeats(); }

let lobbyFor = null;
function lobby(mode, words) {
  leave();
  document.body.className = mode;
  lobbyFor = { mode, words };
  Room.seats = Room.seats.filter((s) => s.on);
  while (Room.seats.length > cfg.n) Room.drop(Room.seats.at(-1).id);
  Room.open();
  drawLobby(); Room.push(); Sound.music('home');
}
function drawLobby() {
  const { mode, words } = lobbyFor, url = PLAY_URL + '#' + Room.code;
  app.innerHTML = `<section class="lobby"><h1>${L('QRコードで参加しよう', "Join with the QR code")}</h1>
  <div class="qr"><div>${qrSVG(url)}</div><p>${L('スマホ・タブレット：カメラで読み取る', "Phone or tablet: scan with the camera")}</p>
  <div class="url"><label for="join-url">${L('PC：このURLを送って開く', "PC: send this link and open it")}</label><input id="join-url" readonly value="${url}"><button data-copy>${L('コピー', "Copy")}</button></div></div>
  <div class="who-in"><p>${L('番号でも参加できます（最初の画面の「リモコンとして参加」）', "Or enter this code (“Join as a remote” on the home screen)")}</p><p class="code" aria-label="${L('参加番号', "Join code")}">${Room.code.slice(0, 3)} ${Room.code.slice(3)}</p>
  <div class="seats" aria-live="polite"></div>
  <div class="row"><button class="go" data-lobby-go></button><button data-setup="${mode}">${L('もどる', "Back")}</button></div>
  ${cfg.n > 1 ? `<p class="less"><span>${L('端末が足りないとき：', "Not enough devices?")}</span><button data-way="finger">${L('この画面にいっしょに書く', "Write together on this screen")}</button><button data-way="type">${L('1人ずつ順番にタイピング', "Take turns typing")}</button></p>` : ''}
  ${words || mode === 'quest' ? '' : confHTML(mode)}</div></section>`;
  drawSeats(); paintNet();
}
function drawSeats() {
  const box = $('.seats'), on = Room.seats.filter((s) => s.on).length;
  if (!box) return;
  box.innerHTML = Array.from({ length: cfg.n }, (_, i) => {
    const s = Room.seats[i];
    return s ? `<div class="p${i} ${s.on ? '' : 'off'}"><b>${esc(Room.name(i))}</b><span>${s.on ? (s.kind === 'type' ? `⌨️ ${L('タイピング', 'Typing')}` : `✏️ ${L('手書き', 'Handwriting')}`) : L('つながっていません', "Not connected")}</span><button data-drop="${esc(s.id)}" aria-label="${esc(L(`${Room.name(i)}をはずす`, `Remove ${Room.name(i)}`))}">✕</button></div>` : `<div class="p${i} empty"><b>${seatName(i)}</b><span>${L('参加を待っています', "Waiting to join")}</span></div>`;
  }).join('');
  const b = $('[data-lobby-go]');
  b.disabled = !on || !Room.on; b.textContent = on && on < cfg.n ? L(`${on}人ではじめる`, `Start with ${on}`) : L('はじめる', "Start");
}

/* ---------- カメラの準備 ---------- */
let checking = 0, checkFor = null;
async function cameraCheck(mode, words) {
  checkFor = { mode, words };
  const id = ++cameraCheck.id; checking = id;
  document.body.className = mode;
  app.innerHTML = `<section class="check"><h1>${L('カメラの準備', "Set up the camera")}</h1><p>${L('カメラにつないでいます。ブラウザに聞かれたら「許可」を押してください。', "Connecting to the camera. If the browser asks, choose Allow.")}</p><div class="row"><button data-home>${L('やめる', "Stop")}</button></div></section>`;
  let err = null;
  try { await openCam(); } catch (e) { err = e; closeCam(); }
  if (checking !== id) return closeCam();
  drawCheck(err);
}
cameraCheck.id = 0;
function drawCheck(err) {
  const id = checking = ++cameraCheck.id;
  const phone = cameras.some(isPhone), cur = stream?.getVideoTracks()[0].getSettings().deviceId;
  const players = Array.from({ length: cfg.n }, (_, i) => ({ name: nameOf(i) }));
  const why = err?.name === 'NotAllowedError' ? L('カメラの使用が許可されていません。ブラウザの設定で、このページ（localhost）のカメラを「許可」にしてください。', "Camera access is blocked. In your browser settings, allow the camera for this page (localhost).") : L('カメラにつながりませんでした。', "Could not connect to the camera.");
  app.innerHTML = `<section class="check"><h1>${L('カメラの準備', "Set up the camera")}</h1>
  ${stream ? `<p>${L('ためしに何か書いて、自分のわくの中にボードを見せてください。読めた文字が出たら準備完了です。', "Write something and hold your board inside your frame. When you see your letters, you are ready.")}</p><div class="cam"></div>` : ''}
  ${err ? `<p class="warn">${why}</p>` : !phone ? `<p class="warn">${L('iPhoneが見つかりません。iPhoneをロックしてMacの近くに置き、両方のWi-FiとBluetoothをオンにしてから「さがし直す」を押してください。同じApple Accountでのサインインも必要です。', "iPhone not found. Lock it, put it near the Mac, turn on Wi-Fi and Bluetooth on both, then choose Search again. Both must use the same Apple Account.")}</p>` : ''}
  ${cameras.length ? `<label class="pick">${L('カメラ', 'Camera')} <select id="camera">${cur ? '' : `<option value="" selected disabled>${L('えらぶ', "Choose")}</option>`}${cameras.map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === cur ? 'selected' : ''}>${esc(d.label || `${L('カメラ', 'Camera')} ${i + 1}`)}</option>`).join('')}</select></label>` : ''}
  <div class="row">${stream ? `<button class="go" data-ready>${L('はじめる', "Start")}</button>` : ''}<button data-rescan>${L('さがし直す', "Search again")}</button><button data-home>${L('やめる', "Stop")}</button></div></section>`;
  if (!stream) return;
  mountCam($('.cam'), players);
  (async () => {
    while (checking === id && stream) {
      for (let i = 0; i < players.length; i++) {
        if (!vid.videoWidth) continue;
        const r = await readImage(grab(i, players.length)).catch(() => null);
        if (checking !== id) return;
        const el = $(`[data-f="${i}"] span`);
        if (el) el.textContent = r ? r.text || L('ボードを見せてね', "Show your board") : L('読み取りアプリにつながりません', "Cannot reach the reading app");
      }
      await wait(300);
    }
  })();
}
navigator.mediaDevices?.addEventListener?.('devicechange', async () => { if (checking && !cameras.some(isPhone)) { await listCams(); if (checking && cameras.some(isPhone)) cameraCheck(checkFor.mode, checkFor.words); } });

/* ---------- ゲーム ---------- */
let G = null, tick = 0;
const training = () => G.mode === 'train' || G.quest?.kind === 'drill';
const alive = (t) => G && G.tok === t;
function start(mode, words) {
  checking = 0;
  if (mode === 'quest' && !words) { Room.seats = Room.seats.filter((s) => s.on); return Quest.map(); }
  const spec = mode === 'quest' ? words : null;
  if (spec) words = null;
  const remote = inputMode() === 'remote', seats = Room.seats.filter((s) => s.on);
  let pool = shuffle(words || poolOf(cfg.list));
  if (!pool.length) pool = shuffle(LISTS.G2);
  const n = remote ? seats.length : cfg.n;
  if (remote) { Room.seats = seats; lobbyFor = null; }
  G = {
    mode, cam: usesCam(), typing: inputMode() === 'type', remote, i: -1, tok: 0,
    queue: pool.slice(0, words ? pool.length : cfg.count).map((w) => ({ w, who: [...Array(n).keys()] })),
    players: Array.from({ length: n }, (_, i) => ({ name: remote ? Room.name(i) : nameOf(i), id: remote ? seats[i].id : '', ok: 0, asked: 0 })),
    missed: new Map(), log: [], // log: 1回目の答えの記録。結果の画面で○×を直すときに使う
  };
  Ruby.setNames(G.players.map((p) => p.name));
  document.body.className = mode;
  if (spec) Quest.prepare(spec);
  Sound.sfx('start');
  next();
}
const fresh = (pi) => ({ pi, img: '', text: '', ok: null, done: false, ink: false, typed: '', last: '', same: 0 });
function next() {
  G.i++;
  if (G.i >= G.queue.length) return result();
  const { w, who } = G.queue[G.i];
  Object.assign(G, { w, hint: 0, healing: false, recorded: false, reveal: false, held: false, enter: true, panels: who.map(fresh) });
  const soon = G.queue[G.i + 1]?.w.w, g = G, i = G.i; // つづき の音声を先に作っておく
  wait(1500).then(() => { if (G !== g || G.i !== i) return; clip(...spellOut(w.w)); if (training()) { clip(w.ex, 0.85); clip(w.w, 0.45); } if (soon) clip(soon, 0.85); });
  training() ? write() : listen();
}
function go(phase) { Party.clear(); G.phase = phase; G.tok++; clearInterval(tick); return G.tok; }

const tune = () => (!G.quest ? G.mode : training() ? 'train' : Quest.big() ? 'boss' : 'battle');
// 大会：2回読み上げる
async function listen() {
  const t = go('listen');
  Sound.music(tune());
  draw();
  await wait(500); if (!alive(t)) return;
  G.nth = 1; drawStage();
  await say([G.w.w, 0.85, 1000]); if (!alive(t)) return;
  G.nth = 2; drawStage();
  await say([G.w.w, 0.85, 300]); if (!alive(t)) return;
  write();
}
async function write() {
  const t = go('write');
  G.limit = G.quest ? Quest.limit() : training() ? cfg.trainSec : cfg.sec; // 0 = 無制限
  G.left = G.limit * 1000;
  G.q = ++Room.ask; // 前の問題の答えが遅れて届いても、まちがえないようにする
  if (training() || G.healing) { // 2回読み上げてから時間をはかる。読み上げ中に書き始めてもよい
    Sound.music(tune());
    G.reading = true;
    draw(); paintType(true);
    await say([G.w.w, 0.85, 1000], [G.w.w, 0.85, 300]);
    if (!alive(t)) return;
    G.reading = false;
  } else {
    Sound.music(G.quest ? tune() : 'write');
    G.cam || G.remote && !G.limit ? draw() : drawStage(); // 指で書くときは、書きかけの字を消さない。端末で答えて時間が無制限なら、「待たずに決める」ボタンも出す
    paintType(true);
  }
  countdown(t);
}
function countdown(t) {
  clearInterval(tick);
  if (!G.limit) { if (G.remote) Room.push(); return; }
  G.left = G.limit * 1000;
  if (G.remote) Room.push();
  const end = Date.now() + G.left;
  let shown = G.limit;
  tick = setInterval(() => {
    G.left = Math.max(0, end - Date.now());
    const s = Math.ceil(G.left / 1000), ring = $('.count circle:last-of-type'), num = $('.count text');
    if (ring) ring.style.strokeDashoffset = ringGap();
    if (num) num.textContent = s;
    if (s !== shown) { shown = s; if (s > 0 && s <= 3) Sound.sfx('count'); }
    if (G.left) return;
    clearInterval(tick);
    if (!alive(t)) return;
    Sound.sfx('up');
    if (G.typing) return lockTyped(turn());
    if (G.remote) return timeUp(t);
    G.cam ? show() : G.panels.forEach((p) => p.done || lockInk(p));
  }, 100);
}
const ringGap = () => 283 * (1 - G.left / (G.limit * 1000));
const clock = () => (G.limit ? `<svg class="count" viewBox="0 0 110 110" role="timer"><circle cx="55" cy="55" r="45"/><circle cx="55" cy="55" r="45" style="stroke-dashoffset:${ringGap()}"/><text x="55" y="70">${Math.ceil(G.left / 1000)}</text></svg>` : '');
/* ---------- タイピング（キーボードは1台なので、1人ずつ順番に打つ） ---------- */
const touch = matchMedia('(any-pointer:coarse)');
const turn = () => (G?.typing && G.phase === 'write' ? G.panels.find((p) => !p.done) : null);
const typeCells = (p) => {
  const on = p === turn();
  if (p.done) return `<em>${L('できた！', "Done!")}</em>`; // あとの人に見えないように、答え合わせまでかくす
  if (!on) return `<em>${G.panels.length > 1 ? L('じゅんばんを まってね', "Wait for your turn") : L('よく聞いてね', "Listen carefully")}</em>`;
  return `${[...p.typed].map((c) => `<b class="t">${c}</b>`).join('')}<b class="cur"></b>`;
};
function paintType(focus) { // 画面全体を書き直すとタッチ用キーボードが閉じるので、欄だけ書きかえる
  if (!G.typing) return;
  for (const p of G.panels) {
    const el = $(`.panel.p${p.pi}`), on = p === turn(), box = $('.cells', el), input = $('input', el);
    el.classList.toggle('on', on); el.classList.toggle('done', p.done);
    box.style.setProperty('--k', Math.max(p.typed.length + 1, 6)); box.innerHTML = typeCells(p);
    $('.ent', el).disabled = !on || !p.typed; $('[data-untype]', el).disabled = !on || !p.typed;
    if (input) { input.disabled = !on; if (input.value !== p.typed) input.value = p.typed; if (on && focus) input.focus({ preventScroll: true }); }
  }
}
function setTyped(p, text) { p.typed = text.toLowerCase().replace(/[^a-z]/g, '').slice(0, 16); paintType(); }
function lockTyped(p) {
  if (!p || p.done) return;
  Object.assign(p, { done: true, text: p.typed, ok: p.typed === G.w.w, byKey: true }); // byKey: タイピングの答え。読みまちがいがないので、○×は直せない
  G.lockedAt = Date.now();
  Sound.sfx('tap');
  if (!turn()) return toJudge();
  G.left = G.limit * 1000;
  drawStage(); paintType(true);
  if (!G.reading) countdown(G.tok);
}
app.addEventListener('input', (e) => { const p = e.target.matches('.type input') && turn(); if (p) setTyped(p, e.target.value); });
// e.code も見るので、日本語入力のままでも打てる
addEventListener('keydown', (e) => {
  if (!G?.typing || $('#quit').open) return;
  if (e.key === 'Enter' && Date.now() - (G.lockedAt || 0) < 1000) { e.preventDefault(); return e.stopImmediatePropagation(); } // 続けて押した Enter で答え合わせを飛ばさない
  const p = turn();
  if (!p || e.metaKey || e.ctrlKey || e.altKey) return;
  const inBox = e.target.matches?.('.type input'), key = /^[a-z]$/i.test(e.key) ? e.key : /^Key[A-Z]$/.test(e.code) ? e.code[3] : '';
  if (e.key === 'Enter' || e.code === 'Enter') { if (document.activeElement?.matches('button:focus-visible')) return; if (p.typed && !e.repeat) lockTyped(p); }
  else if (inBox) return;
  else if (e.code === 'Backspace') setTyped(p, p.typed.slice(0, -1));
  else if (key) { if (!e.repeat) setTyped(p, p.typed + key); }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);

// ボードを見せる：同じ文字が3回続けて読めたら、その人の分を自動で撮る
async function show() {
  const t = go('show');
  Sound.music(tune());
  draw();
  if (!stream) { $('#cam-lost').hidden = false; return; }
  await wait(700); // 前に映っていた古い画面を読まないように、映像が動き出すのを待つ
  while (alive(t)) {
    for (const p of G.panels) {
      if (p.done || !stream || !vid.videoWidth) continue;
      const c = grab(p.pi, G.players.length);
      const r = await readImage(c).catch(() => null);
      if (!alive(t)) return;
      if (p.done) continue;
      if (judge(r, G.w.w)) r.text = G.w.w;
      $('#read-lost').hidden = !!r;
      p.same = r && r.text.length > 1 ? (r.text === p.last ? p.same + 1 : 1) : 0;
      p.last = r?.text || '';
      p.shot = c; p.reading = r;
      if (p.same >= 3) lock(p, c, r); else drawFrame(p);
      if (!alive(t)) return;
    }
    await wait(180);
  }
}
function drawFrame(p) {
  const el = $(`[data-f="${p.pi}"]`);
  if (!el) return;
  el.classList.toggle('done', p.done);
  $('span', el).textContent = p.done ? L('撮れたよ！', "Got it!") : p.same ? `${L('読み取り中', 'Reading')} ${'●'.repeat(p.same)}${'○'.repeat(3 - p.same)}` : L('ボードを見せてね', "Show your board");
}
function lock(p, canvas, r) {
  p.img = canvas.toDataURL('image/jpeg', 0.8);
  p.ok = !G.cam && !p.ink ? false : judge(r, G.w.w); // 指モードで何も書いていなければ×
  p.text = p.ok ? G.w.w : r?.text || '';
  p.done = true;
  Sound.sfx('snap');
  drawFrame(p);
  if (G.panels.every((x) => x.done)) toJudge();
}
async function lockInk(p) { // 指で書いた字を決定する
  if (p.done || p.busy) return;
  p.busy = true; // 読み取りを待つあいだは書き足せない
  const src = $(`canvas[data-ink="${p.pi}"]`), c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = src.width; c.height = src.height;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0);
  src.closest('.panel').classList.add('done');
  const r = p.ink ? await readInk(c) : null;
  if (!G || !G.panels.includes(p)) return;
  lock(p, c, r);
}
async function toJudge() {
  const t = go('judge');
  hush();
  if (G.quest) Quest.heal();
  if (!training() && !G.quest) { Sound.music(null); Sound.sfx('roll'); await wait(1150); if (!alive(t)) return; Sound.music('compete'); }
  // トレーニングでは、まちがいがあればまだ答えを見せない（人が判定するときは答えが必要なので見せる）
  G.reveal = !training() || G.panels.every((p) => p.ok) || G.panels.some((p) => p.ok === null);
  draw(); autoNext();
  const hit = G.panels.filter((p) => p.ok).map((p) => p.pi);
  if (hit.length) cheer(hit);
  else if (G.panels.every((p) => p.ok !== null)) Sound.sfx(battle() ? 'ouch' : 'bad');
  await wait(hit.length ? 1900 : 700); // 歓声が落ち着いてから読み上げる
  if (!alive(t)) return;
  if (G.reveal) sayAnswer();
}
const battle = () => !!G.quest && !G.healing && Quest.fight();
function cheer(pis) { // 正解のお祝い。バトルでは、連続正解が多いほど派手な技になる
  const all = G.panels.every((p) => p.ok);
  if (!battle()) { Sound.sfx(G.healing ? 'heal' : 'yay'); return Party.correct(pis, all); }
  if (G.panels.some((p) => p.ok === null)) return; // 「？」が残っているあいだは、こうげきしない
  const lv = Quest.level();
  Sound.sfx(['', 'sting', 'special', 'queen'][lv]);
  Party.correct(pis, lv > 1, lv > 1 ? Quest.moves() : '', [0, 0, 3, 7][lv]);
}
const sayAnswer = () => say([G.w.w, 0.85, 200], [...spellOut(G.w.w), 200], [G.w.w, 0.85]);
// 答え合わせのあと、10秒たったら自動でつぎへ進む
// まだ○×を選んでいないときと、トレーニングでまちがいがあるとき（書き直すため）は進まない
const AUTO = 10;
const canAuto = () => G.phase === 'judge' && !G.held && G.panels.every((p) => p.ok !== null) && !((training() || G.quest) && G.panels.some((p) => !p.ok));
function autoNext() {
  clearInterval(tick);
  if (!canAuto()) return;
  let left = AUTO * 1000, prev = Date.now(), shown = AUTO;
  tick = setInterval(() => {
    const now = Date.now(), dt = now - prev; prev = now;
    if ($('#quit').open) return; // 「やめますか？」が出ているあいだは止める
    left = Math.max(0, left - dt);
    const s = Math.ceil(left / 1000), box = $('.auto');
    box?.style.setProperty('--left', left / (AUTO * 1000));
    if (s !== shown) {
      shown = s;
      if (box && s) { const b = $('b', box); b.textContent = s; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); box.classList.toggle('soon', s <= 3); }
      if (s > 0 && s <= 3) Sound.sfx('count');
    }
    if (left) return;
    clearInterval(tick);
    $('[data-next]')?.click();
  }, 100);
}
const autoHTML = (last) => `<div class="auto" style="--left:1"><span>${last ? L('けっかまで', "Results in") : L('つぎの問題まで', "Next word in")} <b>${AUTO}</b></span><div class="lane" aria-hidden="true"><i></i><svg viewBox="-190 -150 350 230">${BEE}</svg></div><button data-hold>${L('とめる', "Pause")}</button></div>`;
const drill = () => G.quest?.kind === 'drill';
function record() { // 1回目の結果だけを点数にする
  if (G.recorded) return;
  G.recorded = true;
  const q = G.queue[G.i], retry = [];
  if (q.again && !G.quest) return;
  for (const p of G.panels) {
    const pl = G.players[p.pi], ok = p.ok && !G.hint;
    if (!q.again) { pl.asked++; if (ok) pl.ok++; }
    if (!drill()) markWeak(pl.name, G.w.w, !ok);
    G.log.push({ i: G.i, pi: p.pi, w: G.w, ok, img: p.img, step: q.step });
    if (!ok) { G.missed.set(G.w.w, G.w); retry.push(p.pi); }
  }
  if (training() && retry.length && q.step !== 'copy' && (q.again || 0) < 2) G.queue.push({ w: G.w, who: retry, step: q.step, again: (q.again || 0) + 1 });
  if (G.quest) Quest.keep(); // 1問ごとに残すので、とちゅうでやめても消えない
}

function fix(k, ok) { // 結果の画面で、○×を直す。点数・まちがえた単語・にがての記録もいっしょに直す
  const e = G.log[k];
  if (e.ok === ok) return;
  e.ok = ok;
  G.players[e.pi].ok += ok ? 1 : -1;
  if (!drill()) markWeak(G.players[e.pi].name, e.w.w, !ok);
  G.missed = new Map(G.log.filter((x) => !x.ok).map((x) => [x.w.w, x.w]));
  Sound.sfx(ok ? 'yay' : 'bad');
  result(true);
  $(`[data-fix="${k}"][data-to="${+ok}"]`).focus({ preventScroll: true });
}
const fixHTML = (open) => { // 手書きの答えだけを並べる（タイピングは読みまちがいがない）
  const items = G.log.map((e, k) => ({ ...e, k })).filter((e) => e.img && e.step !== 'copy');
  return !items.length ? '' : `<details class="fix" ${open ? 'open' : ''}><summary>${L('手書きの答えを見直す（○×を直せます）', "Check the handwriting (you can change ○ or ×)")}</summary><div>${items.map((e) => `<div class="p${e.pi}"><p><strong>${e.w.w}</strong>${G.players.length > 1 ? `<b>${esc(G.players[e.pi].name)}</b>` : ''}</p><img src="${e.img}" alt="${L('書いた文字', "What was written")}"><div class="mark"><button data-fix="${e.k}" data-to="1" aria-pressed="${e.ok}" aria-label="${L('正解にする', "Mark as correct")}">○</button><button data-fix="${e.k}" data-to="0" aria-pressed="${!e.ok}" aria-label="${L('まちがいにする', "Mark as wrong")}">×</button></div></div>`).join('')}</div></details>`;
};

/* ---------- ゲームの画面 ---------- */
function picture(x) {
  if (x.pic[0] === '@') return `<div class="pic"><svg viewBox="0 0 200 160" role="img" aria-label="${esc(mean(x))}">${PICS[x.pic.slice(1)]}</svg></div>`;
  const count = [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(x.pic)].length;
  return `<div class="pic ${count > 2 ? 'n3' : ''}" role="img" aria-label="${esc(mean(x))}">${x.pic}</div>`;
}

const say3 = () => { const b = (k, t) => `<button data-say="${k}">${SPK}${t}</button>`; return `<div class="say">${b('word', L('聞く', "Listen"))}${b('slow', L('ゆっくり', "Slow"))}${b('ex', L('例文', "Sentence"))}</div>`; };
const boxes = (text, word) => { // 正しいつづりと並べて、合っている文字を緑にする
  const a = text, b = word, L = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, out = '';
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) { out += `<b class="ok">${a[i++]}</b>`; j++; }
    else if (j < b.length && L[i][j + 1] >= L[i + 1][j]) j++;
    else out += `<b class="ng">${a[i++]}</b>`;
  }
  return out;
};
function stageHTML() {
  if (G.quest && Quest.fight()) return Quest.stageHTML(clock(), SPK, canAuto() ? autoHTML(G.i === G.queue.length - 1) : '');
  const copying = () => G.queue[G.i].step === 'copy';
  const { w, phase } = G, last = G.i === G.queue.length - 1;
  const pic = training() || cfg.pic === 'on' ? picture(w) : ''; // 大会では、絵を出すかどうかを選べる
  if (phase === 'judge') {
    const open = G.panels.some((p) => p.ok === null), miss = G.panels.some((p) => p.ok === false);
    const nxt = `<button class="${training() && miss ? '' : 'go'}" data-next ${open ? 'disabled' : ''}>${last && !(training() && miss && !G.recorded) ? L('けっかを見る', "See results") : L('つぎへ', "Next")}</button>`;
    const again = training() && miss ? `<button class="go" data-retry>${L('もういちど書く', "Try again")}</button>` : '';
    const head = G.reveal ? `<p class="answer">${w.w}</p><p class="ja">${esc(mean(w))}</p>` : `<p class="ja">${L('おしい！ 緑の文字は合っているよ', "So close! The green letters are right")}</p>`;
    const ask = open ? `<p class="ask">${L('○か×をえらんでください', "Choose ○ or ×")}</p>` : '';
    const b = G.reveal ? `<button data-say="spell">${SPK}${L('つづりを聞く', "Hear the spelling")}</button>` : `<button data-reveal>${L('答えを見る', "Show the answer")}</button>`;
    return `${pic}<div class="info">${head}${ask}<div class="say">${b}${again}${nxt}</div>${canAuto() ? autoHTML(last) : ''}</div>`;
  }
  if (phase === 'show') return `<div class="info"><p class="call">${L('ボードを見せて！', "Show your board!")}</p><div class="say"><button data-shoot>${L('いまの画面で決める', "Use what the camera sees now")}</button></div></div>`;
  if (training()) return `${pic}<div class="info">${copying() ? `<p class="ask">${L('見ながら書こう', "Look and copy it")}</p>` : ''}<div class="top">${clock()}<p class="ja">${esc(mean(w))}</p></div>
    <p class="ex">${w.ex.replace(new RegExp(`\\b${w.w}\\b`, 'i'), '＿＿＿＿')}</p>
    <div class="cells" style="--k:${Math.max(w.w.length, 5)}">${[...w.w].map((c, i) => (i < (G.quest ? Quest.shown() : G.hint) ? `<b class="t">${c}</b>` : '<b></b>')).join('')}</div>
    ${say3()}<div class="say">${copying() ? '' : `<button data-hint ${(G.quest ? Quest.shown() : G.hint) >= w.w.length ? 'disabled' : ''}>${L('ヒント', "Hint")}</button>`}${G.cam ? `<button class="go" data-show>${L('書けた！', "Done!")}</button>` : ''}</div></div>`;
  if (phase === 'listen') return `${pic}<div class="info"><p class="call">${L('よく聞いて！', "Listen carefully!")}</p><p class="ears">${[1, 2].map((k) => `<i class="${G.nth >= k ? 'on' : ''}">${L(`${k}回目`, k === 1 ? '1st time' : '2nd time')}</i>`).join('')}</p></div>`;
  return `${pic}<div class="info">${clock()}<p class="call">${G.remote ? L('こたえて！', "Answer now!") : G.typing ? (G.panels.length > 1 ? esc(L(`${G.players[turn().pi].name}の番！`, `${G.players[turn().pi].name}, your turn!`)) : L('打って！', "Type it!")) : G.cam ? L('ボードに書いて！', "Write it on your board!") : L('書いて！', "Write it!")}</p><div class="say">${G.panels.some((p) => p.done || p.sent) && (G.typing || G.remote) ? '' : `<button data-relisten>${L('もう一度はじめから聞く', "Hear it again from the start")}</button>`}</div></div>`;
}
function panelsHTML() {
  const head = (p) => `<div class="who"><b>${esc(G.players[p.pi].name)}</b><span>${L(`${G.players[p.pi].ok}問 正解`, `${G.players[p.pi].ok} correct`)}</span></div>`;
  if (G.phase === 'judge') return G.panels.map((p) => `<div class="panel p${p.pi}">${head(p)}${p.img ? `<img src="${p.img}" alt="${L('書いた文字', "What was written")}">` : p.text ? '' : `<p class="blank">${L('こたえが ありません', "No answer")}</p>`}
    ${p.text ? `<div class="cells" style="--k:${Math.max(p.text.length, 5)}">${p.ok ? [...G.w.w].map((c) => `<b class="ok">${c}</b>`).join('') : boxes(p.text, G.w.w)}</div>` : ''}
    ${p.byKey ? `<p class="r-mark ${p.ok ? 'ok' : 'ng'}" role="img" aria-label="${p.ok ? L('せいかい！', "Correct!") : L('おしい！', "So close!")}">${p.ok ? '○' : '×'}</p>` : `<div class="mark"><button data-mark="1" data-pi="${p.pi}" aria-pressed="${p.ok === true}" aria-label="${L('正解にする', "Mark as correct")}">○</button><button data-mark="0" data-pi="${p.pi}" aria-pressed="${p.ok === false}" aria-label="${L('まちがいにする', "Mark as wrong")}">×</button></div>`}</div>`).join('');
  if (G.cam) return '';
  if (G.remote) return G.panels.map((p) => { const [e, t] = remoteState(p); return `<div class="panel p${p.pi} ${p.done || p.sent ? 'done' : ''}">${head(p)}<p class="far"><i aria-hidden="true">${e}</i>${t}</p></div>`; }).join('') + (G.phase === 'write' ? `<p class="force"><button data-force>${L('待たずに、いまの答えで決める', "Do not wait: use the answers so far")}</button></p>` : '');
  // タッチ画面だけ入力欄を置く。type=email は、英字キーボードを出して、つづりの候補や自動修正を出さないため
  if (G.typing) return G.panels.map((p) => `<div class="panel p${p.pi}">${head(p)}<label class="type"><span class="cells" style="--k:6" aria-live="off">${typeCells(p)}</span>${touch.matches ? `<input type="email" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" maxlength="16" disabled aria-label="${L('ここにつづりを打つ', "Type the spelling here")}">` : ''}</label><div class="acts"><button data-untype disabled>${L('ぜんぶ消す', "Clear")}</button><button class="ent" data-typed disabled>${L('できた！', "Done!")}</button></div></div>`).join('');
  return G.panels.map((p) => `<div class="panel p${p.pi}">${head(p)}<canvas data-ink="${p.pi}" width="1000" height="420" aria-label="${L('ここに指で書く', "Write here")}"></canvas><div class="acts"><button data-wipe="${p.pi}">${L('ぜんぶ消す', "Clear")}</button><button class="ent" data-ink-ok="${p.pi}">${L('できた！', "Done!")}</button></div></div>`).join('');
}
function draw() {
  const ps = panelsHTML(), score = G.players.map((p, i) => `<span class="p${i}">${esc(p.name)} ${p.ok}</span>`).join('');
  app.innerHTML = `<section class="game ${G.phase} ${G.cam ? 'board' : 'ink'} ${G.enter ? 'enter' : ''}"><div class="bar"><button data-quit>${L('やめる', "Stop")}</button><div class="track"><i style="width:${(G.i / G.queue.length) * 100}%"></i></div><b>${G.i + 1} / ${G.queue.length}</b>${soundButtons()}</div>
  <div class="stage" aria-live="polite">${stageHTML()}</div>
  ${G.phase === 'show' ? `<div><p class="warn" id="cam-lost" hidden>${L('カメラが切れました。iPhoneを確認して', "The camera was disconnected. Check the iPhone, then")} <button data-reconnect>${L('つなぎ直す', "Reconnect")}</button></p><p class="warn" id="read-lost" hidden>${L('読み取りアプリにつながりません。Spelling Bee のアイコンをもう一度開いてください。', "Cannot reach the reading app. Open the Spelling Bee icon again.")}</p><div class="cam"></div></div>` : ''}
  ${ps ? `<div class="panels" data-n="${G.panels.length}" style="--n:${G.panels.length}">${ps}</div>` : ''}
  ${G.phase !== 'judge' && G.cam ? `<div class="score">${score}</div>` : ''}</section>`;
  if (G.phase === 'show') { mountCam($('.cam'), G.players); G.players.forEach((_, i) => { if (!G.panels.some((p) => p.pi === i)) $(`[data-f="${i}"]`).hidden = true; }); G.panels.forEach(drawFrame); }
  G.enter = false;
  if (G.remote) Room.push();
  fitStage(); scrollTo(0, 0);
}
function fitStage() { // 1画面に固定しているときは、問題の部分が入りきるまで少しずつ縮める
  const s = $('.game .stage');
  if (!s) return;
  Ruby.run(app); // ふりがなの分の高さも入れて測る
  s.style.zoom = '';
  if (getComputedStyle(document.body).position !== 'fixed') return;
  for (let z = 0.95; z > 0.5 && s.scrollHeight > s.clientHeight + 1; z -= 0.05) s.style.zoom = z;
}
addEventListener('resize', fitStage);
function drawStage() { if (!$('.stage')) return; $('.stage').innerHTML = stageHTML(); fitStage(); const s = $('.game'); s.classList.remove('listen', 'write'); s.classList.add(G.phase); if (G.remote) { paintRemote(); Room.push(); } }

/* ---------- けっか ---------- */
function result(again) { // again: ○×を直したので、画面だけ作り直す
  if (!again) { go('end'); hush(); closeCam(); }
  if (G.quest) { Quest.result(again); if (G.remote) Room.push(); return; }
  const y = scrollY;
  const ps = G.players.map((p, i) => ({ ...p, i })), top = Math.max(...ps.map((p) => p.ok));
  const win = ps.filter((p) => p.ok === top);
  const title = ps.length === 1 ? (top === ps[0].asked ? L('全問正解！', "Perfect score!") : L('おつかれさま！', "Well done!")) : training() ? L('みんな おつかれさま！', "Well done, everyone!")
    : !top ? L('また ちょうせんしよう！', "Let's try again!") : win.length > 1 ? esc(L(`同点優勝 ${win.map((p) => p.name).join('・')}`, `It's a tie! ${win.map((p) => p.name).join(' & ')}`)) : esc(L(`優勝 ${win[0].name}`, `${win[0].name} wins!`));
  const miss = [...G.missed.values()];
  if (G.remote) { G.win = ps.length > 1 && !training() && top ? win.map((p) => p.name) : []; Room.push(); }
  app.innerHTML = `<section class="result"><h1>${title}</h1>
  <div class="podium">${ps.map((p) => `<div class="p${p.i}" style="--h:${130 + 110 * (p.ok / (p.asked || 1))}px">${esc(p.name)}<strong>${p.ok} / ${p.asked}</strong>${training() ? L('一発で正解', "right first time") : L('正解', "correct")}</div>`).join('')}</div>
  ${miss.length ? `<div><h2>${L('まちがえた単語（おすと音が出ます）', "Words to practice (tap to hear)")}</h2><div class="review">${miss.map((x) => `<button data-review="${x.w}"><strong>${x.w}</strong>${esc(mean(x))}</button>`).join('')}</div></div>` : ''}
  ${fixHTML(again)}
  <div class="row center">${miss.length ? `<button class="go" data-retrain>${L('この単語をトレーニング', "Train these words")}</button>` : ''}<button data-again>${L('もういちど', "Play again")}</button><button data-home>${L('ホームへ', "Home")}</button></div></section>`;
  if (again) return scrollTo(0, y);
  Sound.music(null);
  const great = top && (!training() || ps.every((p) => p.ok === p.asked));
  Sound.sfx(great ? 'win' : 'end');
  if (great) Party.finale();
  const t = G.tok;
  wait(3200).then(() => { if (alive(t)) Sound.music('home'); });
  scrollTo(0, 0);
}

/* ---------- 指で書く ---------- */
const strokes = new Map(); // 複数人が同時に書けるように、指ごとに分ける
app.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('canvas[data-ink]');
  if (!c || !G || e.button) return;
  const p = G.panels.find((x) => x.pi === +c.dataset.ink);
  if (p.done || p.busy) return;
  e.preventDefault();
  try { c.setPointerCapture(e.pointerId); } catch {}
  strokes.set(e.pointerId, { c, p }); ink(e);
});
function ink(e) {
  const s = strokes.get(e.pointerId);
  if (!s || s.p.done || s.p.busy) return;
  const r = s.c.getBoundingClientRect(), x = (e.clientX - r.left) * s.c.width / r.width, y = (e.clientY - r.top) * s.c.height / r.height;
  const g = s.c.getContext('2d');
  Object.assign(g, { lineWidth: Math.max(12, 5 * s.c.width / r.width), lineCap: 'round', lineJoin: 'round', strokeStyle: '#1b2a6b' });
  g.beginPath(); g.moveTo(s.x ?? x, s.y ?? y); g.lineTo(x, y); g.stroke();
  s.x = x; s.y = y; s.p.ink = true;
}
app.addEventListener('pointermove', ink);
for (const n of ['pointerup', 'pointercancel']) app.addEventListener(n, (e) => strokes.delete(e.pointerId));

/* ---------- ボタン ---------- */
document.addEventListener('pointerdown', () => Sound.unlock(), true);
// 手書きのあいだ（style.css で body を固定している）は、iPhone の引っぱりスクロールも止める
document.addEventListener('touchmove', (e) => {
  if (getComputedStyle(document.body).position !== 'fixed') return;
  const s = e.target.closest?.('.stage');
  if (!(s && s.scrollHeight > s.clientHeight + 1)) e.preventDefault();
}, { passive: false });
document.addEventListener('keydown', () => Sound.unlock(), true);
// iPhone・iPad は、最初のタップの中で一度音を出しておかないと、あとの読み上げと音楽が鳴らない
document.addEventListener('click', () => Sound.unlock(), true);
document.addEventListener('click', () => { if (synth && !synth.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } }, { capture: true, once: true });
app.addEventListener('change', (e) => { if (!e.target.matches('[data-langs]')) return; Sound.sfx('tap'); setLang(e.target.value); home(); $('[data-langs]').focus({ preventScroll: true }); });
// ブラウザが覚えている古いファイルを使わず、いま公開されているものを取り直してから開き直す。設定や記録は消えない
async function update(b) {
  const say = (t) => { $('span', b).textContent = t; };
  b.disabled = true; b.classList.add('busy'); Sound.sfx('tap'); say(L('更新しています…', 'Updating…'));
  try {
    const get = async (u) => { const r = await fetch(u, { cache: 'reload', signal: AbortSignal.timeout?.(20000) }); if (!r.ok) throw r; return r.text(); };
    const page = new DOMParser().parseFromString(await get(location.pathname), 'text/html');
    const files = [...page.querySelectorAll('script[src],link[rel=stylesheet],link[rel=manifest]')].map((x) => x.getAttribute('src') || x.getAttribute('href'));
    if (!files.length) throw 0;
    await Promise.all(files.map(get));
    session.set('fresh', 1); location.reload();
  } catch { // つながらないときは、いまの画面のまま使える
    b.disabled = false; b.classList.remove('busy'); say(L('更新できませんでした。通信を確かめてください。', 'Could not update. Check your connection.'));
    setTimeout(() => say(L('更新', 'Update')), 5000);
  }
}
app.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset, has = (k) => k in d;
  if (Quest.click(b)) return;
  if (d.snd) { cfg[d.snd] = !cfg[d.snd]; save(); Sound.set(d.snd, cfg[d.snd]); b.parentElement.outerHTML = soundButtons(); return; }
  if (has('mode') || has('home') || has('hint') || has('wipe') || has('rescan')) Sound.sfx(has('hint') ? 'hint' : 'tap');
  if (has('update')) update(b);
  else if (d.mode) { reader = await ping(); if (b.isConnected) setup(d.mode); } // 2回押されても、あとから画面を上書きしない
  else if (has('home')) home();
  else if (has('quit')) $('#quit').showModal();
  else if (has('rescan')) cameraCheck(checkFor.mode, checkFor.words);
  else if (has('ready')) { camReady = true; start(checkFor.mode, checkFor.words); }
  else if (has('reconnect')) { b.disabled = true; try { await openCam(); } catch { closeCam(); } if (G?.phase === 'show') show(); }
  else if (d.n) { cfg.n = +d.n; save(); const m = b.closest('.setup').dataset.mode; if (cfg.n > 1 && !reader && CAN_LINK) { cfg.input = 'remote'; save(); begin(m); } else { setup(m); $(`[data-n="${cfg.n}"]`).focus({ preventScroll: true }); } }
  else if (d.way) { cfg.input = d.way; save(); const l = lobbyFor; begin(l ? l.mode : b.closest('.setup').dataset.mode, l?.words); }
  else if (d.setup) { leave(); Room.push(); setup(d.setup); }
  else if (d.drop) Room.drop(d.drop);
  else if (has('copy')) {
    const f = $('#join-url'); f.select();
    let ok = true; try { await navigator.clipboard.writeText(f.value); } catch { ok = document.execCommand('copy'); }
    b.textContent = ok ? L('コピーしました', "Copied") : L('選んでコピーしてください', "Select and copy it"); setTimeout(() => { b.textContent = L('コピー', "Copy"); }, 2500);
  }
  else if (has('lobbyGo')) start(lobbyFor.mode, lobbyFor.words);
  else if (has('force')) { b.disabled = true; timeUp(G.tok); }
  else if (has('join')) { leave(); Sound.music(null); startPlayer('', Party); }
  else if (has('again')) G.remote ? lobby(G.mode) : setup(G.mode);
  else if (has('retrain')) begin('train', [...G.missed.values()]);
  else if (d.review) say([d.review, 0.85, 200], spellOut(d.review), [d.review, 0.85]);
  else if (has('relisten')) { G.panels = G.panels.map((p) => fresh(p.pi)); listen(); }
  else if (has('show')) show();
  else if (has('shoot')) { for (const p of G.panels.filter((x) => !x.done)) if (stream && vid.videoWidth) lock(p, p.shot || grab(p.pi, G.players.length), p.reading); }
  else if (has('hint')) { G.hint++; drawStage(); }
  else if (has('wipe')) { const c = $(`canvas[data-ink="${d.wipe}"]`), p = G.panels.find((x) => x.pi === +d.wipe); if (!p.done && !p.busy) { c.getContext('2d').clearRect(0, 0, c.width, c.height); p.ink = false; } }
  else if (has('untype')) { const p = turn(); if (p) { setTyped(p, ''); paintType(true); } }
  else if (has('typed')) lockTyped(turn());
  else if (has('inkOk')) lockInk(G.panels.find((x) => x.pi === +d.inkOk));
  else if (d.mark) {
    const p = G.panels.find((x) => x.pi === +d.pi);
    const was = p.ok;
    p.ok = d.mark === '1';
    if (G.quest) Quest.heal();
    if (training() && G.panels.every((x) => x.ok)) G.reveal = true;
    draw(); autoNext();
    if (!p.ok) { Party.clear(); Sound.sfx(battle() ? 'ouch' : 'bad'); }
    else if (!was) cheer([p.pi]);
  }
  else if (d.fix) fix(+d.fix, d.to === '1');
  else if (has('reveal')) { G.reveal = true; draw(); sayAnswer(); }
  else if (has('retry')) { record(); G.reveal = false; G.panels = G.panels.filter((p) => !p.ok).map((p) => fresh(p.pi)); write(); }
  else if (has('next')) { hush(); record(); G.quest && Quest.over() ? result() : next(); }
  else if (has('heal')) { hush(); record(); G.healing = true; G.panels = G.panels.filter((p) => !p.ok).map((p) => fresh(p.pi)); write(); }
  else if (has('resume')) { // 結果の画面でカメラは止まっているので、もう一度つなぐ
    const g = G; b.disabled = true;
    if (g.cam && !stream) { try { await openCam(); } catch { closeCam(); } if (G !== g || !b.isConnected) { if (!G) closeCam(); return; } }
    next();
  }
  else if (d.say === 'word') say([G.w.w, 0.85]);
  else if (d.say === 'slow') say([G.w.w, 0.45]);
  else if (d.say === 'ex') say([G.w.ex, 0.85]);
  else if (d.say === 'spell') { sayAnswer(); if (canAuto()) { $('.auto').outerHTML = autoHTML(G.i === G.queue.length - 1); autoNext(); } }
  else if (has('hold')) { G.held = true; clearInterval(tick); $('.auto').remove(); }
});
$('#quit-no').onclick = () => $('#quit').close();
$('#quit-yes').onclick = () => {
  $('#quit').close();
  if (!G?.quest) return home();
  if (G.phase === 'judge' && G.panels.every((p) => p.ok !== null)) record(); // 答え合わせまで終わった分は残す
  Quest.map();
};
addEventListener('hashchange', () => { if (/^#\d{6}$/.test(location.hash)) location.reload(); });
/* 全画面：#app の外に1つだけ置き、画面が切り替わっても残す。使えないブラウザ（iPhoneなど）では出さない */
{
  const b = $('#full'), root = document.documentElement;
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const paint = () => {
    const on = isFull(), t = on ? L('全画面をやめる', "Leave full screen") : L('全画面にする', "Full screen");
    b.querySelector('path').setAttribute('d', on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
    b.querySelector('span').textContent = on ? L('もどす', "Exit") : L('全画面', "Fullscreen");
    b.title = t; b.setAttribute('aria-label', t);
  };
  b.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  root.classList.toggle('can-full', !b.hidden);
  b.onclick = async () => {
    try { await (isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (root.requestFullscreen || root.webkitRequestFullscreen).call(root)); } catch {}
  };
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, paint);
  addEventListener('bee-lang', paint);
  paint();
}
const Quest = makeQuest({
  $, app, esc, store, shuffle, ALL, BEE, Party, wait, session, cfg, soundButtons, fixHTML, alive, leave, begin, key: weakKey,
  get G() { return G; }, push: () => Room.push(),
  names: () => { const on = inputMode() === 'remote' ? Room.seats.map((s, i) => [s, Room.name(i)]).filter(([s]) => s.on).map((x) => x[1]) : []; return on.length ? on : Array.from({ length: cfg.n }, (_, i) => nameOf(i)); },
});
setLang();
addEventListener('keydown', (e) => { // Enter で、いちばん目立つボタンを押せる
  if (e.key !== 'Enter' || e.repeat || !G || $('#quit').open || document.activeElement?.matches('button:focus-visible')) return;
  const b = $('.game .go:not(:disabled)');
  if (b) { e.preventDefault(); b.click(); }
});
ping().then((ok) => { reader = ok; if (ok) setInterval(ping, 30000); }); // 開いている間は合図を送り、アプリを終了させない
// QRコードから開いたときや、参加中に読み込み直したときは、リモコンの画面にする
const joining = location.hash.match(/^#(\d{6})$/)?.[1] || session.get('joined');
if (joining && CAN_LINK) startPlayer(joining, Party); else home();
if (session.get('fresh')) { // 「更新」で開き直したあと
  session.set('fresh', null);
  const s = $('.upd span');
  if (s) { s.textContent = `✓ ${L('最新です', 'Up to date')}`; setTimeout(() => { if (s.isConnected) s.textContent = L('更新', 'Update'); }, 4000); }
}
}
