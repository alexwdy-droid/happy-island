export type DialogueCategory = 'travel' | 'school' | 'home' | 'food' | 'nature';

export interface DialogueCategoryMeta {
  id: DialogueCategory;
  emoji: string;
  label: string;
}

export interface DialogueLine {
  speaker: string;
  avatar: string;
  side: 'left' | 'right';
  en: string;
  zh: string;
}

export interface DialogueScene {
  id: string;
  cat: DialogueCategory;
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

export const DIALOGUE_CATEGORIES: DialogueCategoryMeta[] = [
  { id: 'travel', emoji: '🚅', label: '出行交通' },
  { id: 'school', emoji: '🏫', label: '校园学习' },
  { id: 'home', emoji: '🏠', label: '居家生活' },
  { id: 'food', emoji: '🍔', label: '美食购物' },
  { id: 'nature', emoji: '🦁', label: '自然与健康' },
];

export const DIALOGUE_SCENES: DialogueScene[] = [
  /* ===================== 1. 出行交通 (5) ===================== */
  {
    id: 'train',
    cat: 'travel',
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
    id: 'ticket',
    cat: 'travel',
    emoji: '🎫',
    title: 'Buying Train Tickets',
    zhTitle: '车站买票问站台',
    keyTip: '买票用 Two tickets to..., please.；问站台用 Which platform is it?（在几号站台？）。',
    lines: [
      { speaker: 'Dad', avatar: '👨', side: 'left', en: 'Hello! Two tickets to Tokyo Station, please.', zh: '你好！请给我两张去东京站的车票。' },
      { speaker: 'Clerk', avatar: '👩', side: 'right', en: 'One adult and one child?', zh: '一张成人票和一张儿童票吗？' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Yes! I am eight years old. Which platform is it?', zh: '是的！我八岁。请问在几号站台？' },
      { speaker: 'Clerk', avatar: '👩', side: 'right', en: 'Platform three! Please stand behind the yellow line.', zh: '三号站台！请在黄线后面候车哦。' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Thank you! Have a nice day!', zh: '谢谢你！祝您今天愉快！' },
    ],
  },
  {
    id: 'airport',
    cat: 'travel',
    emoji: '✈️',
    title: 'At the Airport',
    zhTitle: '机场值机与登机',
    keyTip: '想要靠窗座位说 May I have a window seat, please?；安全带叫 seat belt。',
    lines: [
      { speaker: 'Staff', avatar: '👩‍✈️', side: 'left', en: 'Good morning! May I see your passport, please?', zh: '早上好！我可以看一下您的护照吗？' },
      { speaker: 'Mom', avatar: '👩', side: 'right', en: 'Sure! Here you are.', zh: '好的！给您。' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'May I have a window seat, please? I want to see the clouds!', zh: '我可以要一个靠窗的座位吗？我想看云朵！' },
      { speaker: 'Staff', avatar: '👩‍✈️', side: 'left', en: 'Of course! Your gate is Gate 12. Have a great flight!', zh: '当然可以！您的登机口是 12 号，祝旅途愉快！' },
    ],
  },
  {
    id: 'directions',
    cat: 'travel',
    emoji: '🗺️',
    title: 'Asking for Directions',
    zhTitle: '街头礼貌问路',
    keyTip: '指路三大动词短语：go straight（直走）、turn left（左转）、turn right（右转）。',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Excuse me, how can I get to the park?', zh: '打扰一下，去公园怎么走？' },
      { speaker: 'Lady', avatar: '👩', side: 'right', en: 'Walk straight for two blocks, then turn right.', zh: '一直走两个路口，然后向右转。' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Is it far from here?', zh: '离这里远吗？' },
      { speaker: 'Lady', avatar: '👩', side: 'right', en: 'No, it is only five minutes on foot!', zh: '不远，走路只要五分钟！' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Got it! Thank you very much!', zh: '明白啦！非常感谢！' },
    ],
  },
  {
    id: 'time',
    cat: 'travel',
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

  /* ===================== 2. 校园学习 (5) ===================== */
  {
    id: 'greet',
    cat: 'school',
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
    cat: 'school',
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
    id: 'subject',
    cat: 'school',
    emoji: '📖',
    title: 'Favorite Subject',
    zhTitle: '聊最喜欢的课',
    keyTip: '问最喜欢什么用 What is your favorite...?，说明原因用 Because it is fun!。',
    lines: [
      { speaker: 'Girl', avatar: '👧', side: 'left', en: 'What is your favorite subject at school?', zh: '你在学校最喜欢哪门课？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'I like math and art! How about you?', zh: '我喜欢数学和美术！你呢？' },
      { speaker: 'Girl', avatar: '👧', side: 'left', en: 'My favorite subject is music. I love singing!', zh: '我最喜欢音乐课，我超爱唱歌！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Cool! I like drawing fast trains in art class!', zh: '真酷！我喜欢在美术课上画飞快的电车！' },
    ],
  },
  {
    id: 'library',
    cat: 'school',
    emoji: '📚',
    title: 'At the Library',
    zhTitle: '图书馆借绘本',
    keyTip: '图书馆里保持安静说 Please be quiet.；问“在哪里找书”用 Where can I find...?。',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Excuse me, where can I find books about trains?', zh: '打扰一下，哪里可以找到关于电车的书？' },
      { speaker: 'Librarian', avatar: '👩‍🏫', side: 'right', en: 'They are on the second shelf, next to the maps.', zh: '在第二排书架上，就在地图旁边。' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Can I borrow this picture book?', zh: '我可以借这本绘本吗？' },
      { speaker: 'Librarian', avatar: '👩‍🏫', side: 'right', en: 'Yes! Please return it in two weeks. Enjoy reading!', zh: '可以！请两周内归还。祝你阅读愉快！' },
    ],
  },
  {
    id: 'playground',
    cat: 'school',
    emoji: '⚽',
    title: 'After School Play',
    zhTitle: '放学一起玩耍',
    keyTip: '邀请伙伴做某事用 Do you want to...? 或 Let us...!；夸奖对方说 Great job!。',
    lines: [
      { speaker: 'Tom', avatar: '👦', side: 'left', en: 'School is over! Do you want to play soccer?', zh: '放学啦！你想去踢足球吗？' },
      { speaker: 'Leo', avatar: '🧒', side: 'right', en: 'Yes, I would love to! Pass me the ball!', zh: '好呀，我超想！把球传给我！' },
      { speaker: 'Tom', avatar: '👦', side: 'left', en: 'Here it comes! Kick it into the goal!', zh: '球来啦！把它踢进球门！' },
      { speaker: 'Leo', avatar: '🧒', side: 'right', en: 'Goal! High five! That was so much fun!', zh: '进球啦！击个掌！太好玩了！' },
    ],
  },

  /* ===================== 3. 居家生活 (5) ===================== */
  {
    id: 'morning',
    cat: 'home',
    emoji: '🌅',
    title: 'Good Morning!',
    zhTitle: '早起洗漱吃早餐',
    keyTip: '起床 wake up、刷牙 brush my teeth、吃早餐 eat breakfast，都是每天高频短语！',
    lines: [
      { speaker: 'Mom', avatar: '👩', side: 'left', en: 'Good morning, sweetie! Time to wake up!', zh: '早上好，宝贝！该起床啦！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Good morning, Mom! Five more minutes, please.', zh: '早上好妈妈！再让我睡五分钟嘛。' },
      { speaker: 'Mom', avatar: '👩', side: 'left', en: 'Breakfast is ready! Eggs, bread, and warm milk.', zh: '早餐做好啦！有鸡蛋、面包和热牛奶。' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Yum! I will brush my teeth and wash my face right now!', zh: '好香呀！我马上去刷牙洗脸！' },
    ],
  },
  {
    id: 'tidy',
    cat: 'home',
    emoji: '🧹',
    title: 'Tidying the Room',
    zhTitle: '收拾玩具与书桌',
    keyTip: '把东西收好叫 put away；表示方位常用 in the box（盒子里）、on the desk（桌子上）。',
    lines: [
      { speaker: 'Mom', avatar: '👩', side: 'left', en: 'Look at your room! Your toys are everywhere.', zh: '看看你的房间！玩具丢得到处都是。' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Sorry, Mom. I will put them away right now.', zh: '对不起妈妈，我马上把它们收好。' },
      { speaker: 'Mom', avatar: '👩', side: 'left', en: 'Put the toy trains in the blue box and books on the shelf.', zh: '把玩具电车放进蓝盒子里，书放到书架上。' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'All done! My room looks so clean now!', zh: '全部收好啦！我的房间现在好整洁！' },
    ],
  },
  {
    id: 'family',
    cat: 'home',
    emoji: '👨‍👩‍👦',
    title: 'My Happy Family',
    zhTitle: '介绍我的家人',
    keyTip: '介绍家庭成员用 This is my...；问“家里有几口人”用 How many people are in your family?。',
    lines: [
      { speaker: 'Lily', avatar: '👧', side: 'left', en: 'Is that a photo of your family?', zh: '那是你们全家的照片吗？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Yes! There are three people in my family.', zh: '是的！我家有三口人。' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'This is my dad. He is tall and kind. And this is my mom.', zh: '这是我爸爸，他又高又温柔。这是我妈妈。' },
      { speaker: 'Lily', avatar: '👧', side: 'left', en: 'What a warm and happy family!', zh: '真是一个温暖又幸福的家庭！' },
    ],
  },
  {
    id: 'birthday',
    cat: 'home',
    emoji: '🎂',
    title: 'Happy Birthday!',
    zhTitle: '生日派对送礼物',
    keyTip: '祝生日快乐说 Happy birthday!；许个愿叫 make a wish，吹蜡烛叫 blow out the candles。',
    lines: [
      { speaker: 'Friends', avatar: '🎉', side: 'left', en: 'Happy birthday to you! This gift is for you!', zh: '祝你生日快乐！这个礼物送给你！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Wow, thank you! Can I open it now?', zh: '哇，谢谢你们！我现在可以打开吗？' },
      { speaker: 'Friends', avatar: '🎉', side: 'left', en: 'Sure! And do not forget to make a wish!', zh: '当然可以！别忘了许个愿哦！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'A Shinkansen model! This is the best birthday ever!', zh: '是一辆新干线模型！这是最棒的生日啦！' },
    ],
  },
  {
    id: 'bedtime',
    cat: 'home',
    emoji: '🌙',
    title: 'Bedtime Story',
    zhTitle: '睡前故事与晚安',
    keyTip: '睡前道晚安说 Good night! Sweet dreams!（晚安，做个好梦！）；turn off the light 是关灯。',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Dad, can you read me a story before bed?', zh: '爸爸，睡前能给我讲一个故事吗？' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'Of course! Which book do you want tonight?', zh: '当然可以！今晚你想听哪本书？' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'The story about the little train that climbed the mountain!', zh: '那个小火车爬上高山的故事！' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'Great choice! Let us turn off the big light after the story. Sweet dreams!', zh: '选得真好！讲完故事我们就关大灯。做个好梦！' },
    ],
  },

  /* ===================== 4. 美食购物 (5) ===================== */
  {
    id: 'food',
    cat: 'food',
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
    cat: 'food',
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
    id: 'fruit',
    cat: 'food',
    emoji: '🍓',
    title: 'At the Fruit Shop',
    zhTitle: '水果店买水果',
    keyTip: '问“有多少”用 How many + 复数名词；夸水果新鲜甜美用 fresh and sweet！',
    lines: [
      { speaker: 'Owner', avatar: '👩‍🌾', side: 'left', en: 'Hello! The strawberries and apples are very fresh today!', zh: '你好！今天的草莓和苹果都非常新鲜！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'They look yummy! Can I have four red apples, please?', zh: '看起来好好吃！请问可以给我四个红苹果吗？' },
      { speaker: 'Owner', avatar: '👩‍🌾', side: 'left', en: 'Sure! Anything else?', zh: '好的！还要别的吗？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'One box of sweet strawberries, too! Thank you!', zh: '再来一盒甜甜的草莓！谢谢您！' },
    ],
  },
  {
    id: 'icecream',
    cat: 'food',
    emoji: '🍦',
    title: 'Ice Cream Time',
    zhTitle: '选冰淇淋口味',
    keyTip: '问“哪种口味”用 Which flavor do you like?；cone 是蛋筒，cup 是杯装。',
    lines: [
      { speaker: 'Clerk', avatar: '🧑‍🍳', side: 'left', en: 'Hi there! Which flavor of ice cream would you like?', zh: '嗨！你想要什么口味的冰淇淋？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Hmm... I like chocolate and strawberry!', zh: '嗯……我喜欢巧克力味和草莓味！' },
      { speaker: 'Clerk', avatar: '🧑‍🍳', side: 'left', en: 'Would you like a cup or a cone?', zh: '你要杯装还是蛋筒？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'A cone, please! Wow, it is cold and delicious!', zh: '请给我蛋筒！哇，冰冰凉凉好好吃！' },
    ],
  },
  {
    id: 'bento',
    cat: 'food',
    emoji: '🍱',
    title: 'Shinkansen Bento!',
    zhTitle: '吃新干线便当',
    keyTip: '问“里面有什么”用 What is inside?；表达“我饿了”说 I am hungry!。',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Dad, I am hungry! Can we eat our train bento now?', zh: '爸爸，我饿了！我们现在可以吃火车便当吗？' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'Sure! Look at the box—it looks just like the Hayabusa train!', zh: '当然！看这个盒子——长得跟隼号新干线一模一样！' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'What is inside? Rice balls, eggs, and little sausages!', zh: '里面有什么？饭团、鸡蛋还有小香肠！' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'Let us eat while watching the mountains outside the window!', zh: '我们一边看窗外的大山一边吃吧！' },
    ],
  },

  /* ===================== 5. 自然与健康 (4) ===================== */
  {
    id: 'weather',
    cat: 'nature',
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
  {
    id: 'zoo',
    cat: 'nature',
    emoji: '🐼',
    title: 'At the Zoo',
    zhTitle: '动物园看动物',
    keyTip: '描述动物外貌用 It has + 特征（long neck 长脖子 / big ears 大耳朵），正在吃用 is eating！',
    lines: [
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'Look at that giraffe! It has such a long neck!', zh: '快看那只长颈鹿！它的脖子好长呀！' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'Yes! And over there, the panda is eating bamboo.', zh: '是呀！那边的大熊猫正在吃竹子呢。' },
      { speaker: 'Boy', avatar: '👦', side: 'left', en: 'It is black and white and so cute! Can we feed it?', zh: '它黑白相间的好可爱！我们可以喂它吗？' },
      { speaker: 'Dad', avatar: '👨', side: 'right', en: 'No, look at the sign: Do not feed the animals. Let us take a photo!', zh: '不行哦，看牌子上写着“请勿投喂动物”。我们合张影吧！' },
    ],
  },
  {
    id: 'pet',
    cat: 'nature',
    emoji: '🐶',
    title: 'My Cute Pet',
    zhTitle: '聊可爱的小宠物',
    keyTip: '问“你养宠物吗”用 Do you have a pet?；介绍能力用 It can run fast / jump high!。',
    lines: [
      { speaker: 'Girl', avatar: '👧', side: 'left', en: 'Do you have a pet at home?', zh: '你家里养宠物了吗？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Yes, I have a small brown puppy named Coco!', zh: '养了，我有一只棕色的小狗，叫可可！' },
      { speaker: 'Girl', avatar: '👧', side: 'left', en: 'Aww! What can Coco do?', zh: '好可爱！可可会做什么呀？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'He can run very fast and catch a ball! He is my best friend.', zh: '它能跑得飞快还会接球！它是我最好的朋友。' },
    ],
  },
  {
    id: 'doctor',
    cat: 'nature',
    emoji: '🏥',
    title: 'Seeing the Doctor',
    zhTitle: '看医生表达感受',
    keyTip: '关切询问用 What is wrong?（怎么啦？）；表达感冒/发烧说 I have a cold / a fever。',
    lines: [
      { speaker: 'Doctor', avatar: '👩‍⚕️', side: 'left', en: 'Hello, little boy! What is wrong today?', zh: '你好小朋友！今天哪里不舒服呀？' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'I have a cough and a sore throat.', zh: '我有点咳嗽，喉咙也痛。' },
      { speaker: 'Doctor', avatar: '👩‍⚕️', side: 'left', en: 'Open your mouth and say "Ah". It is just a small cold.', zh: '张开嘴巴说“啊”。只是小感冒哦。' },
      { speaker: 'Doctor', avatar: '👩‍⚕️', side: 'left', en: 'Drink lots of warm water and get some good rest!', zh: '多喝温水，好好休息！' },
      { speaker: 'Boy', avatar: '👦', side: 'right', en: 'Okay, thank you, Doctor!', zh: '好的，谢谢医生！' },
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
    tag: 'a / an 辨析',
    sentence: 'I eat ___ egg for breakfast.',
    zh: '我早饭吃一个鸡蛋。',
    options: ['an', 'a', 'are', 'two'],
    ans: 'an',
    explain: 'egg 以元音音素 /e/ 开头，所以前面必须用 an（an egg）！',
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
    tag: '名词复数',
    sentence: 'Please put the toys in those two ___.',
    zh: '请把玩具放进那两个盒子里。',
    options: ['boxes', 'box', 'boxs', 'a box'],
    ans: 'boxes',
    explain: 'box 以 x 结尾，变复数要加 es → boxes！',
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
    tag: '正在进行时',
    sentence: 'Look! The panda is ___ bamboo.',
    zh: '快看！大熊猫正在吃竹子。',
    options: ['eating', 'eat', 'eats', 'ate'],
    ans: 'eating',
    explain: 'is + 动词ing 表示「正在吃」，所以选 eating！',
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
  {
    tag: '情景应答',
    sentence: '— Happy birthday to you!  — ___',
    zh: '— 祝你生日快乐！ — 非常感谢！',
    options: ['Thank you!', 'Good night!', 'I am sorry.', 'Turn right!'],
    ans: 'Thank you!',
    explain: '收到生日祝福时，礼貌回答 Thank you!（谢谢！）',
  },
  {
    tag: '情景应答',
    sentence: '— What is the weather like today?  — ___',
    zh: '— 今天天气怎么样？ — 晴朗又暖和！',
    options: ['It is sunny and warm!', 'I am eight years old.', 'Platform three!', 'Here you are.'],
    ans: 'It is sunny and warm!',
    explain: '回答天气用 It is + 天气形容词（sunny / rainy / warm）！',
  },
  {
    tag: '情景应答',
    sentence: '— May I have a window seat, please?  — ___',
    zh: '— 请问我可以要靠窗座位吗？ — 当然可以！',
    options: ['Of course!', 'Good morning!', 'Sweet dreams!', 'I like math.'],
    ans: 'Of course!',
    explain: '答应别人的礼貌请求常用 Sure! 或 Of course!（当然可以！）',
  },
  {
    tag: '情景应答',
    sentence: '— Good night, sweetie!  — ___',
    zh: '— 晚安，宝贝！ — 晚安，做个好梦！',
    options: ['Good night! Sweet dreams!', 'Nice to meet you!', 'How much is it?', 'Pass me the ball!'],
    ans: 'Good night! Sweet dreams!',
    explain: '睡前互相道晚安说 Good night! Sweet dreams!（晚安，好梦！）',
  },
  {
    tag: '情景应答',
    sentence: '— What is your favorite subject?  — ___',
    zh: '— 你最喜欢什么科目？ — 我喜欢数学和美术！',
    options: ['I like math and art!', 'It is eight fifteen.', 'Go straight!', 'I have a cold.'],
    ans: 'I like math and art!',
    explain: '问最喜欢的学科（subject），回答具体的科目（math / art / music / English）！',
  },
];
