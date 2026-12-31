// 「ハチの巣ぼうけん」のステージ・敵・そうびのデータ。1ステージ = [絵, 場所, 敵, そうびの絵, そうび, 背景の色, 単語]
const STAGES = [
  ['🌼', ['花畑', 'Flower field'], ['イモムシ', 'Caterpillar'], '🗡️', ['針の剣', 'Stinger sword'], '#2f7d4f', 'cake rake bake lake make tape cape game name same'],
  ['🌿', ['野原', 'Meadow'], ['バッタ', 'Grasshopper'], '🛡️', ['木の盾', 'Wooden shield'], '#4b7a1f', 'boy girl home food water drink sleep fruit meal habit'],
  ['💧', ['小川', 'Stream'], ['アメンボ', 'Water strider'], '👢', ['はやい くつ', 'Fast boots'], '#1f6f94', 'wash brush have face comb pack clean dirty late early'],
  ['🌳', ['森', 'Forest'], ['カブトムシ', 'Rhino beetle'], '🪖', ['かぶと', 'Helmet'], '#2b5d3a', 'beak eyes ears head legs tail claws paws trunk mouth'],
  ['🍃', ['しげみ', 'Bushes'], ['カマキリ', 'Mantis'], '🧤', ['力の手ぶくろ', 'Power gloves'], '#3b6b2a', 'bark climb crawl dive jump swim snack slither night daily'],
  ['🍎', ['果樹園', 'Orchard'], ['コガネムシ', 'Gold beetle'], '🧣', ['赤いマント', 'Red cape'], '#94442a', 'father mother brother sister grandfather grandmother shower healthy morning finally'],
  ['🏞️', ['湖', 'Lakeside'], ['トンボ', 'Dragonfly'], '🧭', ['方位磁石', 'Compass'], '#205f86', 'exercise protein breakfast afternoon wire fire pipe hide cure brave'],
  ['⛰️', ['丘', 'Hill'], ['アリ', 'Ant'], '🔦', ['ひかる ランプ', 'Bright lamp'], '#80502a', 'first next then soon later here think light family friend'],
  ['🕳️', ['どうくつ', 'Cave'], ['クモ', 'Spider'], '🏹', ['ハチミツの弓', 'Honey bow'], '#4a3c72', 'story title watch uncle proud people around behind shadow bright'],
  ['🗻', ['高い山', 'High mountain'], ['クワガタ', 'Stag beetle'], '🥾', ['山のぼりの くつ', 'Climbing shoes'], '#4d5a78', 'scrub teacher sibling grumpy thirsty tonight nearby record country circuit'],
  ['🏜️', ['さばく', 'Desert'], ['サソリ', 'Scorpion'], '💧', ['ふしぎな水', 'Magic water'], '#96591c', 'journal setting birthday tomorrow yesterday sometimes awesome weekly question'],
  ['☁️', ['雲の上', 'Above the clouds'], ['大きなガ', 'Giant moth'], '🪽', ['金の羽', 'Golden wings'], '#4668a8', 'brought bought character sentence discover explore thorax abdomen curious'],
  ['🏰', ['城の門', 'Castle gate'], ['スズメバチ', 'Hornet'], '🏅', ['勇者のメダル', 'Hero medal'], '#6b2f6e', 'beautiful delicious nervous electricity investigate capitalization exhausted disappointed patiently'],
  ['👑', ['女王バチの城', "Queen Bee's castle"], ['もじくい大王', 'King Letter-Eater'], '👑', ['女王バチのかんむり', "Queen Bee's crown"], '#5b1f52', ''],
].map(([icon, place, foe, gear, gearName, color, words], i) => ({ i, icon, place, foe, gear, gearName, color, words: words.split(' ').filter(Boolean) }));

