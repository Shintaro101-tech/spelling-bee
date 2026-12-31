// 1行 = 単語 | 意味 | 絵（絵文字、または @名前 で下の PICS の絵） | 例文
// 例文には必ず単語をそのままの形で入れる（トレーニングでは空欄にして表示する）
const parse = (text) => text.trim().split('\n').map((line) => {
  const [w, ja, pic, ex] = line.split('|').map((s) => s.trim());
  return { w, ja, pic, ex };
});

const LISTS = {
  G2: parse(`
cake | ケーキ | 🎂 | We ate chocolate cake at the party.
rake | くまで（落ち葉を集める道具） | @rake | Dad uses a rake to gather the leaves.
bake | （オーブンで）焼く | 👩‍🍳🍪 | Let's bake some cookies.
lake | 湖 | 🏞️ | We went fishing on the lake.
tape | テープ | @tape | Please fix the torn paper with tape.
cape | マント、ケープ | @cape | The hero wears a red cape.
game | ゲーム、試合 | 🎮 | This is a fun game to play.
name | 名前 | 📛 | Please write your name on the paper.
same | 同じ | 🍎🟰🍎 | My friend and I have the same shoes.
make | 作る | 🛠️🪑 | I will make a chair out of wood.
father | お父さん | 👨‍👧 | My father reads to me at night.
mother | お母さん | 👩‍👦 | My mother drives me to school.
brother | 兄、弟 | 👦👦 | My little brother likes toy cars.
sister | 姉、妹 | 👧👧 | My big sister plays the piano.
grandfather | おじいさん | 👴 | My grandfather grows tomatoes.
grandmother | おばあさん | 👵 | My grandmother knits warm hats.
protein | たんぱく質 | 🥩🥚🫘 | Meat, eggs and beans have protein.
habit | 習慣 | 🪥📅 | Brushing your teeth is a good habit.
food | 食べ物 | 🍱 | Sushi is my favorite food.
drink | 飲む、飲み物 | 🥤 | I drink milk every morning.
water | 水 | 💧🚰 | Plants need water to grow.
exercise | 運動 | 🏃🏋️ | Running is good exercise.
sleep | 眠る | 😴🛏️ | Children need to sleep nine hours.
fruit | 果物 | 🍓🍌🍇 | Bananas are a kind of fruit.
early | （時間が）早い、早く | 🌅⏰ | I woke up early to see the sunrise.
late | 遅い、遅れて | 🏃💨🏫 | Hurry up, or we will be late for school.
clean | きれいな、掃除する | 🧹✨ | Please clean your room.
dirty | 汚い、汚れた | 👟🟤 | My shoes got dirty in the mud.
girl | 女の子 | 👧 | The girl has long hair.
boy | 男の子 | 👦 | The boy is kicking a ball.
home | 家、家庭 | 🏠 | I go home after school.
healthy | 健康な、体によい | 💪🥦 | Vegetables keep you healthy.
wash | 洗う | 🧼🙌 | Always wash your hands before lunch.
brush | みがく、ブラシ | 🪥🦷 | I brush my teeth twice a day.
have | 持っている | 🤲🎁 | I have two pencils in my bag.
face | 顔 | 🙂 | She has a smile on her face.
shower | シャワー | 🚿 | I take a shower before bed.
comb | くし、（髪を）とかす | @comb | He uses a comb to fix his hair.
pack | 荷造りする | 🧳👕 | I need to pack my bag for the trip.
breakfast | 朝ごはん | 🍳🥞🌅 | I had eggs and toast for breakfast.
meal | 食事 | 🍽️🍝 | Dinner is my favorite meal of the day.
finally | ついに、やっと | 🏁😮‍💨 | We waited for hours, and the bus finally came.
morning | 朝 | 🌅🐓 | The sun rises in the morning.
beak | くちばし | @beak | The bird picked up a seed with its beak.
eyes | 目（両目） | 👀 | Close your eyes and count to ten.
ears | 耳（両耳） | 👂👂 | Rabbits have long ears.
head | 頭 | @head | He wears a hat on his head.
legs | 脚（両脚） | @legs | A spider has eight legs.
tail | しっぽ | @tail | The dog is wagging its tail.
claws | （動物の）つめ | @claws | The cat has sharp claws.
paws | （動物の）足 | 🐾 | The puppy has muddy paws.
trunk | ゾウの鼻、木の幹 | @trunk | The elephant sprayed water from its trunk.
mouth | 口 | 👄 | Open your mouth and say ah.
bark | ほえる | 🐕🗯️ | Dogs bark at strangers.
climb | 登る | 🧗 | Monkeys can climb tall trees.
crawl | はう | 👶➡️ | Babies crawl before they can walk.
dive | 飛び込む、もぐる | 🤿🌊 | Penguins dive into the sea to catch fish.
jump | 跳ぶ | 🦘 | Kangaroos can jump very far.
slither | （ヘビが）するするはう | 🐍 | Snakes slither through the grass.
swim | 泳ぐ | 🏊 | I can swim across the pool.
snack | おやつ | 🍿🥨 | I ate popcorn as a snack.
afternoon | 午後 | 🕒☀️ | We play outside in the afternoon.
night | 夜 | 🌙🌃 | The stars come out at night.
daily | 毎日の | 📅🔁 | Reading is part of my daily routine.
`),
  G3: parse(`
wire | 針金、電線 | @wire | The lamp has a long copper wire.
fire | 火 | 🔥 | We sat around the fire and sang songs.
pipe | 管、パイプ | @pipe | Water flows through the pipe.
hide | 隠れる、隠す | 🙈📦 | Let's hide behind the door.
cure | 治す、治療法 | 💊🤒➡️😊 | Doctors found a cure for the sickness.
brave | 勇敢な | 🦸🦁 | The brave knight fought the dragon.
scrub | ごしごし洗う | 🧽🫧 | You must scrub the pot to get it clean.
first | 最初の、1番目の | 🥇 | She won first place in the race.
next | 次の | ⏭️ | Who is next in line?
then | それから、そのとき | 🍽️➡️🪥 | Eat your dinner, and then brush your teeth.
family | 家族 | 👨‍👩‍👧‍👦 | There are five people in my family.
sibling | きょうだい | 👧👦 | A brother or a sister is a sibling.
friend | 友だち | 🧑‍🤝‍🧑 | My best friend lives next door.
people | 人々 | 👥👥 | Many people came to the concert.
teacher | 先生 | 👩‍🏫 | Our teacher reads us a story.
uncle | おじさん | @uncle | My uncle is my mother's brother.
grumpy | 不機嫌な | 😠 | He is grumpy when he is tired.
thirsty | のどがかわいた | 🥵🥤 | I was thirsty after the long run.
curious | 好奇心の強い | 🧐🔍 | The curious cat looked inside the box.
beautiful | 美しい | 🌹🦋 | What a beautiful sunset!
proud | 誇らしい | 😤🏅 | I am proud of my drawing.
delicious | とてもおいしい | 😋🍕 | This pizza is delicious.
soon | もうすぐ | ⏳🎬 | The movie will start soon.
later | あとで | 🕐➡️🕔 | I will do it later, not now.
tomorrow | 明日 | 📅➡️ | Today is Friday, so tomorrow is Saturday.
title | 題名 | @title | What is the title of that book?
story | 物語 | 📖🐉 | Grandpa told us a funny story.
here | ここ | 📍 | Please come here and sit down.
watch | （じっと）見る、腕時計 | 📺👀 | We watch cartoons on Sunday.
brought | 持ってきた（bringの過去形） | 🎁🚶 | She brought a gift to the party.
setting | （物語の）舞台、設定 | 🏰🌲 | The setting of the story is an old castle.
journal | 日記、日誌 | 📔✏️ | I write in my journal every night.
birthday | 誕生日 | 🎂🎈 | My birthday is in July.
bright | 明るい | ☀️😎 | The sun is very bright today.
yesterday | 昨日 | ⬅️📅 | It rained yesterday, but today is sunny.
character | 登場人物 | 🧙🧚🦸 | My favorite character in the book is the wizard.
think | 考える | 🤔💭 | I need to think about the answer.
awesome | すばらしい、すごい | 🤩👍 | That roller coaster was awesome!
tonight | 今夜 | 🌙🏠 | We will see the moon tonight.
afternoon | 午後 | 🕒☀️ | We play outside in the afternoon.
sentence | 文 | @sentence | A sentence begins with a capital letter.
record | 記録、録音する | 🏆⏱️ | She broke the world record for running.
sometimes | ときどき | ☀️☔☀️ | I sometimes walk to school.
nearby | 近くに | 🏠🌳🏪 | There is a park nearby.
around | まわりに、ぐるっと | 🌍🔄 | The Earth moves around the sun.
light | 光、明かり、軽い | 💡 | Turn on the light, please.
bought | 買った（buyの過去形） | 🛍️💴 | Mom bought a new coat at the store.
thorax | （昆虫の）胸部 | @thorax | An insect's legs are attached to its thorax.
abdomen | 腹部 | @abdomen | The abdomen is the back part of an insect.
nervous | 緊張した、不安な | 😰🎤 | I felt nervous before the test.
electricity | 電気 | ⚡🔌 | The computer runs on electricity.
investigate | 調査する | 🕵️🔎 | The police will investigate the case.
capitalization | 大文字で書くこと | @capital | Check your spelling and capitalization.
question | 質問 | 🙋❓ | Raise your hand if you have a question.
exhausted | へとへとの | 😫🪫 | I was exhausted after the long hike.
weekly | 毎週の | 🗓️🔁 | We have a weekly spelling test.
disappointed | がっかりした | 😞💔 | He was disappointed when the game was canceled.
patiently | しんぼう強く | 🧘⏳ | She waited patiently for her turn.
discover | 発見する | 🔭🪐 | Scientists discover new stars.
explore | 探検する | 🧭🗺️ | Let's explore the cave.
behind | うしろに | @behind | The cat is hiding behind the box.
country | 国、いなか | 🗾🇯🇵 | Japan is an island country.
circuit | （電気の）回路 | @circuit | The bulb lights up when the circuit is closed.
shadow | 影 | @shadow | My shadow is long in the evening.
`),
};

