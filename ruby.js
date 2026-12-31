// 日本語表示のとき、画面に出た漢字にふりがなを付ける
// {漢字|よみ} の形で、前後のかなも含めて書く（長いものから当てはめるので、読み分けができる）
const Ruby = (() => {
  const BOOK = `{1人|ひとり} {2人|ふたり} {人|にん} ほかの{人|ひと} {何人|なんにん} {人数|にんずう} {人々|ひとびと} {登場人物|とうじょうじんぶつ} {一度|いちど}
{回|かい} {回目|かいめ} {回路|かいろ} {問|もん} {問題数|もんだいすう} {秒|びょう} {語|ご} {番目|ばんめ} {番号|ばんごう} {順番|じゅんばん} {数字|すうじ}
{全問正解|ぜんもんせいかい} {正解|せいかい} {正|ただ}しく {大会|たいかい} {優勝|ゆうしょう} {同点優勝|どうてんゆうしょう} {練習|れんしゅう} {単語|たんご} {例文|れいぶん} {文|ぶん} {文字|もじ} {大文字|おおもじ}
{書|か}い {書|か}き {書|か}く {書|か}け {手書|てが}き {打|う}ち {打|う}っ {打|う}つ {聞|き}い {聞|き}く {見|み}つか {見|み}て {見|み}る {見|み}せ {答|こた}え {読|よ}み{取|と}る {読|よ}み{取|と}り {読|よ}み{取|と}り{中|ちゅう} {読|よ}み{込|こ}み
の{番|ばん}！ {置|お}き {両方|りょうほう} {必要|ひつよう} {何|なに}か {自分|じぶん} の{中|なか} {読|よ}め {出|で}た {完了|かんりょう} {問題|もんだい} {切|き}れ {確認|かくにん} {聞|き}か {一発|いっぱつ} {出|だ}さ {出|だ}す {参加用|さんかよう} {回答|かいとう} {開|ひら}い はんてい{中|ちゅう} かんがえ{中|ちゅう} {見直|みなお}す {直|なお}せ {直|なお}す {直|なお}し {選|えら}んで {送|おく}って {開|ひら}く {開|ひら}かれ {終|お}わる {待|ま}た {待|ま}っ {消|け}す {決|き}める {撮|と}れ {押|お}す {押|お}し {使|つか}って {使用|しよう} {確|たし}かめ {変|か}え {変更|へんこう} {更新|こうしん} {最新|さいしん}
{入|い}れ {出|で}て {出|で}ます {合|あ}って {別|べつ}の {許可|きょか} {準備|じゅんび} {設定|せってい} {通信|つうしん} {中継|ちゅうけい} {部屋|へや} {親機|おやき} {端末|たんまつ} {画面|がめん} {全画面|ぜんがめん} {参加|さんか} {名前|なまえ} {指|ゆび} {緑|みどり}
{絵|え} {音|おと} {効果音|こうかおん} {時間|じかん} {時間内|じかんない} {無制限|むせいげん} {最初|さいしょ} {次|つぎ} {言語|げんご} {日本語|にほんご} {足|た}りな
{落|お}ち{葉|ば} {集|あつ}める {道具|どうぐ} {焼|や}く {湖|みずうみ} {試合|しあい} {同|おな}じ {作|つく}る お{父|とう}さん お{母|かあ}さん {兄|あに} {弟|おとうと} {姉|あね} {妹|いもうと} たんぱく{質|しつ} {習慣|しゅうかん}
{食|た}べ{物|もの} {飲|の}む {飲|の}み{物|もの} {水|みず} {運動|うんどう} {眠|ねむ}る {果物|くだもの} {早|はや}い {早|はや}く {遅|おそ}い {遅|おく}れて {掃除|そうじ} {汚|きたな}い {汚|よご}れた {女|おんな}の{子|こ} {男|おとこ}の{子|こ}
{家|いえ} {家庭|かてい} {家族|かぞく} {健康|けんこう} {体|からだ}に {洗|あら}う {持|も}って {顔|かお} {髪|かみ} {荷造|にづく}り {朝|あさ} {食事|しょくじ} {目|め} {両目|りょうめ} {耳|みみ} {両耳|りょうみみ} {頭|あたま} {脚|あし} {両脚|りょうあし}
{動物|どうぶつ} {足|あし} {鼻|はな} {木|き}の{幹|みき} {口|くち} {登|のぼ}る {飛|と}び{込|こ}む {跳|と}ぶ {泳|およ}ぐ {午後|ごご} {夜|よる} {毎日|まいにち} {毎週|まいしゅう} {針金|はりがね} {電線|でんせん} {電気|でんき} {火|ひ} {管|くだ}
{隠|かく}れる {隠|かく}す {治|なお}す {治療法|ちりょうほう} {勇敢|ゆうかん} {友|とも}だち {先生|せんせい} {不機嫌|ふきげん} {不安|ふあん} {好奇心|こうきしん} {強|つよ}い しんぼう{強|づよ}く {美|うつく}しい {誇|ほこ}らし
{明日|あした} {昨日|きのう} {今夜|こんや} {題名|だいめい} {物語|ものがたり} {腕時計|うでどけい} {過去形|かこけい} {舞台|ぶたい} {日記|にっき} {日誌|にっし} {誕生日|たんじょうび} {明|あか}るい {明|あ}かり {考|かんが}える {記録|きろく} {録音|ろくおん}
{近|ちか}くに {光|ひかり} {軽|かる}い {買|か}った {昆虫|こんちゅう} {胸部|きょうぶ} {腹部|ふくぶ} {緊張|きんちょう} {調査|ちょうさ} {質問|しつもん} {発見|はっけん} {探検|たんけん} {国|くに} {影|かげ}`;
  const words = new Map(); // 出てくる形 → [[文字, よみ], …]
  for (const w of BOOK.split(/\s+/)) {
    const parts = [...w.matchAll(/\{([^|]+)\|([^}]+)\}|([^{]+)/g)].map((m) => (m[3] ? [m[3], ''] : [m[1], m[2]]));
    words.set(parts.map((p) => p[0]).join(''), parts);
  }
  const KANJI = /[々一-龥]/, find = new RegExp([...words.keys()].sort((a, b) => b.length - a.length).join('|'), 'g');
  let names = []; // 遊ぶ人の名前には付けない（読みがわからないため）
  const cut = (s) => { // 文字の並びを、[文字, よみ] の並びにする
    const out = []; let at = 0;
    for (const m of s.matchAll(find)) {
      if (/\d/.test(m[0][0]) && /\d/.test(s[m.index - 1] || '')) { out.push([s.slice(at, m.index + 1), ''], ['人', 'にん']); at = m.index + m[0].length; continue; } // 11人 など
      out.push([s.slice(at, m.index), ''], ...words.get(m[0])); at = m.index + m[0].length;
    }
    out.push([s.slice(at), '']);
    return out.filter((p) => p[0]);
  };
  function put(node) {
    let s = node.data, el = node.parentElement;
    if (!KANJI.test(s) || !el || el.closest('ruby,select,script,style,svg,textarea,title,[data-noruby]')) return;
    const known = names.filter((n) => KANJI.test(n)), box = document.createDocumentFragment();
    const chunks = known.length ? s.split(new RegExp(`(${known.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`)) : [s];
    let any = false;
    for (const c of chunks) for (const [t, y] of known.includes(c) ? [[c, '']] : cut(c)) {
      if (!y) { box.append(t); continue; }
      const r = document.createElement('ruby'), rt = document.createElement('rt');
      rt.dataset.r = y; rt.setAttribute('aria-hidden', 'true'); r.append(t, rt); box.append(r); any = true; // よみは CSS で出す（コピーや読み上げに混ざらない）
    }
    if (!any) return;
    if (/flex|grid/.test(getComputedStyle(el).display)) { const w = document.createElement('r-b'); w.append(box); node.replaceWith(w); } // 並びの中で1つのかたまりのままにする
    else node.replaceWith(box);
  }
  function run(root = document.body) {
    if (LANG !== 'ja' || !root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(put);
  }
  if (typeof document !== 'undefined') new MutationObserver((ms) => { if (LANG === 'ja') for (const m of ms) for (const n of m.addedNodes) n.nodeType === 3 ? n.isConnected && put(n) : n.nodeType === 1 && run(n); }).observe(document.documentElement, { childList: true, subtree: true });
  return { run, cut, KANJI, setNames: (l) => { names = l.filter(Boolean); } };
})();
