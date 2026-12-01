export interface DialogueLine {
  speaker: string;
  avatar: string;
  side: 'left' | 'right';
  en: string;
  zh: string;
}

export interface DialogueScene {
  id: string;
  emoji: string;
  title: string;
  zhTitle: string;
  keyTip: string;
  lines: DialogueLine[];
}

export interface GrammarRuleCard {
  id: string;
  emoji: string;
  title: string;
  formula: string;
  examples: string;
  sayZh: string;
}

export interface GrammarQuizItem {
  tag: string;
  sentence: string;
  zh: string;
  options: string[];
  ans: string;
  explain: string;
}

export const DIALOGUE_SCENES: DialogueScene[] = [
  {
    id: 'train',
    emoji: '🚅',
    title: 'Taking the Train!',
    zhTitle: '坐电车与新干线',
    keyTip: '问路用 Excuse me, where is...?；表达“我喜欢”用 I love / I like + 复数名词（trains）。',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Excuse me, where is the train station?', zh: '打扰一下，电车站在哪里？' },
      { speaker: 'Staff', avatar: '👨‍✈️', side: 'right', en: 'Go straight and turn left. It is right there!', zh: '直走然后左转，就在那里！' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Look! The green Shinkansen is coming!', zh: '快看！绿色的新干线开过来了！' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'Wow, it is so fast! Do you like trains?', zh: '哇，它好快呀！你喜欢电车吗？' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Yes, I love trains! Let us get on!', zh: '喜欢，我超爱电车！我们上车吧！' },
    ],
  },
  {
    id: 'greet',
    emoji: '👋',
    title: 'Nice to Meet You',
    zhTitle: '认识新朋友',
    keyTip: '初次见面说 Nice to meet you!，回答加一个 too（Nice to meet you, too!）。',
    lines: [
      { speaker: 'Tom', avatar: '👦', side: 'left', en: 'Hello! My name is Tom. What is your name?', zh: '你好！我叫汤姆。你叫什么名字？' },
      { speaker: 'Lily', avatar: '👧', side: 'right', en: 'Hi, Tom! I am Lily. Nice to meet you!', zh: '嗨，汤姆！我叫莉莉。很高兴认识你！' },
      { speaker: 'Tom', avatar: '👦', side: 'left', en: 'Nice to meet you, too! How are you today?', zh: '我也很高兴认识你！你今天好吗？' },
      { speaker: 'Lily', avatar: '👧', side: 'right', en: 'I am great, thank you! Let us play together!', zh: '我很好，谢谢！我们一起玩吧！' },
    ],
  },
  {
    id: 'school',
    emoji: '🏫',
    title: 'In the Classroom',
    zhTitle: '校园借文具',
    keyTip: '礼貌借东西用 May I borrow your...?；递给别人时说 Here you are.。',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'May I borrow your eraser, please?', zh: '请问我可以借用一下你的橡皮吗？' },
      { speaker: 'Girl', avatar: '👧', side: 'right', en: 'Sure! Here you are.', zh: '当然可以！给你。' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Thank you so much!', zh: '非常感谢你！' },
      { speaker: 'Girl', avatar: '👧', side: 'right', en: 'You are welcome!', zh: '不客气！' },
    ],
  },
  {
    id: 'food',
    emoji: '🍔',
    title: 'At the Restaurant',
    zhTitle: '餐厅礼貌点餐',
    keyTip: '礼貌说“我想要……”用 I would like...，句尾加上 please 更有礼貌！',
    lines: [
      { speaker: 'Waiter', avatar: '🧑‍🍳', side: 'left', en: 'Welcome! What would you like to eat?', zh: '欢迎光临！您想吃点什么？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'I would like an apple pie and some milk, please.', zh: '请给我一个苹果派和一杯牛奶。' },
      { speaker: 'Waiter', avatar: '🧑‍🍳', side: 'left', en: 'Okay! One apple pie and one milk. Here you go!', zh: '好的！一个苹果派和一杯牛奶，给您！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Yummy! Thank you!', zh: '真好吃！谢谢！' },
    ],
  },
  {
    id: 'shop',
    emoji: '🛒',
    title: 'Buying a Toy Train',
    zhTitle: '买电车玩具',
    keyTip: '问价钱用 How much is...?（单数）或 How much are...?（复数）。',
    lines: [
      { speaker: 'Clerk', avatar: '👩', side: 'left', en: 'Can I help you?', zh: '我能帮您什么吗？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Yes, please! How much is this red toy train?', zh: '是的！请问这辆红色玩具电车多少钱？' },
      { speaker: 'Clerk', avatar: '👩', side: 'left', en: 'It is ten dollars.', zh: '十美元。' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'I will take it! Here is the money.', zh: '我要买下它！给您钱。' },
    ],
  },
  {
    id: 'time',
    emoji: '🕒',
    title: 'What Time Is It?',
    zhTitle: '问时间与出发',
    keyTip: '问现在几点用 What time is it?，回答直接用 It is + 点数 + 分钟。',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Dad, what time is it now?', zh: '爸爸，现在几点了？' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'It is eight fifteen. Time to catch the train!', zh: '现在八点十五分，该去赶电车啦！' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Hurry up! I have my backpack ready!', zh: '快走吧！我已经背好小书包啦！' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'Good boy! Let us go!', zh: '真乖！我们出发吧！' },
    ],
  },
  {
    id: 'weather',
    emoji: '☀️',
    title: 'Sunny Weekend',
    zhTitle: '聊天气与郊游',
    keyTip: '问天气用 What is the weather like today?，回答用 It is sunny / rainy / windy。',
    lines: [
      { speaker: 'Mom', avatar: '👩', side: 'left', en: 'What is the weather like today?', zh: '今天天气怎么样？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'It is sunny and warm! There are white clouds.', zh: '今天晴朗又暖和！天上有白云。' },
      { speaker: 'Mom', avatar: '👩', side: 'left', en: 'Great! Let us go to the zoo by train!', zh: '太棒了！我们坐电车去动物园吧！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Hooray! I want to see the pandas and lions!', zh: '太好啦！我想看大熊猫和狮子！' },
    ],
  },
];