// 絵文字ではうまく表せない単語の絵（200×160）
const PICS = (() => {
  const ring = (x, y, r, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="none" stroke="#e4222f" stroke-width="5" stroke-dasharray="11 7"/>`;
  const txt = (x, y, s, t, f = '#2b1a10', more = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" text-anchor="middle" font-weight="700" font-family="Futura,Century Gothic,sans-serif" ${more}>${t}</text>`;
  const ant = (part) => {
    const c = (p) => (p === part ? '#f0592a' : '#8a7566');
    return `<g stroke="#5c4a3e" stroke-width="5" stroke-linecap="round" fill="none"><path d="M82 82 58 126M94 86 92 132M106 82l28 44M82 66 60 32M94 62l0-38M106 66l24-34M36 60 18 36M44 56 38 28"/></g>
    <ellipse cx="146" cy="74" rx="42" ry="27" fill="${c('abdomen')}"/><ellipse cx="93" cy="74" rx="21" ry="16" fill="${c('thorax')}"/><circle cx="50" cy="74" r="22" fill="${c('head')}"/><circle cx="42" cy="68" r="5" fill="#fff"/><circle cx="41" cy="68" r="2.5" fill="#222"/>`;
  };
  const cat = (x) => `<g transform="translate(${x} 0)"><path d="M-26 52-22 22-6 36H6L22 22 26 52Z" fill="#f2a24a"/><circle cy="58" r="28" fill="#f2a24a"/><circle cx="-10" cy="54" r="4" fill="#2b1a10"/><circle cx="10" cy="54" r="4" fill="#2b1a10"/><path d="M-4 63h8l-4 5z" fill="#d1495b"/></g>`;
  const bodies = {
    rake: `<path d="M100 8v86" stroke="#a9713c" stroke-width="10" stroke-linecap="round"/><path d="M100 88 48 136M100 88 66 142M100 88 84 146M100 88v60M100 88l16 58M100 88l34 54M100 88l52 48" stroke="#3f8f4f" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M68 118q32-12 64 0" stroke="#2c6a39" stroke-width="6" fill="none"/><path d="M20 148q8-20 24-12-4 16-24 12M160 150q2-20 22-18 0 16-22 18" fill="#e8702a"/>`,
    tape: `<path d="M84 128h96l-6-8 6-8-6-8 6-8H84z" fill="#f7d774"/><circle cx="80" cy="76" r="54" fill="#f2bf3d"/><circle cx="80" cy="76" r="33" fill="#c98a1c"/><circle cx="80" cy="76" r="28" fill="#fff"/>`,
    cape: `<path d="M72 48Q40 100 28 146q30 12 72 6 42 6 72-6-12-46-44-98z" fill="#d7263d"/><path d="M72 48Q60 100 58 150M128 48q12 52 14 102" stroke="#a01528" stroke-width="5" fill="none"/><circle cx="100" cy="30" r="22" fill="#f3c69b"/><path d="M78 26a22 22 0 0 1 44 0q-22-10-44 0" fill="#4a2c17"/><path d="M70 50q30 16 60 0l-4 14q-26 12-52 0z" fill="#ffcc33"/>`,
    comb: `<path d="M24 46h152a10 10 0 0 1 10 10v16H14V56a10 10 0 0 1 10-10" fill="#2a8fbd"/><path d="${Array.from({ length: 15 }, (_, i) => `M${20 + i * 11.4} 70v46`).join('')}" stroke="#2a8fbd" stroke-width="6" stroke-linecap="round"/>`,
    beak: `<circle cx="84" cy="80" r="56" fill="#3d9be0"/><circle cx="100" cy="64" r="13" fill="#fff"/><circle cx="104" cy="64" r="6" fill="#1b1b1b"/><path d="M134 62l50 20-52 8z" fill="#ffb01f"/><path d="M132 90l40-4-42 20z" fill="#e58a00"/>${ring(156, 84, 38, 32)}`,
    head: `<path d="M56 160q2-46 44-46t44 46z" fill="#3a86c8"/><path d="M88 96h24v26H88z" fill="#e3ab7a"/><circle cx="100" cy="64" r="38" fill="#f3c69b"/><path d="M62 60a38 38 0 0 1 76 0q-38-22-76 0" fill="#4a2c17"/><circle cx="87" cy="68" r="4"/><circle cx="113" cy="68" r="4"/><path d="M88 82q12 10 24 0" stroke="#a04a35" stroke-width="4" fill="none" stroke-linecap="round"/>${ring(100, 62, 58, 54)}`,
    legs: `<path d="M64 8h72l4 46H60z" fill="#3a86c8"/><path d="M66 54h28l-3 76H72zM106 54h28l-6 76h-19z" fill="#f3c69b"/><path d="M71 124h22v24H50q0-14 21-14zM108 124h22v10q20 0 20 14h-42z" fill="#d7263d"/>${ring(100, 92, 58, 46)}`,
    tail: `<path d="M150 92q34-10 30-54" stroke="#b9783f" stroke-width="15" stroke-linecap="round" fill="none"/><path d="M50 74h92q20 0 20 24v50h-20v-28H78v28H58v-44z" fill="#c98a4b"/><circle cx="46" cy="66" r="29" fill="#c98a4b"/><path d="M50 40q22-4 20 34-16 0-20-34" fill="#8a5527"/><circle cx="36" cy="62" r="4"/><ellipse cx="18" cy="70" rx="7" ry="5"/>${ring(171, 62, 27, 46)}`,
    claws: `<path d="M44 0h112v66q0 40-56 40T44 66z" fill="#f2a24a"/><g fill="#f7bd78"><circle cx="58" cy="84" r="21"/><circle cx="100" cy="94" r="22"/><circle cx="142" cy="84" r="21"/></g><path d="M48 98q2 30 14 44 8-22 6-46zM90 110q2 28 12 44 9-22 8-46zM132 98q2 28 10 44 12-20 10-46z" fill="#4b4f5c"/>${ring(100, 126, 72, 30)}`,
    trunk: `<ellipse cx="42" cy="62" rx="36" ry="44" fill="#8391a5"/><ellipse cx="158" cy="62" rx="36" ry="44" fill="#8391a5"/><circle cx="100" cy="56" r="44" fill="#a3b0c2"/><path d="M100 66v54q0 24 26 18" stroke="#a3b0c2" stroke-width="27" fill="none" stroke-linecap="round"/><path d="M88 92h24M88 106h24M90 120h22" stroke="#8391a5" stroke-width="3"/><circle cx="82" cy="50" r="5"/><circle cx="118" cy="50" r="5"/>${ring(110, 112, 40, 42)}`,
    wire: `<path d="M14 120q30-90 60-40t40 6q24-60 40-20t-4 40" stroke="#c96f2e" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M14 120q30-90 60-40t40 6" stroke="#2c6fbb" stroke-width="15" fill="none" stroke-linecap="round"/>`,
    pipe: `<path d="M20 48h88q34 0 34 34v30" stroke="#7c8a99" stroke-width="36" fill="none"/><path d="M20 40h88q42 0 42 42v30" stroke="#b5c1cc" stroke-width="8" fill="none"/><path d="M12 24h18v48H12zM118 104h48v16h-48z" fill="#56636f"/><path d="M142 124q-15 22 0 30 15-8 0-30" fill="#2e9be6"/>`,
    uncle: `<path d="M20 70v-12h160v12M100 58V44M20 70v0" stroke="#7a5a3a" stroke-width="4" fill="none"/><text x="100" y="42" font-size="38" text-anchor="middle">👵👴</text><text x="36" y="116" font-size="44" text-anchor="middle">👩</text><text x="164" y="116" font-size="44" text-anchor="middle">👨</text><path d="M36 122v10" stroke="#7a5a3a" stroke-width="4"/><text x="36" y="158" font-size="26" text-anchor="middle">👦</text>${ring(164, 100, 34, 36)}`,
    title: `<path d="M48 8h108v144H48z" fill="#2c6fbb"/><path d="M48 8h14v144H48z" fill="#1d4f8a"/><path d="M74 30h70v36H74z" fill="#fff"/>${txt(109, 55, 19, 'Dragon')}<text x="109" y="126" font-size="46" text-anchor="middle">🐉</text>${ring(109, 48, 50, 30)}`,
    sentence: `<path d="M8 40h184v80H8z" fill="#fff" stroke="#c9b48f" stroke-width="4"/>${txt(100, 88, 24, 'I like cats.')}<path d="M24 102h152" stroke="#e4222f" stroke-width="5"/>`,
    capital: `${txt(48, 104, 74, 'a', '#8a7566')}<path d="M82 80h26m-10-11 12 11-12 11" stroke="#2b1a10" stroke-width="6" fill="none"/>${txt(152, 108, 92, 'A', '#e4222f')}`,
    behind: `${cat(100)}<path d="M44 74h112v78H44z" fill="#c98f56"/><path d="M44 74h112v16H44z" fill="#a87340"/><path d="M92 74h16v34H92z" fill="#ead2ac"/>`,
    circuit: `<path d="M50 116V42h100v74" stroke="#d7263d" stroke-width="6" fill="none"/><path d="M50 116h100" stroke="#333" stroke-width="6"/><path d="M66 100h68v32H66z" fill="#333"/><path d="M116 100h18v32h-18z" fill="#f2bf3d"/>${txt(76, 122, 18, '−', '#fff')}${txt(125, 122, 18, '+')}<circle cx="100" cy="36" r="25" fill="#ffe25a"/><path d="M90 40l6-12 8 12 6-12" stroke="#c98a1c" stroke-width="4" fill="none"/><path d="M100 2v6M66 14l5 5M134 14l-5 5" stroke="#f2a900" stroke-width="5" stroke-linecap="round"/>`,
    shadow: `<circle cx="28" cy="28" r="18" fill="#ffc21a"/><path d="M84 138 176 146 188 128 170 118 150 126 98 130z" fill="#6d6478"/><circle cx="184" cy="124" r="12" fill="#6d6478"/><circle cx="84" cy="44" r="19" fill="#f3c69b"/><path d="M65 42a19 19 0 0 1 38 0q-19-10-38 0" fill="#4a2c17"/><path d="M66 64h36l4 44H62z" fill="#2a8fbd"/><path d="M66 106h16v34H66zM88 106h16v34H88z" fill="#3b3f63"/>${ring(146, 131, 52, 25)}`,
    thorax: ant('thorax'),
    abdomen: ant('abdomen'),
  };
  return bodies;
})();

if (typeof module !== 'undefined') module.exports = { LISTS, PICS };
