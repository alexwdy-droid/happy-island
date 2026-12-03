import { addStars } from '../../core/stars';
import { beep, confetti } from '../../core/sfx';
import { speakSeq, speakZh } from '../../core/speech';
import { scheduleTask } from '../../core/timers';
import { scrollCardIntoView, shuffle } from '../../core/dom';
import { recordEvent, recordWrong } from '../../core/telemetry';

/* ===================== 英文单词（小学核心词 · 分级 / 拼写 / 短句） ===================== */
export const W_LEVELS = [
  {lv:0, short:"全部"},
  {lv:1, short:"三年级·启蒙"},
  {lv:2, short:"四年级·生活"},
  {lv:3, short:"五年级·活动"},
  {lv:4, short:"六年级·提升"}
];
/* lv：1 基础（三年级）2 生活（四年级）3 活动（五年级）4 提升（六年级）；s 短句英文，z 短句中文 */
export const WORD_DATA = [
  /* ---- 三年级 · 基础 ---- */
  {w:"ruler",zh:"尺子",e:"📏",lv:1,s:"I have a ruler.",z:"我有一把尺子。"},
  {w:"pencil",zh:"铅笔",e:"✏️",lv:1,s:"This is my pencil.",z:"这是我的铅笔。"},
  {w:"eraser",zh:"橡皮",e:"🧽",lv:1,s:"I have an eraser.",z:"我有一块橡皮。"},
  {w:"crayon",zh:"蜡笔",e:"🖍️",lv:1,s:"The crayon is red.",z:"蜡笔是红色的。"},
  {w:"bag",zh:"书包",e:"🎒",lv:1,s:"My bag is big.",z:"我的书包很大。"},
  {w:"pen",zh:"钢笔",e:"🖊️",lv:1,s:"This pen is blue.",z:"这支钢笔是蓝色的。"},
  {w:"book",zh:"书",e:"📖",lv:1,s:"I read a book.",z:"我读一本书。"},
  {w:"school",zh:"学校",e:"🏫",lv:1,s:"I go to school.",z:"我去上学。"},
  {w:"red",zh:"红色",e:"🔴",lv:1,s:"The apple is red.",z:"苹果是红色的。"},
  {w:"yellow",zh:"黄色",e:"🟡",lv:1,s:"The banana is yellow.",z:"香蕉是黄色的。"},
  {w:"green",zh:"绿色",e:"🟢",lv:1,s:"The tree is green.",z:"树是绿色的。"},
  {w:"blue",zh:"蓝色",e:"🔵",lv:1,s:"The sky is blue.",z:"天空是蓝色的。"},
  {w:"black",zh:"黑色",e:"⚫",lv:1,s:"The cat is black.",z:"猫是黑色的。"},
  {w:"white",zh:"白色",e:"⚪",lv:1,s:"The cloud is white.",z:"云是白色的。"},
  {w:"orange",zh:"橙色；橙子",e:"🟠",lv:1,s:"The orange is orange.",z:"橙子是橙色的。"},
  {w:"cat",zh:"小猫",e:"🐱",lv:1,s:"The cat is small.",z:"小猫很小。"},
  {w:"dog",zh:"小狗",e:"🐶",lv:1,s:"The dog runs fast.",z:"小狗跑得快。"},
  {w:"duck",zh:"鸭子",e:"🦆",lv:1,s:"The duck can swim.",z:"鸭子会游泳。"},
  {w:"pig",zh:"小猪",e:"🐷",lv:1,s:"The pig is pink.",z:"小猪是粉色的。"},
  {w:"bear",zh:"小熊",e:"🐻",lv:1,s:"The bear is brown.",z:"小熊是棕色的。"},
  {w:"bird",zh:"小鸟",e:"🐦",lv:1,s:"The bird can fly.",z:"小鸟会飞。"},
  {w:"panda",zh:"熊猫",e:"🐼",lv:1,s:"The panda is cute.",z:"熊猫很可爱。"},
  {w:"monkey",zh:"猴子",e:"🐵",lv:1,s:"The monkey likes bananas.",z:"猴子喜欢香蕉。"},
  {w:"elephant",zh:"大象",e:"🐘",lv:1,s:"The elephant is big.",z:"大象很大。"},
  {w:"tiger",zh:"老虎",e:"🐯",lv:1,s:"The tiger is strong.",z:"老虎很强壮。"},
  {w:"fish",zh:"小鱼",e:"🐟",lv:1,s:"The fish lives in water.",z:"小鱼生活在水里。"},
  {w:"one",zh:"一",e:"1️⃣",lv:1,s:"I have one book.",z:"我有一本书。"},
  {w:"two",zh:"二",e:"2️⃣",lv:1,s:"Two cats are here.",z:"这里有两只猫。"},
  {w:"three",zh:"三",e:"3️⃣",lv:1,s:"I see three birds.",z:"我看见三只鸟。"},
  {w:"four",zh:"四",e:"4️⃣",lv:1,s:"Four apples are on the desk.",z:"桌子上有四个苹果。"},
  {w:"five",zh:"五",e:"5️⃣",lv:1,s:"I have five fingers.",z:"我有五根手指。"},
  {w:"apple",zh:"苹果",e:"🍎",lv:1,s:"I like apples.",z:"我喜欢苹果。"},
  {w:"pear",zh:"梨",e:"🍐",lv:1,s:"The pear is sweet.",z:"梨很甜。"},
  {w:"banana",zh:"香蕉",e:"🍌",lv:1,s:"The monkey eats a banana.",z:"猴子吃香蕉。"},
  {w:"watermelon",zh:"西瓜",e:"🍉",lv:1,s:"The watermelon is big.",z:"西瓜很大。"},
  {w:"grape",zh:"葡萄",e:"🍇",lv:1,s:"Grapes are purple.",z:"葡萄是紫色的。"},
  {w:"bread",zh:"面包",e:"🍞",lv:1,s:"I eat bread for breakfast.",z:"我早餐吃面包。"},
  {w:"egg",zh:"鸡蛋",e:"🥚",lv:1,s:"The egg is white.",z:"鸡蛋是白色的。"},
  {w:"milk",zh:"牛奶",e:"🥛",lv:1,s:"I drink milk every day.",z:"我每天喝牛奶。"},
  {w:"juice",zh:"果汁",e:"🧃",lv:1,s:"The juice is cold.",z:"果汁很凉。"},
  {w:"water",zh:"水",e:"💧",lv:1,s:"I drink water every day.",z:"我每天喝水。"},
  {w:"head",zh:"头",e:"🧑",lv:1,s:"Touch your head.",z:"摸摸你的头。"},
  {w:"face",zh:"脸",e:"🙂",lv:1,s:"Wash your face.",z:"洗洗脸。"},
  {w:"eye",zh:"眼睛",e:"👀",lv:1,s:"I see with my eyes.",z:"我用眼睛看。"},
  {w:"ear",zh:"耳朵",e:"👂",lv:1,s:"I hear with my ears.",z:"我用耳朵听。"},
  {w:"nose",zh:"鼻子",e:"👃",lv:1,s:"The nose is on the face.",z:"鼻子在脸上。"},
  {w:"mouth",zh:"嘴巴",e:"👄",lv:1,s:"Open your mouth.",z:"张开嘴巴。"},
  {w:"hand",zh:"手",e:"✋",lv:1,s:"Wash your hands.",z:"洗洗你的手。"},
  {w:"leg",zh:"腿",e:"🦵",lv:1,s:"I walk with my legs.",z:"我用腿走路。"},
  {w:"dad",zh:"爸爸",e:"👨",lv:1,s:"My dad is tall.",z:"我爸爸很高。"},
  {w:"mom",zh:"妈妈",e:"👩",lv:1,s:"My mom is kind.",z:"我妈妈很和蔼。"},
  {w:"brother",zh:"哥哥；弟弟",e:"👦",lv:1,s:"My brother is little.",z:"我弟弟很小。"},
  {w:"sister",zh:"姐姐；妹妹",e:"👧",lv:1,s:"My sister likes dolls.",z:"我姐姐喜欢布娃娃。"},
  /* ---- 四年级 · 生活 ---- */
  {w:"window",zh:"窗户",e:"🪟",lv:2,s:"Open the window.",z:"打开窗户。"},
  {w:"door",zh:"门",e:"🚪",lv:2,s:"Close the door.",z:"关上门。"},
  {w:"chair",zh:"椅子",e:"🪑",lv:2,s:"Sit on the chair.",z:"坐在椅子上。"},
  {w:"desk",zh:"书桌",e:"🪧",lv:2,s:"My desk is clean.",z:"我的书桌很干净。"},
  {w:"light",zh:"灯；轻的",e:"💡",lv:2,s:"Turn on the light.",z:"打开灯。"},
  {w:"board",zh:"黑板；木板",e:"🟫",lv:2,s:"The board is black.",z:"黑板是黑色的。"},
  {w:"fan",zh:"风扇",e:"🌀",lv:2,s:"The fan is cool.",z:"风扇很凉快。"},
  {w:"chicken",zh:"鸡肉；小鸡",e:"🍗",lv:2,s:"I like chicken.",z:"我喜欢鸡肉。"},
  {w:"noodles",zh:"面条",e:"🍜",lv:2,s:"I eat noodles for lunch.",z:"我中午吃面条。"},
  {w:"soup",zh:"汤",e:"🍲",lv:2,s:"The soup is hot.",z:"汤很烫。"},
  {w:"rice",zh:"米饭",e:"🍚",lv:2,s:"I have rice for dinner.",z:"我晚饭吃米饭。"},
  {w:"hamburger",zh:"汉堡包",e:"🍔",lv:2,s:"The hamburger is yummy.",z:"汉堡很好吃。"},
  {w:"cake",zh:"蛋糕",e:"🎂",lv:2,s:"The cake is sweet.",z:"蛋糕很甜。"},
  {w:"sunny",zh:"晴朗的",e:"☀️",lv:2,s:"It is sunny today.",z:"今天晴天。"},
  {w:"rainy",zh:"下雨的",e:"🌧️",lv:2,s:"It is rainy outside.",z:"外面在下雨。"},
  {w:"windy",zh:"刮风的",e:"💨",lv:2,s:"It is windy today.",z:"今天有风。"},
  {w:"cloudy",zh:"多云的",e:"☁️",lv:2,s:"It is cloudy today.",z:"今天多云。"},
  {w:"warm",zh:"温暖的",e:"🌷",lv:2,s:"It is warm in spring.",z:"春天很温暖。"},
  {w:"cold",zh:"寒冷的",e:"❄️",lv:2,s:"It is cold in winter.",z:"冬天很冷。"},
  {w:"hot",zh:"炎热的；辣的",e:"🔥",lv:2,s:"It is hot in summer.",z:"夏天很热。"},
  {w:"shirt",zh:"衬衫",e:"👕",lv:2,s:"My shirt is new.",z:"我的衬衫是新的。"},
  {w:"dress",zh:"连衣裙",e:"👗",lv:2,s:"Her dress is pink.",z:"她的连衣裙是粉色的。"},
  {w:"skirt",zh:"短裙",e:"🎀",lv:2,s:"The skirt is short.",z:"短裙很短。"},
  {w:"coat",zh:"外套",e:"🧥",lv:2,s:"Put on your coat.",z:"穿上外套。"},
  {w:"socks",zh:"袜子",e:"🧦",lv:2,s:"My socks are white.",z:"我的袜子是白色的。"},
  {w:"shoes",zh:"鞋子",e:"👟",lv:2,s:"My shoes are blue.",z:"我的鞋子是蓝色的。"},
  {w:"horse",zh:"马",e:"🐎",lv:2,s:"The horse can run.",z:"马会跑。"},
  {w:"cow",zh:"奶牛",e:"🐄",lv:2,s:"The cow gives milk.",z:"奶牛产牛奶。"},
  {w:"sheep",zh:"绵羊",e:"🐑",lv:2,s:"The sheep is white.",z:"绵羊是白色的。"},
  {w:"hen",zh:"母鸡",e:"🐔",lv:2,s:"The hen lays eggs.",z:"母鸡下蛋。"},
  {w:"bus",zh:"公共汽车",e:"🚌",lv:2,s:"I go to school by bus.",z:"我坐公共汽车去上学。"},
  {w:"bike",zh:"自行车",e:"🚲",lv:2,s:"I ride my bike.",z:"我骑自行车。"},
  {w:"car",zh:"小汽车",e:"🚗",lv:2,s:"The car is fast.",z:"小汽车很快。"},
  {w:"train",zh:"火车",e:"🚅",lv:2,s:"The train is long.",z:"火车很长。"},
  {w:"plane",zh:"飞机",e:"✈️",lv:2,s:"The plane flies high.",z:"飞机飞得高。"},
  {w:"bedroom",zh:"卧室",e:"🛏️",lv:2,s:"My bedroom is small.",z:"我的卧室很小。"},
  {w:"kitchen",zh:"厨房",e:"🍳",lv:2,s:"Mom is in the kitchen.",z:"妈妈在厨房里。"},
  {w:"bathroom",zh:"浴室；卫生间",e:"🛁",lv:2,s:"The bathroom is clean.",z:"浴室很干净。"},
  {w:"teacher",zh:"教师",e:"👩‍🏫",lv:2,s:"My teacher is nice.",z:"我的老师很好。"},
  {w:"doctor",zh:"医生",e:"👨‍⚕️",lv:2,s:"The doctor helps sick people.",z:"医生帮助病人。"},
  {w:"farmer",zh:"农民",e:"👨‍🌾",lv:2,s:"The farmer works on the farm.",z:"农民在农场干活。"},
  {w:"driver",zh:"司机",e:"🚙",lv:2,s:"The driver drives a bus.",z:"司机开公共汽车。"},
  {w:"nurse",zh:"护士",e:"👩‍⚕️",lv:2,s:"The nurse is kind.",z:"护士很和蔼。"},
  {w:"morning",zh:"早晨；上午",e:"🌅",lv:2,s:"Good morning, Miss Li.",z:"早上好，李老师。"},
  {w:"afternoon",zh:"下午",e:"🌇",lv:2,s:"Good afternoon, boys.",z:"下午好，孩子们。"},
  {w:"evening",zh:"傍晚；晚上",e:"🌆",lv:2,s:"Good evening, Dad.",z:"晚上好，爸爸。"},
  /* ---- 五年级 · 活动 ---- */
  {w:"run",zh:"跑",e:"🏃",lv:3,s:"I can run fast.",z:"我能跑得快。"},
  {w:"jump",zh:"跳",e:"🤸",lv:3,s:"The frog can jump.",z:"青蛙会跳。"},
  {w:"walk",zh:"走；步行",e:"🚶",lv:3,s:"I walk to school.",z:"我走路去上学。"},
  {w:"swim",zh:"游泳",e:"🏊",lv:3,s:"I can swim in summer.",z:"我夏天会游泳。"},
  {w:"sing",zh:"唱歌",e:"🎤",lv:3,s:"I like to sing songs.",z:"我喜欢唱歌。"},
  {w:"dance",zh:"跳舞",e:"💃",lv:3,s:"She can dance well.",z:"她跳舞跳得好。"},
  {w:"read",zh:"读；阅读",e:"📚",lv:3,s:"I read books every night.",z:"我每晚读书。"},
  {w:"write",zh:"写",e:"✍️",lv:3,s:"I write with a pen.",z:"我用钢笔写字。"},
  {w:"draw",zh:"画画",e:"🎨",lv:3,s:"I draw a picture.",z:"我画一幅画。"},
  {w:"play",zh:"玩；打球；演奏",e:"⚽",lv:3,s:"Let us play football.",z:"我们踢足球吧。"},
  {w:"happy",zh:"开心的",e:"😊",lv:3,s:"I am happy today.",z:"我今天很开心。"},
  {w:"sad",zh:"难过的",e:"😢",lv:3,s:"The girl is sad.",z:"女孩很难过。"},
  {w:"tired",zh:"疲劳的",e:"😴",lv:3,s:"I am tired after running.",z:"跑步后我累了。"},
  {w:"angry",zh:"生气的",e:"😠",lv:3,s:"Do not be angry.",z:"不要生气。"},
  {w:"park",zh:"公园",e:"🌳",lv:3,s:"We play in the park.",z:"我们在公园里玩。"},
  {w:"zoo",zh:"动物园",e:"🦁",lv:3,s:"I see animals at the zoo.",z:"我在动物园看动物。"},
  {w:"library",zh:"图书馆",e:"📚",lv:3,s:"Be quiet in the library.",z:"在图书馆要安静。"},
  {w:"hospital",zh:"医院",e:"🏥",lv:3,s:"The hospital is near.",z:"医院在附近。"},
  {w:"shop",zh:"商店",e:"🏪",lv:3,s:"I buy fruit at the shop.",z:"我在商店买水果。"},
  {w:"cinema",zh:"电影院",e:"🎬",lv:3,s:"We watch a film at the cinema.",z:"我们在电影院看电影。"},
  {w:"tree",zh:"树",e:"🌳",lv:3,s:"The tree is tall.",z:"树很高。"},
  {w:"flower",zh:"花",e:"🌸",lv:3,s:"The flower is beautiful.",z:"花很美。"},
  {w:"river",zh:"河流",e:"🏞️",lv:3,s:"The river is long.",z:"河很长。"},
  {w:"mountain",zh:"高山",e:"⛰️",lv:3,s:"The mountain is high.",z:"山很高。"},
  {w:"lake",zh:"湖",e:"🏝️",lv:3,s:"The lake is calm.",z:"湖面很平静。"},
  {w:"grass",zh:"草",e:"🌿",lv:3,s:"The grass is green.",z:"草是绿色的。"},
  {w:"breakfast",zh:"早餐",e:"🍳",lv:3,s:"I have breakfast at seven.",z:"我七点吃早饭。"},
  {w:"lunch",zh:"午餐",e:"🍱",lv:3,s:"I have lunch at noon.",z:"我中午吃午饭。"},
  {w:"dinner",zh:"晚餐",e:"🍲",lv:3,s:"We have dinner together.",z:"我们一起吃晚饭。"},
  {w:"homework",zh:"家庭作业",e:"📝",lv:3,s:"I do homework after school.",z:"放学后我做作业。"},
  {w:"sleep",zh:"睡觉",e:"😴",lv:3,s:"I sleep at nine.",z:"我九点睡觉。"},
  {w:"football",zh:"足球",e:"⚽",lv:3,s:"I like football.",z:"我喜欢足球。"},
  {w:"basketball",zh:"篮球",e:"🏀",lv:3,s:"He plays basketball well.",z:"他篮球打得好。"},
  {w:"song",zh:"歌曲",e:"🎵",lv:3,s:"This song is nice.",z:"这首歌很好听。"},
  {w:"story",zh:"故事",e:"📖",lv:3,s:"Mom tells me a story.",z:"妈妈给我讲故事。"},
  {w:"game",zh:"游戏；比赛",e:"🎲",lv:3,s:"Let us play a game.",z:"我们玩个游戏吧。"},
  /* ---- 六年级 · 提升 ---- */
  {w:"big",zh:"大的",e:"🐘",lv:4,s:"The elephant is big.",z:"大象很大。"},
  {w:"small",zh:"小的",e:"🐜",lv:4,s:"The ant is small.",z:"蚂蚁很小。"},
  {w:"tall",zh:"高的",e:"🦒",lv:4,s:"The giraffe is tall.",z:"长颈鹿很高。"},
  {w:"short",zh:"矮的；短的",e:"🧍",lv:4,s:"The boy is short.",z:"这个男孩个子矮。"},
  {w:"long",zh:"长的",e:"📏",lv:4,s:"The river is long.",z:"这条河很长。"},
  {w:"new",zh:"新的",e:"🆕",lv:4,s:"My bike is new.",z:"我的自行车是新的。"},
  {w:"old",zh:"旧的；年老的",e:"🕰️",lv:4,s:"My bag is old.",z:"我的书包旧了。"},
  {w:"young",zh:"年轻的；年幼的",e:"🧒",lv:4,s:"The young girl laughs.",z:"年轻的女孩笑了。"},
  {w:"strong",zh:"强壮的",e:"💪",lv:4,s:"He is strong.",z:"他很强壮。"},
  {w:"fast",zh:"快的；快速地",e:"⚡",lv:4,s:"The cheetah is fast.",z:"猎豹很快。"},
  {w:"slow",zh:"慢的",e:"🐢",lv:4,s:"The turtle is slow.",z:"乌龟很慢。"},
  {w:"spring",zh:"春天；泉水",e:"🌸",lv:4,s:"Spring is warm.",z:"春天很温暖。"},
  {w:"summer",zh:"夏天",e:"☀️",lv:4,s:"Summer is hot.",z:"夏天很热。"},
  {w:"autumn",zh:"秋天",e:"🍂",lv:4,s:"Autumn is cool.",z:"秋天凉爽。"},
  {w:"winter",zh:"冬天",e:"❄️",lv:4,s:"Winter is cold.",z:"冬天寒冷。"},
  {w:"birthday",zh:"生日",e:"🎂",lv:4,s:"Happy birthday to you.",z:"祝你生日快乐。"},
  {w:"Christmas",zh:"圣诞节",e:"🎄",lv:4,s:"Merry Christmas.",z:"圣诞快乐。"},
  {w:"gift",zh:"礼物",e:"🎁",lv:4,s:"I get a gift today.",z:"我今天收到一份礼物。"},
  {w:"headache",zh:"头痛",e:"🤕",lv:4,s:"I have a headache.",z:"我头痛。"},
  {w:"fever",zh:"发烧",e:"🤒",lv:4,s:"He has a fever.",z:"他发烧了。"},
  {w:"medicine",zh:"药",e:"💊",lv:4,s:"Take the medicine.",z:"把药吃了。"},
  {w:"thirsty",zh:"口渴的",e:"🥤",lv:4,s:"I am thirsty.",z:"我口渴了。"},
  {w:"hungry",zh:"饥饿的",e:"🍽️",lv:4,s:"I am hungry now.",z:"我现在饿了。"},
  {w:"trip",zh:"旅行",e:"🧳",lv:4,s:"We take a trip.",z:"我们去旅行。"},
  {w:"map",zh:"地图",e:"🗺️",lv:4,s:"I read the map.",z:"我看地图。"},
  {w:"ticket",zh:"票",e:"🎫",lv:4,s:"The ticket is cheap.",z:"票价很便宜。"},
  {w:"hotel",zh:"酒店",e:"🏨",lv:4,s:"We stay at a hotel.",z:"我们住在酒店。"},
  {w:"city",zh:"城市",e:"🏙️",lv:4,s:"The city is busy.",z:"这座城市很热闹。"},
  {w:"village",zh:"村庄",e:"🏡",lv:4,s:"The village is quiet.",z:"村庄很安静。"},
  {w:"left",zh:"左边；向左",e:"⬅️",lv:4,s:"Turn left, please.",z:"请左转。"},
  {w:"right",zh:"右边；向右",e:"➡️",lv:4,s:"Turn right, please.",z:"请右转。"},
  {w:"today",zh:"今天",e:"🗓️",lv:4,s:"Today is Monday.",z:"今天是星期一。"},
  {w:"tomorrow",zh:"明天",e:"🌅",lv:4,s:"Tomorrow is Sunday.",z:"明天是星期天。"},
  {w:"friend",zh:"朋友",e:"🤝",lv:4,s:"My friend is kind.",z:"我的朋友很友善。"},
  {w:"family",zh:"家庭；家人",e:"👨‍👩‍👧",lv:4,s:"I love my family.",z:"我爱我的家。"},
  {w:"favorite",zh:"最喜欢的",e:"❤️",lv:4,s:"My favorite color is blue.",z:"我最喜欢的颜色是蓝色。"},
  {w:"help",zh:"帮助",e:"🆘",lv:4,s:"Can you help me?",z:"你能帮我吗？"},
  {w:"please",zh:"请",e:"🙏",lv:4,s:"Please sit down.",z:"请坐。"},
  {w:"sorry",zh:"对不起",e:"😅",lv:4,s:"I am sorry.",z:"对不起。"},
  {w:"house",zh:"房子",e:"🏠",lv:4,s:"This is my house.",z:"这是我的房子。"},
  {w:"garden",zh:"花园",e:"🌻",lv:4,s:"The garden has many flowers.",z:"花园里有很多花。"},
  {w:"rain",zh:"雨；下雨",e:"🌧️",lv:4,s:"The rain falls down.",z:"雨落下来了。"},
  {w:"snow",zh:"雪；下雪",e:"❄️",lv:4,s:"The snow is white.",z:"雪是白色的。"},
  {w:"moon",zh:"月亮",e:"🌙",lv:4,s:"The moon is bright.",z:"月亮很亮。"},
  {w:"star",zh:"星星",e:"⭐",lv:4,s:"I see a star.",z:"我看见一颗星星。"},
  {w:"sun",zh:"太阳",e:"☀️",lv:4,s:"The sun rises in the east.",z:"太阳从东方升起。"},
  {w:"sky",zh:"天空",e:"🌌",lv:4,s:"The sky is blue.",z:"天空是蓝色的。"},
  {w:"boat",zh:"小船",e:"🚤",lv:4,s:"The boat is on the river.",z:"小船在河上。"},
  {w:"ship",zh:"大船；轮船",e:"🚢",lv:4,s:"The ship is big.",z:"这艘船很大。"}
];