export const GRAMMAR_RULES: GrammarRuleCard[] = [
  {
    id: 'be',
    emoji: '🧩',
    title: 'be 动词口诀（am / is / are）',
    formula: '我 (I) 用 am · 你 (you) 用 are · is 连着他她它 (he / she / it) · 复数全用 are',
    examples: 'I am happy. / She is a teacher. / We are friends. / The trains are fast.',
    sayZh: '记住小学最重要的be动词顺口溜：我用am，你用are，is连着他她它，单数名词用is，复数名词全用are！',
  },
  {
    id: 'aan',
    emoji: '🍎',
    title: 'a 和 an 怎么选？',
    formula: '元音发音 (a / e / i / o / u) 开头用 an · 其他辅音开头用 a',
    examples: 'an apple / an orange / an elephant / an eraser ｜ a train / a cat / a book',
    sayZh: '表示一个东西时，如果单词开头是a、e、i、o、u元音发音，就要用an，比如an apple、an orange；其他开头用a，比如a train、a cat！',
  },
  {
    id: 'plural',
    emoji: '✌️',
    title: '名词变复数（+s / +es）',
    formula: '2 个以上一般直接加 s · s / x / ch / sh 结尾加 es',
    examples: 'two trains / three apples / five books ｜ two buses / three boxes',
    sayZh: '数量在两个或两个以上时，名词后面要变复数：一般直接加s，比如two trains；如果单词以s、x、ch、sh结尾，就要加es，比如two buses、three boxes！',
  },
  {
    id: 'ing-like',
    emoji: '🚀',
    title: '正在做 (-ing) & 喜欢 (like)',
    formula: '正在做：be + 动词ing ｜ 喜欢某类事物：like + 复数',
    examples: 'The train is running! / I am reading. / I like trains and pandas!',
    sayZh: '表达正在做什么，要用be动词加动词ing，比如The train is running，电车正在奔跑！表达喜欢一类东西时，like后面常加复数，比如I like trains！',
  },
];

