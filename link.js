// 端末どうしをつなぐ部分（中継サーバーとの通信と、QRコード）。親機と手元の端末の両方が使う
const RELAY = 'wss://spelling-bee-link.pages.dev';
const PLAY_URL = 'https://shintaro101-tech.github.io/spelling-bee/';
const CAN_LINK = /^(shintaro101-tech\.github\.io|localhost|127\.0\.0\.1)$/.test(location.hostname); // 中継サーバーが受け付ける場所だけ

// 切れたら自動でつなぎ直す。on.end は、もうつなぎ直さないとき（理由の番号つき）
function openLink(path, on) {
  let ws = null, tries = 0, retry = 0, beat = 0, late = 0, over = false;
  const stop = () => { clearInterval(beat); clearTimeout(late); clearTimeout(retry); };
  function lost() {
    stop();
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch {} ws = null; }
    if (over) return;
    on.state?.(false);
    retry = setTimeout(dial, Math.min(6000, 400 * 2 ** tries++) * (0.7 + Math.random() * 0.6));
  }
  function dial() {
    stop();
    const s = ws = new WebSocket(RELAY + path);
    late = setTimeout(lost, 8000);
    s.onopen = () => {
      clearTimeout(late); on.state?.(true);
      beat = setInterval(() => { s.send('ping'); clearTimeout(late); late = setTimeout(lost, 6000); }, 15000);
    };
    s.onmessage = (e) => {
      clearTimeout(late); tries = 0;
      if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      on.msg(m);
    };
    s.onclose = (e) => { if (e.code >= 4000 && e.code < 4100 || e.code >= 4400) { over = true; stop(); ws = null; on.end(e.code); } else lost(); };
  }
  const wake = () => { if (!over && !document.hidden && ws?.readyState !== 1 && ws?.readyState !== 0) { tries = 0; dial(); } };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  dial();
  return {
    send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    close() { over = true; stop(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); try { ws?.close(1000); } catch {} ws = null; },
  };
}
const randomKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const session = { get(k) { try { return JSON.parse(sessionStorage.getItem('bee.' + k)); } catch { return null; } }, set(k, v) { try { v == null ? sessionStorage.removeItem('bee.' + k) : sessionStorage.setItem('bee.' + k, JSON.stringify(v)); } catch {} } };

// 手書きの線を描く。線は横幅を1000とした座標で送る
const INK = { w: 1000, h: 560 };
function drawInk(c, lines) {
  const g = c.getContext('2d');
  Object.assign(g, { lineWidth: 15, lineCap: 'round', lineJoin: 'round', strokeStyle: '#1b2a6b' });
  for (const l of lines) {
    g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]);
    g.stroke();
  }
}

// QRコード（バージョン4・誤り訂正L・78文字まで）を SVG で作る
function qrSVG(text) {
  const N = 33, data = new TextEncoder().encode(text);
  if (data.length > 78) throw new Error('qr');
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(data.length, 8); data.forEach((b) => put(b, 8)); put(0, Math.min(4, 640 - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let p = 0xec; bits.length < 640; p ^= 0xec ^ 0x11) put(p, 8);
  const words = Array.from({ length: 80 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  const mul = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = (a << 1) ^ (a & 128 ? 0x11d : 0); } return r; };
  let gen = [1], root = 1; // 生成多項式（次数20）
  for (let i = 0; i < 20; i++) { const n = [...gen, 0]; gen.forEach((c, j) => { n[j + 1] ^= mul(c, root); }); gen = n; root = mul(root, 2); }
  const ecc = Array(20).fill(0);
  for (const w of words) { const f = w ^ ecc.shift(); ecc.push(0); for (let j = 0; j < 20; j++) ecc[j] ^= mul(gen[j + 1], f); }
  for (const w of ecc) put(w, 8);
  const m = Array.from({ length: N }, () => Array(N).fill(null)), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) m[y][x] = v ? 1 : 0; };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(26 + x, 26 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  let rem = 8; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  const fmt = ((8 << 10) | rem) ^ 0x5412, bit = (i) => (fmt >> i) & 1;
  for (let i = 0; i < 6; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(N - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, N - 15 + i, bit(i));
  set(8, N - 8, 1);
  let k = 0;
  for (let r = N - 1; r > 0; r -= 2) {
    if (r === 6) r = 5;
    for (let v = 0; v < N; v++) for (const x of [r, r - 1]) { const y = (r + 1) & 2 ? v : N - 1 - v; if (m[y][x] === null) m[y][x] = (bits[k++] || 0) ^ ((x + y) % 2 === 0 ? 1 : 0); }
  }
  let d = '';
  m.forEach((row, y) => row.forEach((v, x) => { if (v) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg viewBox="0 0 ${N + 8} ${N + 8}" role="img" aria-label="${L('参加用のQRコード', 'QR code to join')}" shape-rendering="crispEdges"><path d="M0 0h${N + 8}v${N + 8}H0z" fill="#fff"/><path d="${d}" fill="#1a100a"/></svg>`;
}