export function mount(root) {
const wordGrid = document.getElementById('wordGrid');
const wordDetail = document.getElementById('wordDetail');
const wordSpell = document.getElementById('wordSpell');
const wordSent = document.getElementById('wordSent');
const wordLevels = document.getElementById('wordLevels');
let wLv = 0, wList = [], wPos = 0;
let spellOpen = false, sentOpen = false, spellFresh = true;
let spell = { answer:'', letters:[], slots:[], pool:[], used:[], done:false };

function renderWords(){
  wList = WORD_DATA.filter(d => !wLv || d.lv === wLv);
  if (wPos >= wList.length) wPos = 0;
  renderWLevels();
  wordGrid.innerHTML = '';
  wList.forEach((d, i) => {
    const b = document.createElement('button');
    b.className = 'word-tile';
    b.dataset.act = 'word-open';
    b.dataset.i = i;
    b.innerHTML = '<span class="wt-emoji">' + d.e + '</span><span class="wt-word">' + d.w + '</span>';
    wordGrid.appendChild(b);
  });
  updateWordDetail();
}
function renderWLevels(){
  wordLevels.innerHTML = '';
  W_LEVELS.forEach(g => {
    const b = document.createElement('button');
    b.className = 'w-level' + (g.lv === wLv ? ' on' : '');
    b.dataset.act = 'w-level';
    b.dataset.lv = g.lv;
    b.textContent = g.short;
    wordLevels.appendChild(b);
  });
}
function curWord(){ return wList[wPos]; }

function updateWordDetail(){
  const d = curWord();
  if (!d) return;
  const lvInfo = W_LEVELS.find(g => g.lv === d.lv);
  const lvLabel = lvInfo ? lvInfo.short : ('第' + d.lv + '级');
  const split = d.w.toUpperCase().replace(/[^A-Z]/g, '').split('').join(' ');
  wordDetail.innerHTML =
    '<div class="wd-emoji">' + d.e + '</div>' +
    '<div class="wd-main">' +
      '<div class="wd-word">' + d.w + '</div>' +
      '<div class="wd-zh">' + d.zh + ' · ' + lvLabel + '</div>' +
      '<div class="wd-split">' + split + '</div>' +
    '</div>' +
    '<div class="w-actions">' +
      '<button class="btn primary wd-btn" data-act="word-say">🔊 读单词</button>' +
      '<button class="btn mint wd-btn" data-act="word-spell">✍️ 拼写练习</button>' +
      '<button class="btn ghost wd-btn" data-act="word-sent">💬 短句跟读</button>' +
    '</div>';
  Array.from(wordGrid.children).forEach((b, i) => b.classList.toggle('active', i === wPos));
  renderSpellPanel();
  renderSentencePanel();
}

/* ---------- 拼写练习 ---------- */
function renderSpellPanel(){
  wordSpell.hidden = !spellOpen;
  if (!spellOpen) return;
  const d = curWord();
  if (!d) return;
  const letters = d.w.toLowerCase().replace(/[^a-z]/g, '').split('');
  wordSpell.innerHTML =
    '<div class="w-spell-head"><span class="w-spell-title">✍️ 拼一拼：' + d.e + ' ' + d.zh + '</span>' +
    '<span>共 ' + letters.length + ' 个字母</span></div>' +
    '<div class="w-slots" id="wSlots"></div>' +
    '<div class="w-letters" id="wLetters"></div>' +
    '<div class="w-spell-fb" id="wSpellFb" aria-live="polite"></div>' +
    '<div class="w-spell-foot">' +
      '<button class="btn ghost" data-act="w-say">👂 听单词</button>' +
      '<button class="btn ghost" data-act="w-del">⌫ 删除</button>' +
      '<button class="btn ghost" data-act="w-shuffle">🔄 重排</button>' +
      '<button class="btn primary" data-act="w-check">✔ 检查</button>' +
    '</div>';
  buildSpell(d, spellFresh);
  spellFresh = false;
}
function buildSpell(d, reset){
  const answer = d.w.toLowerCase().replace(/[^a-z]/g, '');
  const letters = answer.split('');
  if (reset){
    let pool = shuffle(letters.slice());
    if (d.lv >= 3){
      const extra = 'abcdefghijklmnopqrstuvwxyz';
      for (let k = 0; k < 2; k++) pool.push(extra[Math.floor(Math.random() * 26)]);
      pool = shuffle(pool);
    }
    spell = { answer, letters, slots: new Array(letters.length).fill(null), pool, used: new Array(pool.length).fill(false), done:false };
  }
  drawSpell();
}
function drawSpell(){
  const slotsEl = document.getElementById('wSlots');
  const lettersEl = document.getElementById('wLetters');
  if (!slotsEl || !lettersEl) return;
  slotsEl.innerHTML = '';
  spell.slots.forEach((pi, i) => {
    const ch = pi !== null ? spell.pool[pi] : null;
    const s = document.createElement('button');
    s.className = 'w-slot' + (ch ? ' filled' : '') + (spell.done ? ' right' : '');
    s.dataset.act = 'w-slot';
    s.dataset.i = i;
    s.textContent = ch ? ch.toUpperCase() : '';
    slotsEl.appendChild(s);
  });
  lettersEl.innerHTML = '';
  spell.pool.forEach((ch, i) => {
    const b = document.createElement('button');
    b.className = 'w-ltr' + (spell.used[i] ? ' used' : '');
    b.dataset.act = 'w-ltr';
    b.dataset.i = i;
    b.textContent = ch.toUpperCase();
    lettersEl.appendChild(b);
  });
}
function wFillLetter(pi){
  if (spell.done || spell.used[pi]) return;
  const si = spell.slots.indexOf(null);
  if (si < 0) return;
  spell.slots[si] = pi;
  spell.used[pi] = true;
  const fb = document.getElementById('wSpellFb');
  if (fb) fb.textContent = '';
  drawSpell();
}
function wRemoveSlot(si){
  if (spell.done || spell.slots[si] === null) return;
  const pi = spell.slots[si];
  spell.used[pi] = false;
  spell.slots[si] = null;
  const fb = document.getElementById('wSpellFb');
  if (fb) fb.textContent = '';
  drawSpell();
}
function wDelete(){
  if (spell.done) return;
  for (let i = spell.slots.length - 1; i >= 0; i--){
    if (spell.slots[i] !== null){
      spell.used[spell.slots[i]] = false;
      spell.slots[i] = null;
      break;
    }
  }
  const fb = document.getElementById('wSpellFb');
  if (fb) fb.textContent = '';
  drawSpell();
}
function wShuffle(){
  if (spell.done) return;
  const free = [];
  spell.pool.forEach((ch, i) => { if (!spell.used[i]) free.push(ch); });
  const shuffled = shuffle(free);
  let k = 0;
  spell.pool = spell.pool.map((ch, i) => spell.used[i] ? ch : shuffled[k++]);
  drawSpell();
}
function wCheck(){
  if (spell.done) return;
  const fb = document.getElementById('wSpellFb');
  if (spell.slots.indexOf(null) >= 0){
    if (fb) fb.textContent = '✏️ 请先填满所有字母再检查哦';
    beep('no');
    return;
  }
  const typed = spell.slots.map(pi => spell.pool[pi]).join('');
  if (typed === spell.answer){
    spell.done = true;
    document.querySelectorAll('#wSlots .w-slot').forEach(s => s.classList.add('right'));
    if (fb) fb.textContent = '✅ 拼对啦！' + curWord().w;
    beep('ok');
    confetti(20);
    addStars(1);
    recordEvent({
      module: 'word',
      action: 'spell-ok',
      title: '单词拼写正确：' + curWord().w,
      score: 1,
      total: 1,
      stars: 1,
      detail: curWord().z || '',
    });
    sayWWord(wPos);
  } else {
    if (fb) fb.textContent = '🤔 拼写还有一点点不对，再听一次试试吧';
    const cw = curWord();
    if (cw) {
      recordWrong({
        module: 'word',
        category: '英文单词拼写',
        question: (cw.e || '') + ' ' + (cw.zh || cw.z || cw.w),
        correctAnswer: cw.w,
        userAnswer: typed,
      });
    }
    beep('no');
    document.querySelectorAll('#wSlots .w-slot').forEach(s => {
      s.classList.add('wrong');
      setTimeout(() => s.classList.remove('wrong'), 400);
    });
  }
}

/* ---------- 短句跟读 ---------- */
function renderSentencePanel(){
  wordSent.hidden = !sentOpen;
  if (!sentOpen) return;
  const d = curWord();
  if (!d) return;
  wordSent.innerHTML =
    '<div class="w-sent-en">' + d.e + ' 「' + d.s + '」</div>' +
    '<div class="w-sent-zh">译文：' + d.z + '</div>' +
    '<div class="w-sent-btns">' +
      '<button class="btn primary" data-act="w-say-sent">🔊 读句子</button>' +
      '<button class="btn ghost" data-act="w-say-zh">🌐 听中文</button>' +
    '</div>';
}
function sayWWord(i){ const d = wList[i]; if (d) speakSeq([{ text:d.w, rate:0.9 }]); }
function sayWSent(i){ const d = wList[i]; if (d) speakSeq([{ text:d.s, rate:0.85 }]); }



  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
    case 'w-level': {
      wLv = parseInt(t.dataset.lv, 10) || 0;
      wPos = 0; spellOpen = false; sentOpen = false; spellFresh = true;
      renderWords();
      break;
    }
    case 'word-open': {
      wPos = parseInt(t.dataset.i, 10);
      spellOpen = false; sentOpen = false; spellFresh = true;
      updateWordDetail();
      scrollCardIntoView(wordDetail);
      sayWWord(wPos);
      break;
    }
    case 'word-say': {
      sayWWord(wPos);
      break;
    }
    case 'word-spell': {
      spellOpen = !spellOpen;
      if (spellOpen){ sentOpen = false; spellFresh = true; }
      updateWordDetail();
      break;
    }
    case 'word-sent': {
      sentOpen = !sentOpen;
      if (sentOpen){ spellOpen = false; }
      updateWordDetail();
      break;
    }
    case 'w-say': { sayWWord(wPos); break; }
    case 'w-ltr': { wFillLetter(parseInt(t.dataset.i, 10)); break; }
    case 'w-slot': { wRemoveSlot(parseInt(t.dataset.i, 10)); break; }
    case 'w-del': { wDelete(); break; }
    case 'w-shuffle': { wShuffle(); break; }
    case 'w-check': { wCheck(); break; }
    case 'w-say-sent': { sayWSent(wPos); break; }
    case 'w-say-zh': { const d = curWord(); if (d) speakZh(d.z, 0.85); break; }

    }
  };
  root.addEventListener('click', onClick);

  renderWords();

  return () => {
    root.removeEventListener('click', onClick);
  };
}
