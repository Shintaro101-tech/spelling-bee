// 表示の言語。日本語と英語はコードの中に、ほかの言語は i18n.js にある
const LANGS = [ // [記号, 選ぶときの名前, html の lang]
  ['ja', '日本語'], ['en', 'English'], ['zh', '普通话（简体）', 'zh-CN'], ['yue', '粵語（繁體）', 'zh-HK'], ['ko', '한국어'],
  ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['pt', 'Português'], ['cs', 'Čeština'], ['ru', 'Русский'],
  ['ar', 'العربية'], ['he', 'עברית'], ['hi', 'हिन्दी'], ['ta', 'தமிழ்'], ['ms', 'Bahasa Melayu'], ['fil', 'Filipino'], ['fj', 'Vosa Vakaviti'],
];
const RTL = ['ar', 'he']; // 右から左に読む言語
let LANG = (() => {
  const ok = (v) => LANGS.some((l) => l[0] === v);
  try { const v = localStorage.getItem('bee.lang'); if (ok(v)) return v; } catch {}
  for (const n of navigator.languages || [navigator.language || '']) { // 端末の言語に合わせる
    const v = /^(yue|zh.*-(hk|mo))/i.test(n) ? 'yue' : n.toLowerCase().split('-')[0].replace(/^iw$/, 'he').replace(/^tl$/, 'fil');
    if (ok(v)) return v;
  }
  return 'en';
})();
const PACK = Object.fromEntries(COLS.map((k, i) => [k, { ui: new Map(UI.map((r) => [r[0], r[i + 1]])), mean: new Map(MEANS.map((r) => [r[0], r[i + 1]])) }]));
const SLOTS = UI.filter((r) => r[0].includes('{0}')).sort((a, b) => b[0].length - a[0].length).map(([en]) => [en, new RegExp(`^${en.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+)')}$`)]);
// L('日本語', 'English') は、いま選んでいる言語の文を返す。ほかの言語は、英語の文を手がかりに表から引く
function L(ja, en) { return LANG === 'ja' ? ja : LANG === 'en' ? en : Array.isArray(en) ? en.map(tr) : tr(en); }
function tr(en) {
  const { ui } = PACK[LANG];
  let out = ui.get(en);
  if (out === undefined) {
    const [key, re] = SLOTS.find(([, r]) => r.test(en)) || [];
    if (!key) return en;
    const v = en.match(re).slice(1);
    out = ui.get(key).replace(/\{(\d)\}/g, (_, k) => (RTL.includes(LANG) && !/^\d+$/.test(v[k]) ? `\u2068${v[k]}\u2069` : v[k])); // 右から左の文でも、名前の並びをくずさない
  }
  return LANG === 'fr' ? out.replace(/ ([!?:;»])/g, '\u00a0$1') : out;
}
const iso = (s) => (RTL.includes(LANG) ? `\u2068${s}\u2069` : s); // 右から左の文の中で、区切りごとの並びを保つ
// 単語の意味。英語では、やさしい英語の説明
const mean = (x) => (LANG === 'ja' ? x.ja : LANG === 'en' ? DEFS[x.w] || '' : PACK[LANG].mean.get(x.w) || '');
// 親機から届いた意味（日本語と英語）を、この端末の言語にする
function meanOf(v) {
  if (!v.en) return '';
  if (LANG === 'ja') return v.ja;
  return mean({ w: Object.keys(DEFS).find((w) => DEFS[w] === v.en) }) || v.en;
}
// 名前を付けていない人の「プレイヤー1」などを、どの言語でも見分ける
const SEATS = ['プレイヤー{0}', ...UI.find((r) => r[0] === 'Player {0}')];
const seatNo = (name) => { for (const s of SEATS) { const [a, b] = s.split('{0}'); if (name.startsWith(a) && name.endsWith(b)) { const n = name.slice(a.length, name.length - b.length); if (/^[1-5]$/.test(n)) return +n; } } return 0; };
const nameWide = () => [...LANGS.find((l) => l[0] === LANG)[1]].reduce((n, c) => n + (c > '\u3000' ? 1.02 : /[\u0900-\u0dff]/.test(c) ? 0.8 : 0.64), 0); // 選んだ名前の幅のめやす（文字の大きさを1とする）
const langButtons = () => `<label class="lang" style="--w:${nameWide().toFixed(1)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-7 6-7 13 0 19M12 2.5c7 6 7 13 0 19"/></svg><select data-langs aria-label="${LANG === 'en' ? 'Language' : `${L('言語', 'Language')} / Language`}">${LANGS.map(([k, t, h]) => `<option value="${k}" lang="${h || k}" ${LANG === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
function setLang(v) {
  if (v) { LANG = v; try { localStorage.setItem('bee.lang', v); } catch {} }
  document.documentElement.lang = LANGS.find((l) => l[0] === LANG)[2] || LANG;
  document.documentElement.dir = RTL.includes(LANG) ? 'rtl' : 'ltr';
  document.title = L('Spelling Bee 練習', 'Spelling Bee Practice');
  document.querySelector('#quit p').textContent = L('とちゅうで やめますか？', 'Stop this game?');
  document.querySelector('#quit-no').textContent = L('つづける', 'Keep playing');
  document.querySelector('#quit-yes').textContent = L('やめる', 'Stop');
  dispatchEvent(new Event('bee-lang'));
}
// 英語表示のときの意味。答えの単語そのものは入れない
const DEFS = Object.fromEntries(`
cake | a sweet dessert, often with candles on top
rake | a tool for gathering fallen leaves
bake | to cook in an oven
lake | a large area of water with land all around it
tape | a sticky strip used to join or fix things
cape | a piece of clothing that hangs from the shoulders
game | something you play for fun, with rules
name | the word people use to call you
same | not different
make | to build or create something
father | your dad
mother | your mom
brother | a boy who has the same parents as you
sister | a girl who has the same parents as you
grandfather | the dad of your mom or dad
grandmother | the mom of your mom or dad
protein | something in meat, eggs and beans that helps your body grow
habit | something you do again and again, often without thinking
food | things that you eat
drink | to swallow something like milk or juice
water | the clear liquid in rivers, rain and the sea
exercise | moving your body to stay strong
sleep | to rest with your eyes closed at night
fruit | sweet things like apples, bananas and grapes
early | before the usual time
late | after the time you should be there
clean | not dirty; to take the dirt away
dirty | covered with mud or dust
girl | a child who will grow up to be a woman
boy | a child who will grow up to be a man
home | the place where you live
healthy | strong and well, not sick
wash | to use soap and water to get rid of dirt
brush | to clean your teeth or tidy your hair with a tool
have | to own or hold something
face | the front of your head, with your eyes, nose and mouth
shower | a way to get clean under falling water
comb | a flat tool with thin teeth for tidying hair
pack | to put things in a bag before a trip
breakfast | the food you eat in the morning
meal | food eaten at one time, such as lunch or dinner
finally | at last, after a long time
morning | the first part of the day
beak | the hard, pointed mouth of a bird
eyes | the two parts of your body that you see with
ears | the two parts of your body that you hear with
head | the top part of your body, above your neck
legs | the parts of your body that you stand and walk on
tail | the part at the back end of an animal that can wag
claws | the sharp, curved nails of an animal
paws | the soft feet of an animal such as a dog
trunk | the long nose of an elephant, or the thick part of a tree
mouth | the part of your face you eat and speak with
bark | the loud sound a dog makes
climb | to go up something using your hands and feet
crawl | to move on your hands and knees
dive | to jump into water with your head first
jump | to push off the ground and go up in the air
slither | to slide along the ground like a snake
swim | to move through water using your arms and legs
snack | a little food you eat between lunch and dinner
afternoon | the part of the day between lunch and evening
night | the dark time when the moon and stars come out
daily | happening every day
wire | a long, thin piece of metal
fire | hot, bright flames
pipe | a tube that carries water or gas
hide | to go where nobody can see you
cure | something that makes a sick person well again
brave | not afraid of danger
scrub | to rub hard to get something clean
first | number one, before all the others
next | coming right after this one
then | after that
family | your parents, your brothers and sisters, and you
sibling | a brother or a sister
friend | someone you like and enjoy playing with
people | more than one person
teacher | someone who helps you learn at school
uncle | the brother of your mom or dad
grumpy | in a bad mood
thirsty | wanting something to drink
curious | wanting to know or learn more
beautiful | very pretty to look at
proud | very pleased with something you did
delicious | tasting very good
soon | in a short time from now
later | at a time after now
tomorrow | the day after today
title | what a book or a movie is called
story | something you read or hear about people and events
here | in this place
watch | to look at something for some time
brought | took something along to a place (past of "bring")
setting | the time and place where a story happens
journal | a book where you write about your day
birthday | the day each year when you turn one year older
bright | full of light, shining strongly
yesterday | the day before today
character | a person or an animal in a story
think | to use your mind
awesome | really great, amazing
tonight | the evening of today
sentence | a group of words that ends with a period
record | the best result ever; to save sound or video
sometimes | not always, but now and then
nearby | close, not far away
around | on every side of something, or in a circle
light | what comes from the sun or a lamp; not heavy
bought | got something by paying money (past of "buy")
thorax | the middle part of an insect's body
abdomen | the belly, or the back part of an insect's body
nervous | worried or a little afraid
electricity | the power that runs lamps, TVs and computers
investigate | to look for clues and find out the truth
capitalization | using big letters like A, B and C where they belong
question | something you ask
exhausted | very, very tired
weekly | happening once every seven days
disappointed | sad because something was not as good as you hoped
patiently | in a calm way, without getting upset while you wait
discover | to find something for the first time
explore | to travel around a new place to learn about it
behind | at the back of something
country | a land with its own people and flag, like Japan or Canada
circuit | a closed path that electric power flows around
shadow | the dark shape you make when you block the sun
`.trim().split('\n').map((l) => l.split(' | ')));