export const GRAMMAR_QUIZ_BANK: GrammarQuizItem[] = [
  {
    tag: 'be 动词',
    sentence: 'I ___ eight years old.',
    zh: '我今年八岁。',
    options: ['am', 'is', 'are', 'be'],
    ans: 'am',
    explain: '口诀「我 (I) 用 am」！所以是 I am eight years old.',
  },
  {
    tag: 'be 动词',
    sentence: 'The green Shinkansen ___ very fast!',
    zh: '绿色的新干线非常快！',
    options: ['is', 'am', 'are', 'do'],
    ans: 'is',
    explain: '一辆绿色新干线是「单数」，单数用 is！',
  },
  {
    tag: 'be 动词',
    sentence: 'Tom and Lily ___ good friends.',
    zh: '汤姆和莉莉是好朋友。',
    options: ['are', 'is', 'am', 'has'],
    ans: 'are',
    explain: 'Tom and Lily 是两个人（复数），复数全用 are！',
  },
  {
    tag: 'be 动词',
    sentence: 'You ___ a great boy!',
    zh: '你是个超棒的男孩！',
    options: ['are', 'am', 'is', 'was'],
    ans: 'are',
    explain: '口诀「你 (you) 用 are」！所以是 You are a great boy!',
  },
  {
    tag: 'be 动词',
    sentence: 'Look! Two trains ___ coming!',
    zh: '看！两辆电车开过来了！',
    options: ['are', 'is', 'am', 'be'],
    ans: 'are',
    explain: 'Two trains 是两辆电车（复数），要用 are！',
  },
  {
    tag: 'a / an 辨析',
    sentence: 'I eat ___ apple every morning.',
    zh: '我每天早上吃一个苹果。',
    options: ['an', 'a', 'are', 'two'],
    ans: 'an',
    explain: 'apple 以元音音素 /æ/ 开头，所以前面必须用 an！',
  },
  {
    tag: 'a / an 辨析',
    sentence: 'There is ___ elephant at the zoo.',
    zh: '动物园里有一头大象。',
    options: ['an', 'a', 'am', 'many'],
    ans: 'an',
    explain: 'elephant 以元音音素 /e/ 开头，所以用 an elephant！',
  },
  {
    tag: 'a / an 辨析',
    sentence: 'I have ___ red toy train.',
    zh: '我有一辆红色玩具电车。',
    options: ['a', 'an', 'are', 'some'],
    ans: 'a',
    explain: 'red 以辅音 /r/ 开头，用 a（a red toy train）！',
  },
  {
    tag: 'a / an 辨析',
    sentence: 'May I borrow ___ eraser?',
    zh: '我可以借一块橡皮吗？',
    options: ['an', 'a', 'is', 'two'],
    ans: 'an',
    explain: 'eraser 以元音音素 /ɪ/ 开头，要用 an eraser！',
  },
  {
    tag: '名词复数',
    sentence: 'I see three ___ at Tokyo Station.',
    zh: '我在东京站看见了三辆电车。',
    options: ['trains', 'train', 'a train', 'training'],
    ans: 'trains',
    explain: 'three（三）大于 1，后面名词要用复数 trains！',
  },
  {
    tag: '名词复数',
    sentence: 'There are two yellow ___ on the road.',
    zh: '马路上有两辆黄色公交车。',
    options: ['buses', 'bus', 'buss', 'a bus'],
    ans: 'buses',
    explain: 'bus 以 s 结尾，变复数要加 es → buses！',
  },
  {
    tag: '名词复数',
    sentence: 'She has five story ___ in her bag.',
    zh: '她书包里有五本故事书。',
    options: ['books', 'book', 'bookes', 'a book'],
    ans: 'books',
    explain: 'five（五）后面要用复数，book 直接加 s → books！',
  },
  {
    tag: '正在进行时',
    sentence: 'The dog is ___ on the grass.',
    zh: '小狗正在草地上奔跑。',
    options: ['running', 'run', 'runs', 'ran'],
    ans: 'running',
    explain: 'be 动词 is + 动词ing 表示「正在做」，run 双写 n 加 ing → running！',
  },
  {
    tag: '情景应答',
    sentence: '— Thank you so much!  — ___',
    zh: '— 非常感谢你！ — 不客气！',
    options: ['You are welcome!', 'Nice to meet you!', 'Good morning!', 'I am eight.'],
    ans: 'You are welcome!',
    explain: '别人说 Thank you（谢谢），礼貌回应 You are welcome!（不客气！）',
  },
  {
    tag: '情景应答',
    sentence: '— ___ is this toy train?  — It is ten dollars.',
    zh: '— 这辆玩具电车多少钱？ — 十美元。',
    options: ['How much', 'How old', 'What color', 'Where'],
    ans: 'How much',
    explain: '问价格「多少钱」固定用 How much！',
  },
  {
    tag: '情景应答',
    sentence: '— ___ is the train station?  — Turn left!',
    zh: '— 电车站在哪里？ — 向左转！',
    options: ['Where', 'What', 'Who', 'How old'],
    ans: 'Where',
    explain: '问地点「在哪里」用 Where！',
  },
];
