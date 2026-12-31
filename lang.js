// 表示の言語（日本語・英語）。L('日本語', 'English') は、いま選んでいるほうを返す
let LANG = (() => { try { const v = localStorage.getItem('bee.lang'); if (v === 'ja' || v === 'en') return v; } catch {} return /^ja/i.test(navigator.language || '') ? 'ja' : 'en'; })();
const L = (ja, en) => (LANG === 'ja' ? ja : en);
const mean = (x) => (LANG === 'ja' ? x.ja : DEFS[x.w] || ''); // 単語の意味。英語では、やさしい英語の説明
const langButtons = () => `<div class="lang" role="group" aria-label="Language / 言語">${[['ja', '日本語'], ['en', 'English']].map(([k, t]) => `<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${LANG === k}">${t}</button>`).join('')}</div>`;
function setLang(v) {
  if (v) { LANG = v; try { localStorage.setItem('bee.lang', v); } catch {} }
  document.documentElement.lang = LANG;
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
