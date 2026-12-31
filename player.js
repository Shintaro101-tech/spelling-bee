// 手元の端末（リモコン）の画面。親機から届く「いまの場面」を表示し、答えだけを送り返す
function startPlayer(code, Party) {
  const $ = (s) => document.querySelector(s);
  const root = Object.assign(document.createElement('main'), { id: 'play' });
  $('#app').hidden = true; $('#app').innerHTML = '';
  document.body.className = '';
  document.body.insertBefore(root, $('#app'));
  const touch = matchMedia('(any-pointer:coarse)').matches; // タッチ画面だけ入力欄を置いて、画面のキーボードを出す
  let me = { name: '', kind: '' };
  try { me = { ...me, ...JSON.parse(localStorage.getItem('bee.me')) }; } catch {}
  const id = session.get('id') || randomKey(); session.set('id', id);
  let link = null, view = { phase: 'lobby' }, q = -1, lines = [], typed = '', sent = null, endAt = 0, hostOn = true, netOn = false, lastJudge = '', wakeLock = null;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const KINDS = [['type', '⌨️', 'タイピング'], ['ink', '✏️', '手書き']];

  /* ---------- 参加 ---------- */
  function form(note = '') {
    const kind = me.kind || (touch ? 'ink' : 'type');
    root.innerHTML = `<form class="join"><h1>リモコンで参加</h1>${note ? `<p class="warn" role="alert">${note}</p>` : ''}
    <label>親機に出ている番号<input id="j-code" inputmode="numeric" autocomplete="off" maxlength="7" required value="${esc(code)}" placeholder="6けたの数字"></label>
    <label>なまえ<input id="j-name" maxlength="10" autocomplete="off" value="${esc(me.name)}" placeholder="プレイヤー"></label>
    <fieldset><legend>答えかた（あとで変えられます）</legend><div class="kinds">${KINDS.map(([k, e, t]) => `<label><input type="radio" name="kind" value="${k}" ${k === kind ? 'checked' : ''}><span><i aria-hidden="true">${e}</i>${t}</span></label>`).join('')}</div></fieldset>
    <button class="go">参加する</button><button type="button" data-leave>やめる</button></form>`;
  }
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const c = $('#j-code').value.normalize('NFKC').replace(/\D/g, '');
    if (c.length !== 6) return form('番号は6けたです。親機の画面を見て、入れ直してください。');
    code = c;
    me = { name: $('#j-name').value.trim().slice(0, 10), kind: $('input[name=kind]:checked').value };
    try { localStorage.setItem('bee.me', JSON.stringify(me)); } catch {}
    join();
  });
  function join() {
    session.set('joined', code);
    build(); stayAwake();
    link?.close();
    link = openLink(`/room/${code}?role=player&id=${id}`, {
      msg(m) {
        if (m.t === 'host') { hostOn = m.on; if (m.on) hello(); paint(); }
        else if (m.t === 'view') show(m.v);
        else if (m.t === 'up') finish();
        else if (m.t === 'full') end(4429);
      },
      state(on) { netOn = on; paint(); },
      end,
    });
  }
  function end(c) {
    link?.close(); link = null; session.set('joined', null);
    form({ 4001: 'この端末は、別の画面で参加しています。', 4003: '親機から はずされました。', 4404: '部屋が見つかりません。親機の番号を確かめてください。', 4429: '人数がいっぱいです。親機で人数を変えるか、終わるのを待ってください。' }[c] || 'つながりませんでした。もう一度ためしてください。');
  }
  const hello = () => link?.send({ t: 'hello', name: me.name, kind: me.kind });
  async function stayAwake() { try { if (!document.hidden) wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (link) stayAwake(); });

  /* ---------- あそぶ画面 ---------- */
  function build() {
    root.innerHTML = `<section class="remote"><header><b id="r-name"></b><span id="r-no"></span><button data-leave>やめる</button></header>
    <div class="r-top" aria-live="polite"><b id="r-clock" hidden></b><div><p id="r-msg"></p><p id="r-sub"></p></div></div>
    <div class="panel p0" id="r-panel"><div class="seg" role="group" aria-label="答えかた">${KINDS.map(([k, e, t]) => `<button data-kind="${k}">${e} ${t}</button>`).join('')}</div>
    <label class="type"><span class="cells"></span><input type="email" ${touch ? '' : 'hidden disabled'} autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" maxlength="16" aria-label="ここにつづりを打つ"></label>
    <canvas id="r-pad" width="${INK.w}" height="${INK.h}" aria-label="ここに書く"></canvas>
    <div class="acts"><button data-undo>1つ もどす</button><button data-clear>ぜんぶ消す</button><button class="ent" data-send>できた！</button></div></div>
    <div id="r-ans"></div></section>`;
    redraw(); paint();
  }
  const open = () => view.phase === 'write' && !view.done && !sent;
  const answer = () => (me.kind === 'type' ? { kind: 'type', typed } : { kind: 'ink', lines });
  const empty = () => (me.kind === 'type' ? !typed : !lines.length);
  const post = (final) => link?.send({ t: 'ans', q, final, ...answer() });
  function finish() { if (!open() || !root.querySelector('.remote')) return; endStroke(); sent = answer(); post(true); paint(); }
  function show(v) {
    if (!root.querySelector('.remote')) return;
    view = v;
    if (v.phase === 'write') {
      if (v.q !== q) { q = v.q; lines = []; typed = ''; sent = null; stroke = null; redraw(); }
      endAt = v.left == null ? 0 : performance.now() + v.left;
      if (sent && !v.done) link?.send({ t: 'ans', q, final: true, ...sent }); // 届く前に切れていたら、もう一度送る
    }
    if (v.phase !== 'write') { const f = root.querySelector('.type input'); if (f) f.value = ''; }
    paint();
    const j = v.phase === 'judge' ? `${v.no}/${v.q}/${v.ok}` : '';
    if (j !== lastJudge) { lastJudge = j; Party.clear(); if (j && v.ok) Party.correct([v.pi], false); }
    if (v.phase === 'write' && open() && me.kind === 'type') root.querySelector('.type input').focus({ preventScroll: true });
  }
  function paint() {
    if (!root.querySelector('.remote')) return;
    const v = view, on = open(), play = v.phase === 'write' || v.phase === 'listen';
    document.body.className = v.mode || '';
    $('#r-name').textContent = v.name || me.name || 'プレイヤー';
    $('#r-no').textContent = v.no ? `${v.no} / ${v.total}` : '';
    $('#r-panel').className = `panel p${v.pi || 0} k-${me.kind} ${on ? 'on' : 'off'} ${v.phase}`;
    const wait = !netOn ? 'つなぎ直しています…' : !hostOn ? '親機がつながるのを待っています…' : '';
    const text = wait ? [wait, ''] : {
      lobby: ['参加できました！', '親機で「はじめる」を押すのを待っています'],
      listen: ['よく聞いて！', `${v.nth || 1}回目`],
      write: on ? [me.kind === 'type' ? '打って！' : '書いて！', v.ja || ''] : ['できた！', 'みんなを待っています'],
      rest: ['ひとやすみ', 'ほかの人が書き直しています'],
      judge: v.ok === null ? ['はんてい中…', '親機で ○ か × をえらびます'] : v.ok ? ['せいかい！', ''] : ['おしい！', v.word ? '' : 'もういちど書いてみよう'],
      end: [v.title || 'おつかれさま！', `${v.score} / ${v.asked} 問 正解`],
    }[v.phase] || ['', ''];
    $('#r-msg').textContent = text[0]; $('#r-sub').textContent = text[1];
    $('#r-panel').hidden = !(play || v.phase === 'lobby');
    $('#r-ans').innerHTML = v.phase === 'judge' ? `<p class="r-mark ${v.ok ? 'ok' : v.ok === false ? 'ng' : ''}">${v.ok ? '○' : v.ok === false ? '×' : '？'}</p>${v.word ? `<p class="answer">${esc(v.word)}</p><p class="ja">${esc(v.ja || '')}</p>` : ''}` : '';
    root.querySelectorAll('[data-kind]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.kind === me.kind); b.disabled = v.phase === 'write' && !on; });
    const t = root.querySelector('.type'), f = t.querySelector('input'), focus = document.activeElement === f;
    t.querySelector('.cells').style.setProperty('--k', Math.max(typed.length + 1, 6));
    t.querySelector('.cells').innerHTML = !on ? `<em>${v.phase === 'write' ? 'できた！' : 'ここに打ちます'}</em>` : [...typed].map((c) => `<b class="t">${c}</b>`).join('') + (focus || !touch || typed ? '<b class="cur"></b>' : '<em>ここをタップして打つ</em>');
    if (on && f.value !== typed) f.value = typed;
    for (const s of ['[data-undo]', '[data-clear]', '[data-send]']) root.querySelector(s).disabled = !on || empty();
    clock();
  }
  function clock() {
    const c = $('#r-clock');
    if (!c) return;
    c.hidden = !(open() && endAt);
    if (c.hidden) return;
    const s = Math.ceil(Math.max(0, endAt - performance.now()) / 1000);
    if (c.textContent !== String(s)) c.textContent = s;
    c.classList.toggle('soon', s <= 3);
  }
  setInterval(clock, 100);

  /* ---------- タイピング ---------- */
  function setTyped(s) { typed = s.toLowerCase().replace(/[^a-z]/g, '').slice(0, 16); post(false); paint(); }
  root.addEventListener('input', (e) => { if (e.target.matches('.type input')) { if (open()) setTyped(e.target.value); else e.target.value = ''; } });
  for (const n of ['focusin', 'focusout']) root.addEventListener(n, (e) => { if (e.target.matches('.type input')) setTimeout(paint); });
  addEventListener('keydown', (e) => {
    if (!open() || me.kind !== 'type' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter' || e.code === 'Enter') { if (document.activeElement?.matches('button:focus-visible')) return; if (typed && !e.repeat) finish(); return e.preventDefault(); }
    if (e.target.matches?.('.type input')) return; // 入力欄にまかせる
    const key = /^[a-z]$/i.test(e.key) ? e.key : /^Key[A-Z]$/.test(e.code) ? e.code[3] : ''; // e.code も見るので、日本語入力のままでも打てる
    if (e.code === 'Backspace') setTyped(typed.slice(0, -1)); else if (key) { if (!e.repeat) setTyped(typed + key); } else return;
    e.preventDefault();
  });

  /* ---------- 手書き ---------- */
  let stroke = null, pid = null;
  function redraw() { const c = $('#r-pad'); if (!c) return; c.getContext('2d').clearRect(0, 0, c.width, c.height); drawInk(c, lines); }
  root.addEventListener('pointerdown', (e) => {
    if (e.target.id !== 'r-pad' || !open() || e.button || stroke) return;
    e.preventDefault();
    try { e.target.setPointerCapture(e.pointerId); } catch {}
    pid = e.pointerId; stroke = []; lines.push(stroke); move(e);
  });
  function move(e) {
    if (!stroke || e.pointerId !== pid || !open()) return;
    const c = $('#r-pad'), r = c.getBoundingClientRect(), n = stroke.length;
    for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const x = Math.round((p.clientX - r.left) * INK.w / r.width), y = Math.round((p.clientY - r.top) * INK.h / r.height), k = stroke.length;
      if (k && Math.hypot(x - stroke[k - 2], y - stroke[k - 1]) < 4) continue;
      if (k < 1200) stroke.push(x, y);
    }
    if (stroke.length > n) drawInk(c, [stroke.slice(Math.max(0, n - 2))]);
  }
  function endStroke() { if (stroke && !stroke.length) lines.pop(); stroke = null; pid = null; }
  root.addEventListener('pointermove', move);
  for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, (e) => { if (!stroke || e.pointerId !== pid) return; endStroke(); if (open()) { post(false); paint(); } });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('leave' in d) { link?.close(); session.set('joined', null); location.replace(location.pathname); }
    else if ('send' in d) { if (!empty()) finish(); }
    else if ('clear' in d) { lines = []; typed = ''; redraw(); post(false); paint(); }
    else if ('undo' in d) { me.kind === 'type' ? typed = typed.slice(0, -1) : lines.pop(); redraw(); post(false); paint(); }
    else if (d.kind) {
      me.kind = d.kind;
      try { localStorage.setItem('bee.me', JSON.stringify(me)); } catch {}
      hello(); if (open()) post(false); paint();
    }
  });
  if (code && session.get('joined') === code) join(); else form();
}
