// 指やペンで書いた字を、このブラウザの中だけで読む（どこにも送らない）。ink-model.bin は小さな読み取りモデル
// 1文字ずつの確からしさを出し、「答えの単語」と「1文字ちがいのつづり」のどれにいちばん近いかを比べて判定する
const Ink = (() => {
  const H = 40, AZ = 'abcdefghijklmnopqrstuvwxyz';
  let model = null;
  const load = () => model ||= fetch('ink-model.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('model')))).then(parse).catch((e) => { model = null; throw e; });
  function parse(buf) { // [見出しの長さ][見出し JSON][重み int8]。重みは出力ごとの倍率をかけて戻す
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    let at = 4 + n;
    return head.map((l) => {
      const per = l.i * l.kh * l.kw, q = new Int8Array(buf, at, l.o * per), w = new Float32Array(l.o * per);
      at += l.o * per;
      for (let o = 0; o < l.o; o++) for (let k = 0; k < per; k++) w[o * per + k] = q[o * per + k] * l.s[o];
      return { ...l, w };
    });
  }
  function conv(x, l) { // x: { c, h, w, d }
    const h = x.h + 2 * l.ph - l.kh + 1, w = x.w, out = new Float32Array(l.o * h * w);
    for (let o = 0; o < l.o; o++) {
      const O = o * h * w;
      out.fill(l.b[o], O, O + h * w);
      for (let i = 0; i < l.i; i++) for (let a = 0; a < l.kh; a++) for (let b = 0; b < l.kw; b++) {
        const k = l.w[((o * l.i + i) * l.kh + a) * l.kw + b];
        if (!k) continue;
        const dx = b - l.pw, from = Math.max(0, -dx), to = Math.min(w, w - dx);
        for (let y = Math.max(0, l.ph - a); y < h && y + a - l.ph < x.h; y++) {
          let p = O + y * w + from, q = (i * x.h + y + a - l.ph) * w + from + dx;
          for (let n = to - from; n > 0; n--) out[p++] += k * x.d[q++];
        }
      }
      if (l.relu) for (let p = O; p < O + h * w; p++) if (out[p] < 0) out[p] = 0;
    }
    return { c: l.o, h, w, d: out };
  }
  function pool(x, ph, pw) {
    const h = Math.floor(x.h / ph), w = Math.floor(x.w / pw), d = new Float32Array(x.c * h * w);
    for (let c = 0; c < x.c; c++) for (let y = 0; y < h; y++) for (let k = 0; k < w; k++) {
      let m = -Infinity;
      for (let a = 0; a < ph; a++) for (let b = 0; b < pw; b++) m = Math.max(m, x.d[(c * x.h + y * ph + a) * x.w + k * pw + b]);
      d[(c * h + y) * w + k] = m;
    }
    return { c: x.c, h, w, d };
  }
  const plus = (a, b) => { for (let i = 0; i < a.d.length; i++) a.d[i] += b.d[i]; return a; };
  function run(M, img) { // img: { w, d }（高さ40、0=紙 1=インク） → 時間ごとの27個の対数確率（0番は空白）
    const [a, b, c, d, e, f, g, h, o] = M;
    let x = pool(conv({ c: 1, h: H, w: img.w, d: img.d }, a), 2, 2);
    x = pool(conv(x, b), 2, 2); x = conv(x, c); x = pool(conv(x, d), 2, 1); x = conv(x, e); x = conv(x, f);
    x = plus(x, conv(x, g)); x = plus(x, conv(x, h)); x = conv(x, o);
    const lp = [];
    for (let t = 0; t < x.w; t++) {
      const r = new Float64Array(27); let m = -Infinity, s = 0;
      for (let k = 0; k < 27; k++) m = Math.max(m, r[k] = x.d[k * x.w + t]);
      for (let k = 0; k < 27; k++) s += Math.exp(r[k] - m);
      for (let k = 0; k < 27; k++) r[k] -= m + Math.log(s);
      lp.push(r);
    }
    return lp;
  }
  function crop(canvas) { // 字のまわりだけを切り出して、高さ40にそろえる
    const W = canvas.width, Hc = canvas.height, px = canvas.getContext('2d').getImageData(0, 0, W, Hc).data, ink = (x, y) => Math.min(1, Math.max(0, (255 - px[(y * W + x) * 4]) / 228));
    let x0 = W, x1 = -1, y0 = Hc, y1 = -1;
    for (let y = 0; y < Hc; y++) for (let x = 0; x < W; x++) if (ink(x, y) > 0.4) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return null;
    const bw = x1 - x0 + 1, bh = Math.max(y1 - y0 + 1, bw / 15), s = bh / H, w = Math.ceil(bw / s), full = Math.ceil((w + 8) / 4) * 4, d = new Float32Array(full * H), top = y1 + 1 - bh;
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { // 縮めるときは、重なる点の平均をとる
      const ya = top + y * s, yb = ya + s, xa = x0 + x * s, xb = Math.min(xa + s, W);
      let v = 0, n = 0;
      for (let j = Math.max(0, Math.floor(ya)); j < yb && j < Hc; j++) { const hy = Math.min(j + 1, yb) - Math.max(j, ya); for (let i = Math.floor(xa); i < xb; i++) v += hy * (Math.min(i + 1, xb) - Math.max(i, xa)) * ink(i, j); }
      n = s * s; d[y * full + x + 4] = v / n;
    }
    return { w: full, d };
  }
  const FLOOR = 1e-12; // 1か所だけの極端な自信のなさで、全体が決まらないようにする
  function soften(lp) { const p = new Float64Array(lp.length * 27); lp.forEach((r, t) => { for (let k = 0; k < 27; k++) p[t * 27 + k] = Math.exp(r[k]) + FLOOR; }); return p; }
  const A = new Float64Array(80), K = new Uint8Array(80);
  function score(p, word) { // word と書いてある確からしさの対数（CTC の前向き計算。桁落ちしないよう、1歩ごとに割り戻す）
    const S = word.length * 2 + 1, T = p.length / 27;
    for (let s = 0; s < S; s++) { K[s] = s & 1 ? word.charCodeAt(s >> 1) - 96 : 0; A[s] = 0; }
    A[0] = p[0]; if (S > 1) A[1] = p[K[1]];
    let log = 0;
    for (let t = 1; t < T; t++) {
      let sum = 0;
      for (let s = S - 1; s >= 0; s--) { // 後ろから書きかえれば、1つの配列で足りる
        let v = A[s];
        if (s) v += A[s - 1];
        if (s > 2 && s & 1 && K[s] !== K[s - 2]) v += A[s - 2];
        sum += A[s] = v * p[t * 27 + K[s]];
      }
      if (!sum) return -Infinity;
      log += Math.log(sum);
      for (let s = 0; s < S; s++) A[s] /= sum;
    }
    return log + Math.log(A[S - 1] + (S > 1 ? A[S - 2] : 0));
  }
  function greedy(lp) { let out = '', prev = 0; for (const r of lp) { let k = 0; for (let i = 1; i < 27; i++) if (r[i] > r[k]) k = i; if (k && k !== prev) out += AZ[k - 1]; prev = k; } return out; }
  function near(word) { // 1文字ちがいのつづり（書きかえ・抜け・余分・入れかわり）
    const o = new Set();
    for (let i = 0; i <= word.length; i++) {
      const a = word.slice(0, i), b = word.slice(i);
      for (const c of AZ) { o.add(a + c + b); if (b) o.add(a + c + b.slice(1)); }
      if (b) o.add(a + b.slice(1));
      if (b.length > 1) o.add(a + b[1] + b[0] + b.slice(2));
    }
    o.delete(word); o.delete('');
    return [...o];
  }
  function compare(lp, word) { // margin が大きいほど、ほかのつづりではなく word らしい
    const p = soften(lp), me = score(p, word), read = greedy(lp);
    let best = -Infinity, text = read;
    for (const w of new Set([...near(word), ...(read && read !== word ? [read, ...near(read)] : [])])) { if (w === word) continue; const s = score(p, w); if (s > best) { best = s; text = w; } }
    return { margin: me - best, text: me > best ? word : text, fit: me / lp.length };
  }
  const YES = 0.5, NO = -8; // この間なら「わからない」として人に聞く。学習に使っていない字600語で決めた（まちがいを○にするのは約0.5%）
  const verdict = (r) => (r.margin > YES ? true : r.margin < NO ? false : null);
  async function read(canvas, word) {
    const img = crop(canvas);
    if (!img) return null;
    const r = compare(run(await load(), img), word);
    return { ...r, ok: verdict(r) };
  }
  return { read, load, parse, run, compare, crop, greedy, verdict };
})();
