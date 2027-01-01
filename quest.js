// ハチの巣ぼうけん：地図・記録・バトルの計算と画面。出題と答え合わせの流れは app.js のものを使う
// 勝ち負け・ハート・敵のHPはためておかず、答えの記録（G.log）から毎回計算する。だから、あとで○×を直しても必ず合う
function makeQuest(api) {
  const { $, app, esc, store, shuffle, ALL, BEE, Party, wait, session } = api;
  const FINAL = 13, GAP = [1, 2, 3]; // 復習は、たおした日から 1日後・3日後・6日後
  const wordOf = (w) => ALL.find((x) => x.w === w), stageOf = (w) => STAGES.findIndex((s) => s.words.includes(w));
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
  const foeSVG = (i, cls = '') => `<svg class="foe ${cls}" viewBox="0 -14 200 194" aria-hidden="true">${FOES[i]}</svg>`;
  const beeSVG = (more = '') => `<svg class="hero" viewBox="-190 -150 350 230" aria-hidden="true"><g transform="translate(-30 0) scale(-1 1)">${BEE}${more}</g></svg>`;
  const CROWN = '<path d="M-150-58l-14-46 26 18 18-30 18 30 26-18-10 46z" fill="#ffd84d" stroke="#b87f00" stroke-width="5" stroke-linejoin="round"/>';

  /* ---------- 記録（名前ごと） ---------- */
  // w: { 単語: { c: 技カード, g: とりもどした, f: 色あせた, s: 復習を終えた回数, d: つぎの復習の日 } }
  const load = (key) => ({ w: {}, clear: {}, days: [], final: 0, story: 0, ...store.get('quest', {})['n:' + key] });
  const save = (key, s) => store.set('quest', { ...store.get('quest', {}), ['n:' + key]: s });
  const stateOf = (s, w) => { const r = s.w[w]; return !r ? 0 : r.f ? 2 : r.g ? (r.s >= 3 ? 4 : 3) : r.c ? 1 : 0; }; // 0まだ 1カード 2色あせた 3金 4王冠
  const isDue = (s, w) => { const r = s.w[w]; return r?.g ? !!r.f || (r.s < 3 && r.d <= today()) : !!s.clear[stageOf(w)]; };
  const team = () => api.names().map((n) => load(api.key(n)));
  const worst = (ss, w) => Math.min(...ss.map((s) => stateOf(s, w)));
  const dueWords = (ss) => ALL.filter((x) => ss.some((s) => isDue(s, x.w)));
  const isOpen = (ss, i) => (i === FINAL ? STAGES.slice(0, FINAL).every((_, k) => ss.some((s) => s.clear[k])) : !i || ss.some((s) => s.clear[i - 1]));
  const isClear = (ss, i) => ss.every((s) => (i === FINAL ? s.final : s.clear[i]));
  const gears = (ss) => STAGES.filter((_, i) => ss.some((s) => (i === FINAL ? s.final : s.clear[i])));
  const tasks = (ss) => { // きょうの3つ：復習・修行・バトル
    const did = (k) => ss.every((s) => s.t?.d === today() && s.t[k]);
    const fresh = STAGES.some((st, i) => i < FINAL && isOpen(ss, i) && st.words.some((w) => !worst(ss, w)));
    return { r: did('r') || !dueWords(ss).length, n: did('n') || !fresh, b: did('b') };
  };
  function apply(before, log, { kind, stage }, end) { // はじめる前の記録に、答えの記録を重ねる
    const s = JSON.parse(JSON.stringify(before)), d = today();
    for (const e of log) {
      const r = s.w[e.w.w] ||= {};
      if (kind === 'drill') { if (e.ok && e.step === 'hint') r.c = 1; }
      else if (e.ok) {
        r.c = 1;
        if (!r.g || r.f) { Object.assign(r, { g: 1, s: 0, d: d + GAP[0] }); delete r.f; }
        else if (r.s < 3 && r.d <= d) { r.s++; r.d = d + (GAP[r.s] || 0); }
      } else if (r.g) { r.f = 1; r.d = d; }
    }
    if (end.done) {
      if (s.t?.d !== d) s.t = { d };
      s.t[{ drill: 'n', review: 'r' }[kind] || 'b'] = 1;
      if (end.win && kind === 'boss') s.clear[stage] ||= d;
      if (end.win && kind === 'final') s.final ||= d;
      if (Object.values(tasks([s])).every(Boolean) && !s.days.includes(d)) s.days.push(d);
    }
    return s;
  }

  /* ---------- バトルの計算 ---------- */
  const G = () => api.G, Q = () => G()?.quest;
  const fight = () => !!Q() && Q().kind !== 'drill';
  const big = () => fight() && (Q().kind === 'boss' || Q().kind === 'final');
  const entries = () => { const g = G(); return [...g.log, ...(g.phase === 'judge' && !g.recorded && !g.healing ? g.panels.map((p) => ({ i: g.i, pi: p.pi, w: g.w, ok: p.ok })) : [])]; };
  const hearts = () => Math.max(0, Q().max - entries().filter((e) => e.ok === false && !e.healed).length);
  const hits = () => entries().filter((e) => e.ok).length;
  const spare = () => Math.max(1, Math.floor(G().queue.length * 0.1)) * G().players.length; // まちがえてもよい数（10問に1つ）
  function combo() { // 全員正解が何問つづいているか
    const es = entries(); let n = 0;
    for (let i = G().i; i >= 0; i--) { const q = es.filter((e) => e.i === i); if (!q.length) { if (i === G().i) continue; break; } if (!q.every((e) => e.ok)) break; n++; }
    return n;
  }
  const level = () => { const c = combo(); return c && c % 5 === 0 ? 3 : c >= 3 ? 2 : 1; };
  const moves = () => ['', L('ハチの一刺し！', 'Bee sting!'), L('必殺技！', 'Special move!'), L('女王バチの一撃！', "Queen Bee's strike!")][level()];
  const done = () => G().i >= G().queue.length;
  const ending = () => { const d = done(); return { done: true, // ハートがなくなって終わっても、きょうのバトルはしたことにする
    win: d && (!fight() || (hearts() > 0 && (!big() || G().log.filter((e) => !e.ok).length <= spare()))) }; };
  const keep = (end = { done: false, win: false }) => {
    const g = G(), keys = g.players.map((p) => api.key(p.name));
    keys.forEach((k, i) => {
      if (keys.indexOf(k) !== i) return;
      const mine = g.log.filter((e) => keys[e.pi] === k), best = new Map(); // 同じ名前の人がいたら記録は1つにまとめ、だれかが正解していれば正解にする
      for (const e of mine) if (!best.has(e.i) || e.ok && !best.get(e.i).ok) best.set(e.i, e);
      save(k, apply(Q().before[i], [...best.values()], Q(), end));
    });
  };

  function queue(spec, ss, n) {
    const who = [...Array(n).keys()], st = STAGES[spec.stage], item = (w, step) => ({ w: wordOf(w), who, step });
    if (spec.kind === 'drill') { // 5語ずつ、「見て写す」→「ヒントありで書く」
      let ws = spec.words || st.words.filter((w) => !worst(ss, w));
      if (!ws.length) ws = st.words;
      const out = [];
      for (let i = 0; i < ws.length; i += 5) { const five = ws.slice(i, i + 5); out.push(...five.map((w) => item(w, 'copy')), ...shuffle(five).map((w) => item(w, 'hint'))); }
      return out;
    }
    const weakFirst = (ws) => shuffle(ws).sort((a, b) => (worst(ss, a) > 2) - (worst(ss, b) > 2));
    if (spec.kind === 'zako') return weakFirst(st.words.filter((w) => worst(ss, w))).slice(0, 5).map((w) => item(w));
    if (spec.kind === 'review') return shuffle(dueWords(ss).map((x) => x.w)).slice(0, 10).map((w) => item(w));
    if (spec.kind === 'boss') return shuffle(st.words).map((w) => item(w));
    return shuffle(weakFirst(ALL.map((x) => x.w)).slice(0, 20)).map((w) => item(w));
  }
  function prepare(spec) { // app.js の start から、人が決まったあとに呼ばれる
    const g = G(), before = g.players.map((p) => load(api.key(p.name))), extra = Math.floor(gears(before).length / 4);
    g.quest = { ...spec, before, max: 3 + extra + (g.players.length - 1) * 2 };
    g.queue = queue(spec, before, g.players.length);
    const color = STAGES[spec.stage]?.color || '#3a4f8a';
    document.body.className = fight() ? 'compete quest' : 'train quest';
    fight() ? document.body.style.setProperty('--bg', color) : document.body.style.removeProperty('--bg');
    g.quest.color = fight() ? color : '';
  }
  const limit = () => (!big() || G().healing ? 0 : Math.max(api.cfg.sec, Math.ceil(G().w.w.length / 2) * 5)); // ボス戦だけ時間をはかる。長い単語ほど長く
  const shown = () => { const g = G(), n = g.w.w.length; return g.healing || g.queue[g.i].step === 'copy' ? n : Math.min(n, Math.ceil(n / 3) + g.hint); };
  const letters = () => [...G().w.w].map((c, i) => (i < shown() ? c : '_')).join('');
  const foeNo = () => (Q().kind === 'review' ? stageOf(G().w.w) : Q().stage);

  /* ---------- バトルの画面 ---------- */
  const heartRow = (n, max) => `<span class="hearts ${max > 7 ? 'many' : ''}" role="img" aria-label="${L(`ハート ${n} / ${max}`, `Hearts ${n} / ${max}`)}">${'❤️'.repeat(n)}${'🤍'.repeat(max - n)}</span>`;
  function arenaHTML() {
    const g = G(), judged = g.phase === 'judge' && !g.healing, open = judged && g.panels.some((p) => p.ok === null);
    const hit = judged && !open ? g.panels.filter((p) => p.ok).length : 0, miss = judged && !open && hit < g.panels.length;
    const full = big() ? g.queue.length * g.players.length : g.players.length;
    const now = big() ? full - hits() : full - entries().filter((e) => e.i === g.i && e.ok).length, c = combo();
    const fx = hit ? `hit lv${level()} ${now ? '' : 'ko'}` : miss ? 'ouch' : '';
    const gear = gears(Q().before).slice(-3).map((s) => `<i>${s.gear}</i>`).join('');
    const st = STAGES[foeNo()], name = `${big() ? `${L('ボス', 'Boss')} ` : ''}${esc(L(...st.foe))}`;
    return `<div class="arena ${fx} ${big() ? 'boss' : ''}"><div class="me">${heartRow(hearts(), Q().max)}<div class="body">${beeSVG()}<span class="gear" aria-hidden="true">${gear}</span></div></div>
    <p class="combo">${hit ? `<b>${moves()}</b>` : ''}${c > 1 ? `<span>${L(`${c}コンボ`, `${c} combo`)}</span>` : ''}</p>
    <div class="it"><span class="nm">${name}</span><span class="hp" role="img" aria-label="HP ${now} / ${full}"><i style="--v:${now / full};--was:${(now + hit) / full}"></i></span><div class="body">${foeSVG(foeNo())}</div></div></div>`;
  }
  function stageHTML(clock, SPK, autoHTML) { // バトル中の、問題の部分
    const g = G(), w = g.w, say = (k, t) => `<button data-say="${k}">${SPK}${t}</button>`;
    let info;
    if (g.phase === 'judge') {
      const open = g.panels.some((p) => p.ok === null), miss = g.panels.some((p) => p.ok === false), end = !hearts() || g.i === g.queue.length - 1;
      info = `<p class="answer">${w.w}</p><p class="ja">${esc(mean(w))}</p>${open ? `<p class="ask">${L('○か×をえらんでください', 'Choose ○ or ×')}</p>` : ''}
      <div class="say">${say('spell', L('つづりを聞く', 'Hear the spelling'))}${miss && !open ? `<button class="go" data-heal>❤️ ${L('見ながら書いて回復', 'Copy it to heal')}</button>` : ''}<button class="${miss ? '' : 'go'}" data-next ${open ? 'disabled' : ''}>${end ? L('けっかを見る', 'See results') : L('つぎへ', 'Next')}</button></div>${autoHTML}`;
    } else if (g.phase === 'show') info = `<p class="call">${L('ボードを見せて！', 'Show your board!')}</p><div class="say"><button data-shoot>${L('いまの画面で決める', 'Use what the camera sees now')}</button></div>`;
    else if (g.healing) info = `<p class="call">${L('見ながら書こう', 'Look and copy it')}</p><p class="answer">${w.w}</p>${g.cam ? `<div class="say"><button class="go" data-show>${L('書けた！', 'Done!')}</button></div>` : ''}`;
    else if (g.phase === 'listen') info = `<p class="call">${L('よく聞いて！', 'Listen carefully!')}</p>`;
    else {
      const turn = g.typing && g.panels.length > 1 && g.panels.find((p) => !p.done), name = turn && g.players[turn.pi].name;
      info = `<div class="top">${clock}<p class="call">${name ? esc(L(`${name}の番！`, `${name}, your turn!`)) : L('つづりで攻撃！', 'Attack with the spelling!')}</p></div><div class="say">${say('word', L('聞く', 'Listen'))}${say('slow', L('ゆっくり', 'Slow'))}${g.cam && !g.limit ? `<button class="go" data-show>${L('書けた！', 'Done!')}</button>` : ''}</div>`;
    }
    return `${arenaHTML()}<div class="info">${info}</div>`;
  }
  function heal() { // 見ながら書けたら、その1問でへったハートがもどる
    const g = G();
    if (g.healing) for (const p of g.panels) { const e = g.log.find((x) => x.i === g.i && x.pi === p.pi); if (e) e.healed = p.ok === true; }
  }
  function view(pi) { // 手元の端末に送る分。答えの単語は、写すときだけ入る
    const g = G(), v = { mode: document.body.className, color: Q().color };
    if (fight()) Object.assign(v, { foe: foeNo(), hearts: hearts(), max: Q().max });
    if (g.phase === 'write' && (!fight() || g.healing)) v.copy = letters();
    if (g.phase === 'judge' && !g.healing && fight() && g.panels.every((p) => p.ok !== null)) v.move = g.panels.some((p) => p.ok) ? moves() : '';
    if (g.phase === 'end') v.end = !fight() ? L('修行 おわり！', 'Practice done!') : ending().win ? L('勝った！', 'You won!') : L('もう一回 いどもう！', "Let's try again!");
    return v;
  }

  /* ---------- けっか ---------- */
  function result(again) {
    const g = G(), q = Q(), end = ending(), st = STAGES[q.stage], y = scrollY;
    keep(end);
    const now = g.players.map((p) => load(api.key(p.name))), names = g.players.map((p) => p.name);
    const won = end.win && ((q.kind === 'boss' && q.before.some((s) => !s.clear[q.stage])) || (q.kind === 'final' && q.before.some((s) => !s.final)));
    const stamp = now.some((s, i) => s.days.length > q.before[i].days.length);
    const miss = fight() ? [...g.missed.values()] : [...new Set(g.queue.map((x) => x.w))].filter((x) => !worst(now, x.w));
    const cards = [...new Set(g.queue.map((x) => x.w.w))].filter((w) => worst(now, w) && !worst(q.before, w));
    const title = !fight() ? L('修行 おわり！', 'Practice done!') : end.win ? L('勝った！', 'You won!') : L('あと すこし！', 'So close!');
    const moreHeart = won && Math.floor(gears(now).length / 4) > Math.floor(gears(q.before).length / 4);
    const total = g.queue.length * names.length, canGo = !end.win && fight() && !done() && hearts() > 0;
    const nextUp = q.stage < 0 || q.kind === 'final' ? '' : `<button class="${end.win ? 'go' : ''}" data-stage="${end.win && q.kind === 'boss' ? q.stage + 1 : q.stage}">${end.win && q.kind === 'boss' ? L('つぎの場所へ', 'Next place') : L('この場所にもどる', 'Back to this place')}</button>`;
    app.innerHTML = `<section class="result quest-end"><h1>${title}</h1>
    ${fight() ? `<div class="scene ${end.win ? 'win' : ''}">${beeSVG(q.kind === 'final' && end.win ? CROWN : '')}${foeSVG(q.stage >= 0 ? q.stage : foeNoLast())}</div><p class="big-score">${L(`${hits()} / ${total} 正解`, `${hits()} / ${total} correct`)}</p>` : ''}
    ${!end.win && big() ? `<p class="tell">${L(`あと${Math.max(1, g.log.filter((e) => !e.ok).length + (total - g.log.length) - spare())}つ正解で勝てたよ。おぼえた言葉は、なくなりません。`, `You needed ${Math.max(1, g.log.filter((e) => !e.ok).length + (total - g.log.length) - spare())} more. The words you learned are safe.`)}</p>` : ''}
    ${won && q.kind === 'boss' ? `<div class="prize"><div><i>${st.gear}</i><b>${esc(L(...st.gearName))}</b><span>${L('そうびを手に入れた！', 'New gear!')}</span></div><div>${foeSVG(q.stage)}<b>${esc(L(...st.foe))}</b><span>${L('図鑑カードを手に入れた！', 'New monster card!')}</span></div>${moreHeart ? `<div><i>❤️</i><b>+1</b><span>${L('ハートがふえた！', 'One more heart!')}</span></div>` : ''}</div>` : ''}
    ${q.kind === 'final' && end.win ? certHTML(names) : ''}
    ${cards.length ? `<div><h2>${L('手に入れた技カード', 'New skill cards')}</h2><div class="review">${cards.map(wordCard).join('')}</div></div>` : ''}
    ${stamp ? `<p class="tell stamp">💮 ${L('きょうのスタンプを もらった！', "You got today's stamp!")}</p>` : ''}
    ${miss.length ? `<div><h2>${L('まちがえた単語（おすと音が出ます）', 'Words to practice (tap to hear)')}</h2><div class="review">${miss.map((x) => wordCard(x.w)).join('')}</div></div>` : ''}
    ${api.fixHTML(again)}
    <div class="row center">${canGo ? `<button class="go" data-resume>${L('つづきから たたかう', 'Keep fighting')}</button>` : ''}${miss.length ? `<button class="${end.win || canGo ? '' : 'go'}" data-fight="drill" data-missed>${L('この単語だけ修行する', 'Practice just these words')}</button>` : ''}${!end.win && fight() ? `<button data-fight="${q.kind}">${L('もういちど たたかう', 'Fight again')}</button>` : ''}${nextUp}<button data-map>${L('地図へ', 'Map')}</button></div></section>`;
    if (again) return scrollTo(0, y);
    Sound.music(null); Sound.sfx(end.win && fight() ? 'win' : 'end');
    if (end.win && (won || big())) Party.finale();
    const t = g.tok; wait(3200).then(() => { if (api.alive(t)) Sound.music('home'); });
    scrollTo(0, 0);
  }
  const foeNoLast = () => stageOf(G().queue[0].w.w);
  const wordCard = (w) => { const x = wordOf(w); return `<button data-review="${w}"><strong>${w}</strong>${esc(mean(x))}</button>`; };
  const certHTML = (names) => `<div class="cert"><p>${L('賞状', 'Certificate')}</p><h2>${esc(names.join(L('・', ' & ')))}</h2><svg viewBox="-190 -150 350 230" aria-hidden="true">${BEE}${CROWN}</svg><p>${L('127の言葉をとりもどし、女王バチをすくいました。', 'You won back 127 words and rescued the Queen Bee.')}</p><time>${new Date().toLocaleDateString(document.documentElement.lang, { year: 'numeric', month: 'long', day: 'numeric' })}</time><button data-print>${L('印刷する', 'Print')}</button></div>`;

  /* ---------- 地図 ---------- */
  let screen = null; // いま開いている画面（言葉や人が変わったとき、作り直すため）
  function page(html, color = '') {
    api.leave(); Sound.music('home');
    document.body.className = 'quest'; if (color) document.body.style.setProperty('--bg', color);
    Ruby.setNames(api.names());
    app.innerHTML = html; api.push(); scrollTo(0, 0);
  }
  const bar = (back, label) => `<div class="qbar"><button ${back}>${label}</button><b>${api.names().map(esc).join(L('・', ' & '))}</b>${api.soundButtons()}</div>`;
  function story() {
    page(`<section class="qpage story">${bar('data-setup="quest"', L('もどる', 'Back'))}${foeSVG(FINAL)}<h1>${L('ハチの巣ぼうけん', 'Hive Quest')}</h1>
    <p>${L('文字を食べる虫たちが、ハチの巣から「ことばのハチミツ」をぬすんでいきました。', 'Letter-eating bugs stole the Word Honey from the hive.')}</p>
    <p>${L('13の場所で敵をたおし、127の言葉をとりもどして、女王バチをすくおう！', 'Beat them in 13 places, win back 127 words and rescue the Queen Bee!')}</p>
    <button class="go" data-story>${L('ぼうけんに出発！', 'Start the quest!')}</button></section>`, STAGES[FINAL].color);
  }
  function map() {
    const ss = team();
    if (!ss.some((s) => s.story)) return story();
    const got = ALL.filter((x) => worst(ss, x.w) > 2).length, due = dueWords(ss).length, t = tasks(ss), gs = gears(ss), d = today();
    const cur = STAGES.findIndex((_, i) => isOpen(ss, i) && !isClear(ss, i)), at = cur < 0 ? FINAL : cur;
    const task = (k, icon, text, act) => `<button class="task ${t[k] ? 'ok' : ''}" ${act}><i aria-hidden="true">${t[k] ? '✅' : icon}</i><span>${text}</span></button>`;
    const stamps = Math.min(...ss.map((s) => s.days.length)), week = Array.from({ length: 7 }, (_, i) => d - 6 + i);
    page(`<section class="qpage">${bar('data-home', L('ホームへ', 'Home'))}<h1>${L('ハチの巣ぼうけん', 'Hive Quest')}</h1>
    <div class="honey"><b>${L(`とりもどした言葉 ${got} / 127`, `Words won back: ${got} / 127`)}</b><div class="track"><i style="width:${got / 1.27}%"></i></div></div>
    <div class="daily"><h2>${L('きょうの ぼうけん', "Today's quest")}</h2><div class="tasks">
    ${task('r', '🔄', L(`復習バトル（${due}語）`, `Review battle (${due} words)`), due ? 'data-fight="review"' : 'disabled')}
    ${task('n', '✏️', L('修行で 新しい言葉をおぼえる', 'Practice new words'), `data-stage="${at}"`)}
    ${task('b', '⚔️', L('敵とたたかう', 'Fight the enemies'), `data-stage="${at}"`)}</div>
    <p class="stamps"><b>${L(`スタンプ ${stamps}こ`, `Stamps: ${stamps}`)}</b>${week.map((x) => `<i class="${x === d ? 'now' : ''}">${ss.every((s) => s.days.includes(x)) ? '💮' : ''}</i>`).join('')}</p></div>
    <ol class="map">${STAGES.map((s, i) => { const o = isOpen(ss, i), c = isClear(ss, i), n = s.words.filter((w) => worst(ss, w) > 2).length, fade = s.words.some((w) => worst(ss, w) === 2);
      return `<li class="${c ? 'clear' : ''} ${i === at ? 'here' : ''}"><button data-stage="${i}" style="--sc:${s.color}" ${o ? '' : 'disabled'}><i aria-hidden="true">${o ? s.icon : '🔒'}</i><b>${esc(L(...s.place))}</b><span>${c ? '🏅 ' : ''}${i === FINAL ? '' : `${n} / ${s.words.length}`}${fade ? ' 🥀' : ''}</span></button>${i === at ? beeSVG() : ''}</li>`; }).join('')}</ol>
    <h2>${L('そうび', 'Gear')} ${gs.length} / 14</h2><div class="gears">${STAGES.map((s) => (gs.includes(s) ? `<div><i>${s.gear}</i><b>${esc(L(...s.gearName))}</b></div>` : '<div class="no"><i>？</i></div>')).join('')}</div>
    <h2>${L('敵の図鑑', 'Monster book')} ${gs.length} / 14</h2><div class="gears book">${STAGES.map((s, i) => (gs.includes(s) ? `<div style="--sc:${s.color}">${foeSVG(i)}<b>${esc(L(...s.foe))}</b></div>` : `<div class="no">${foeSVG(i)}<b>？</b></div>`)).join('')}</div>
    ${isClear(ss, FINAL) ? certHTML(api.names()) : ''}</section>`);
    screen = map;
  }
  function stage(i) {
    const ss = team(), s = STAGES[i];
    if (!isOpen(ss, i)) return map();
    const ws = s.words.map((w) => [w, worst(ss, w)]), left = ws.filter((x) => !x[1]).length, todo = i === FINAL ? 'final' : left ? 'drill' : ws.some((x) => x[1] < 3) && !isClear(ss, i) ? 'zako' : 'boss';
    const act = (k, icon, t, sub, off) => `<button class="${k === todo ? 'go' : ''}" data-fight="${k}" data-at="${i}" ${off ? 'disabled' : ''}><i aria-hidden="true">${icon}</i><span><strong>${t}</strong>${sub}</span></button>`;
    page(`<section class="qpage place">${bar('data-map', L('地図へ', 'Map'))}<div class="head">${foeSVG(i)}<div><h1>${s.icon} ${esc(L(...s.place))}</h1><p>${i === FINAL ? L('女王バチが つかまっている！', 'The Queen Bee is locked up here!') : `${isClear(ss, i) ? '🏅 ' : ''}${L('ボス', 'Boss')} ${esc(L(...s.foe))}`}</p></div></div>
    <div class="acts3">${i === FINAL ? act('final', '👑', L('最終決戦', 'Final battle'), L('20問のうち18問 正解で勝ち', 'Get 18 of 20 right to win'))
      : act('drill', '✏️', L('修行', 'Practice'), left ? L(`見て写す → ヒントで書く（のこり${left}語）`, `Copy, then write with hints (${left} left)`) : L('見て写す → ヒントで書く', 'Copy, then write with hints'))
      + act('zako', '⚔️', L('ザコ戦', 'Small battle'), L('聞いて書く。1語で1ぴき たおせる', 'Listen and spell. One word beats one bug'), left === ws.length)
      + act('boss', '👑', L('ボス戦', 'Boss battle'), left ? L('修行がぜんぶ終わると いどめます', 'Finish the practice first') : L(`${ws.length}問のうち${ws.length - 1}問 正解で勝ち`, `Get ${ws.length - 1} of ${ws.length} right to win`), left)}</div>
    ${ws.length ? `<h2>${L('技カード（おすと音が出ます）', 'Skill cards (tap to hear)')}</h2><div class="cards">${ws.map(([w, k]) => (k ? `<button class="s${k}" data-review="${w}"><strong>${w}</strong><span>${['', '', '🥀', '🍯', '👑'][k]}</span></button>` : '<div class="s0">？</div>')).join('')}</div>` : ''}</section>`, s.color);
    screen = () => stage(i);
  }

  function click(b) { // このファイルのボタン。あつかったら true
    const d = b.dataset, has = (k) => k in d;
    if (has('map')) map();
    else if (has('story')) { for (const n of api.names()) { const s = load(api.key(n)); s.story = 1; save(api.key(n), s); } Sound.sfx('start'); map(); }
    else if (has('stage')) stage(+d.stage);
    else if (has('fight')) {
      const g = G(), kind = d.fight, at = has('at') ? +d.at : g?.quest?.stage ?? -1;
      const words = !has('missed') ? null : g.quest.kind === 'drill' ? [...new Set(g.queue.map((x) => x.w.w))].filter((w) => !worst(team(), w)) : [...g.missed.keys()];
      api.begin('quest', { kind, stage: kind === 'review' ? -1 : at, words });
      return true;
    }
    else if (has('print')) print();
    else return false;
    Sound.sfx('tap');
    return true;
  }
  return { map, prepare, fight, big, limit, shown, stageHTML, heal, view, result, keep, click, moves, hearts, level, letters, over: () => fight() && !hearts(), redraw: () => screen?.() };
}