// 敵の絵（0〜13）。viewBox は 0 0 200 180。こわくない、いたずらっ子の顔にする
const FOES = (() => {
  const K = '#2b1a10';
  const eye = (x, y, r = 13) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x - r * 0.25}" cy="${y + r * 0.1}" r="${r * 0.5}" fill="${K}"/>`;
  // 左を向いて、にやりと笑う顔。b はまゆ毛
  const face = (x, y, g = 17, r = 13) => `${eye(x - g, y, r)}${eye(x + g, y, r)}<path d="M${x - g - r} ${y - r - 5}l${r * 1.5} ${r * 0.5}M${x + g + r} ${y - r - 5}l${-r * 1.5} ${r * 0.5}" stroke="${K}" stroke-width="4.5" stroke-linecap="round"/><path d="M${x - 15} ${y + r + 8}q15 13 30 0" fill="none" stroke="${K}" stroke-width="4.5" stroke-linecap="round"/><path d="M${x - 8} ${y + r + 12}l4 8 4-6z" fill="#fff"/>`;
  const line = (d, w = 7, c = K, f = 'none') => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const oval = (x, y, a, b, c, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" ${more}/>`;
  const feelers = (x, y) => `${line(`M${x - 10} ${y}q-6-26-24-30M${x + 10} ${y}q6-26 24-30`, 5)}${oval(x - 35, y - 31, 6, 6, K)}${oval(x + 35, y - 31, 6, 6, K)}`;
  return [
    `${[[172, 132, 22], [144, 124, 25], [112, 128, 27]].map(([x, y, r], i) => `${line(`M${x - 6} ${y + r - 4}v14M${x + 8} ${y + r - 4}v14`, 6, '#3f6b1d')}${oval(x, y, r, r, i % 2 ? '#a6d64a' : '#8bc53f')}`).join('')}${feelers(68, 66)}${oval(68, 104, 44, 42, '#9fd147')}${oval(38, 118, 8, 6, '#f28b82')}${oval(98, 118, 8, 6, '#f28b82')}${face(68, 96)}`,
    `${line('M128 120 158 50 182 156M112 130l-6 30M84 132l-10 28', 9, '#4d7f1c')}${oval(116, 112, 62, 25, '#7cb83a', 'transform="rotate(-8 116 112)"')}${line('M96 98q44-12 78-2', 5, '#4d7f1c')}${feelers(58, 62)}${oval(58, 96, 38, 36, '#8fca48')}${face(58, 90, 15, 12)}`,
    `<path d="M6 154q20-10 40 0t40 0 40 0 40 0 30 0" fill="none" stroke="#8fd3ef" stroke-width="7" stroke-linecap="round"/>${line('M88 104 24 74 10 148M100 112 60 150M128 104l48-32 16 74M118 112l32 38', 6, '#25465a')}${oval(118, 102, 58, 16, '#3f7f9c')}${oval(66, 88, 34, 31, '#57a3c4')}${face(66, 82, 14, 11)}`,
    `${line('M70 140l-16 24M104 148v20M138 140l18 24', 9, '#3a2010')}${oval(108, 106, 66, 50, '#8a4b20')}${line('M112 58v96', 5, '#5e3012')}${oval(134, 84, 16, 9, '#b9753f', 'transform="rotate(24 134 84)"')}${line('M62 72Q40 44 46 18M46 18l-20-12M46 18l20-14', 13, '#5e3012')}${oval(66, 104, 42, 38, '#75401b')}${face(66, 98)}`,
    `${line('M124 124l-10 40M146 124l16 40M162 112l24 40', 7, '#3f7a24')}${oval(138, 104, 54, 22, '#7fc24a', 'transform="rotate(-16 138 104)"')}${line('M94 104 52 128 20 92M104 112 76 152 38 144', 9, '#5fa336')}${line('M20 92l-12 26M38 144l-26 8', 7, '#d9e7c4')}<path d="M36 48q42-26 84 0-4 48-42 58-38-10-42-58z" fill="#90d157"/>${line('M60 38 44 8M96 38l16-30', 5, '#3f7a24')}${face(78, 64, 20, 13)}`,
    `${line('M60 140l-16 22M100 150v18M140 140l16 22', 8, '#5b3b05')}${oval(108, 100, 66, 56, '#e3a81c')}${line('M118 46v106', 5, '#a87507')}<path d="M130 66q26 10 28 40" fill="none" stroke="#fff3b8" stroke-width="9" stroke-linecap="round"/>${feelers(66, 72)}${oval(66, 106, 42, 39, '#c98d10')}${face(66, 100)}`,
    `${oval(128, 58, 58, 15, '#d5f0ff', 'transform="rotate(-24 128 58)" opacity=".9"')}${oval(140, 84, 56, 13, '#bfe6fb', 'transform="rotate(-6 140 84)" opacity=".9"')}${line('M92 108Q140 116 188 142', 17, '#2f7fb5')}${line('M120 104l-5 20M146 110l-5 20M168 122l-6 18', 5, '#9fd8f5')}${oval(66, 102, 42, 38, '#3b95cf')}${eye(44, 86, 19)}${eye(86, 86, 19)}${line('M50 120q16 13 32 0', 4.5)}${line('M24 62l24 8M106 62l-24 8', 4.5)}`,
    `${line('M96 116 82 160M116 116l6 44M134 112l22 44', 7, '#4a1a12')}${oval(158, 98, 34, 28, '#a63c26')}${oval(116, 102, 22, 18, '#8d2f1d')}${feelers(66, 64)}${oval(66, 98, 43, 39, '#b9472e')}${face(66, 92)}${line('M46 134l-12 12M86 134l12 12', 6, '#4a1a12')}`,
    `${line('M100 0v44', 3, '#e5dcf5')}${line('M62 92 24 58 10 92M58 108 16 112 6 146M64 124 34 146 30 172M138 92l38-34 14 34M142 108l42 4 10 34M136 124l30 22 4 26', 7, '#2d2146')}${oval(100, 102, 54, 50, '#6d53a3')}${oval(100, 62, 14, 8, '#8a70c0')}${face(100, 98, 20, 14)}${eye(70, 74, 6)}${eye(130, 74, 6)}`,
    `${line('M78 140l-14 24M110 148v20M144 138l18 24', 9, '#1e2430')}${oval(116, 106, 60, 48, '#38445c')}${line('M120 60v92', 5, '#1e2430')}${line('M46 78Q14 52 34 14q8 16 22 20M88 76q26-28 6-62-8 16-20 20', 12, '#20283a')}${oval(68, 104, 42, 38, '#46556f')}${face(68, 98)}`,
    `${line('M138 118q52-6 44-52-6-32-42-30', 17, '#c0692a')}${line('M140 36l-18-8 6 22z', 7, '#7c3a10', '#7c3a10')}${line('M84 136l-8 26M108 138v26M132 134l12 26', 7, '#7c3a10')}${oval(108, 116, 48, 27, '#d47c36')}${line('M48 122 22 138M88 126 70 154', 8, '#c0692a')}${oval(16, 146, 14, 11, '#c0692a')}${oval(64, 160, 14, 11, '#c0692a')}${oval(68, 88, 40, 36, '#e08d45')}${face(68, 82, 16, 12)}`,
    `<path d="M92 96Q40 6 12 34t50 82zM108 96Q160 6 188 34t-50 82z" fill="#b48ad6"/><path d="M90 108Q40 120 48 158t50-34zM110 108q50 12 42 50t-50-34z" fill="#9168ba"/>${oval(42, 56, 14, 14, '#ffe08a')}${oval(158, 56, 14, 14, '#ffe08a')}${oval(42, 56, 6, 6, K)}${oval(158, 56, 6, 6, K)}${feelers(100, 58)}${oval(100, 122, 22, 40, '#7a5a9c')}${oval(100, 88, 36, 32, '#d9c2ec')}${face(100, 82, 14, 11)}`,
    `${oval(110, 46, 22, 44, '#fff', 'transform="rotate(28 110 46)" opacity=".85"')}${oval(140, 52, 20, 42, '#e8f6ff', 'transform="rotate(48 140 52)" opacity=".85"')}${oval(134, 114, 50, 34, '#f0912a', 'transform="rotate(12 134 114)"')}${line('M118 84l-8 54M144 88l-9 60', 13)}<path d="M178 122l22 14-26 6z" fill="${K}"/>${line('M96 140 44 164', 7, '#8a7566')}<path d="M44 164l-28 10 8-24z" fill="#cfd6de"/>${feelers(66, 60)}${oval(66, 98, 42, 39, '#f5a63d')}${face(66, 92)}`,
    `<path d="M22 164Q10 60 100 52q90 8 78 112-13 12-26 0-13 12-26 0-13 12-26 0-13 12-26 0-13 12-26 0-13 12-26 0z" fill="#7b3fa0"/><path d="M58 58V14l22 20 20-28 20 28 22-20v44q-42-14-84 0z" fill="#ffc526" stroke="#b87f00" stroke-width="4" stroke-linejoin="round"/>${oval(100, 42, 7, 7, '#dc2f74')}${eye(72, 92, 18)}${eye(128, 92, 18)}${line('M46 66l34 10M154 66l-34 10', 7)}<path d="M54 120q46 14 92 0-6 38-46 38t-46-38z" fill="${K}"/><path d="M66 125l7 13 9-10zM118 128l9 10 7-13z" fill="#fff"/><g fill="#ffd663" font-family="Futura,sans-serif" font-weight="700" font-size="20" text-anchor="middle"><text x="84" y="150">a</text><text x="102" y="152">b</text><text x="119" y="149">c</text></g>`,
  ];
})();
if (typeof module !== 'undefined') module.exports = { STAGES, FOES };
