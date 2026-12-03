import { addStars } from '../../core/stars';
import { beep, confetti } from '../../core/sfx';
import { stopAllSpeech } from '../../core/speech';
import { speakRichJaParts as speakJaParts } from '../../core/aiTts';
import { clearAppTimers, scheduleTask } from '../../core/timers';
import { scrollCardIntoView, shuffle } from '../../core/dom';
import { recordEvent, recordWrong } from '../../core/telemetry';
import { getCachedKanaStrokes, loadKanaStrokes, mountKanaStrokeBox } from './kanaStrokeBox';
import { createTrainsController } from './trainsView';

/* ===================== 日语：平假名 · 片假名 · 词语短句 ===================== */
export const HIRA_DATA = [
  {k:'あ',r:'a'},{k:'い',r:'i'},{k:'う',r:'u'},{k:'え',r:'e'},{k:'お',r:'o'},
  {k:'か',r:'ka'},{k:'き',r:'ki'},{k:'く',r:'ku'},{k:'け',r:'ke'},{k:'こ',r:'ko'},
  {k:'さ',r:'sa'},{k:'し',r:'shi'},{k:'す',r:'su'},{k:'せ',r:'se'},{k:'そ',r:'so'},
  {k:'た',r:'ta'},{k:'ち',r:'chi'},{k:'つ',r:'tsu'},{k:'て',r:'te'},{k:'と',r:'to'},
  {k:'な',r:'na'},{k:'に',r:'ni'},{k:'ぬ',r:'nu'},{k:'ね',r:'ne'},{k:'の',r:'no'},
  {k:'は',r:'ha'},{k:'ひ',r:'hi'},{k:'ふ',r:'fu'},{k:'へ',r:'he'},{k:'ほ',r:'ho'},
  {k:'ま',r:'ma'},{k:'み',r:'mi'},{k:'む',r:'mu'},{k:'め',r:'me'},{k:'も',r:'mo'},
  {k:'や',r:'ya'},{k:'ゆ',r:'yu'},{k:'よ',r:'yo'},
  {k:'ら',r:'ra'},{k:'り',r:'ri'},{k:'る',r:'ru'},{k:'れ',r:'re'},{k:'ろ',r:'ro'},
  {k:'わ',r:'wa'},{k:'を',r:'wo'},{k:'ん',r:'n'}
];
export const KATA_DATA = [
  {k:'ア',r:'a'},{k:'イ',r:'i'},{k:'ウ',r:'u'},{k:'エ',r:'e'},{k:'オ',r:'o'},
  {k:'カ',r:'ka'},{k:'キ',r:'ki'},{k:'ク',r:'ku'},{k:'ケ',r:'ke'},{k:'コ',r:'ko'},
  {k:'サ',r:'sa'},{k:'シ',r:'shi'},{k:'ス',r:'su'},{k:'セ',r:'se'},{k:'ソ',r:'so'},
  {k:'タ',r:'ta'},{k:'チ',r:'chi'},{k:'ツ',r:'tsu'},{k:'テ',r:'te'},{k:'ト',r:'to'},
  {k:'ナ',r:'na'},{k:'ニ',r:'ni'},{k:'ヌ',r:'nu'},{k:'ネ',r:'ne'},{k:'ノ',r:'no'},
  {k:'ハ',r:'ha'},{k:'ヒ',r:'hi'},{k:'フ',r:'fu'},{k:'ヘ',r:'he'},{k:'ホ',r:'ho'},
  {k:'マ',r:'ma'},{k:'ミ',r:'mi'},{k:'ム',r:'mu'},{k:'メ',r:'me'},{k:'モ',r:'mo'},
  {k:'ヤ',r:'ya'},{k:'ユ',r:'yu'},{k:'ヨ',r:'yo'},
  {k:'ラ',r:'ra'},{k:'リ',r:'ri'},{k:'ル',r:'ru'},{k:'レ',r:'re'},{k:'ロ',r:'ro'},
  {k:'ワ',r:'wa'},{k:'ヲ',r:'wo'},{k:'ン',r:'n'}
];
/* 四步教学数据（发音提示 / 配图例词 / 3 个常用词 / 对应短句），平假名与片假名各自独立 */
export const KA_LESSONS = {"hira":[{"tip":"像汉字“安”的草书，张大嘴巴读 a","ex":{"e":"🍬","w":"あめ","r":"ame","z":"糖果"},"words":[{"w":"あさ","r":"asa","z":"早上"},{"w":"あか","r":"aka","z":"红色"},{"w":"あし","r":"ashi","z":"脚"}],"sent":{"j":"あまい あめが すきです。","r":"amai ame ga suki desu.","z":"我喜欢吃甜甜的糖果。"}},{"tip":"像汉字“以”的左边，嘴角向两边拉开读 i","ex":{"e":"🐶","w":"いぬ","r":"inu","z":"小狗"},"words":[{"w":"いちご","r":"ichigo","z":"草莓"},{"w":"いす","r":"isu","z":"椅子"},{"w":"いえ","r":"ie","z":"房子"}],"sent":{"j":"いぬが いっしょに あそびます。","r":"inu ga issho ni asobimasu.","z":"小狗和我一起玩。"}},{"tip":"像汉字“宇”的草书，双唇微收不嘟太紧读 u","ex":{"e":"🐰","w":"うさぎ","r":"usagi","z":"兔子"},"words":[{"w":"うみ","r":"umi","z":"大海"},{"w":"うた","r":"uta","z":"歌"},{"w":"うし","r":"ushi","z":"奶牛"}],"sent":{"j":"しろい うさぎが はねます。","r":"shiroi usagi ga hanemasu.","z":"小白兔蹦蹦跳。"}},{"tip":"像汉字“衣”的草书，口型半开读 e","ex":{"e":"🚉","w":"えき","r":"eki","z":"车站"},"words":[{"w":"えんぴつ","r":"enpitsu","z":"铅笔"},{"w":"えほん","r":"ehon","z":"绘本"},{"w":"えがお","r":"egao","z":"笑脸"}],"sent":{"j":"えきで でんしゃを みます。","r":"eki de densha o mimasu.","z":"我在车站看电车。"}},{"tip":"像汉字“於”的草书，嘴唇收圆读 o","ex":{"e":"🍙","w":"おにぎり","r":"onigiri","z":"饭团"},"words":[{"w":"おと","r":"oto","z":"声音"},{"w":"おちゃ","r":"ocha","z":"茶"},{"w":"おはよう","r":"ohayō","z":"早上好"}],"sent":{"j":"おいしい おにぎりを たべます。","r":"oishii onigiri o tabemasu.","z":"我吃美味的饭团。"}},{"tip":"像汉字“加”的草书，k + a 拼读 ka","ex":{"e":"☂️","w":"かさ","r":"kasa","z":"雨伞"},"words":[{"w":"かめ","r":"kame","z":"乌龟"},{"w":"かに","r":"kani","z":"螃蟹"},{"w":"かばん","r":"kaban","z":"书包"}],"sent":{"j":"あめの ひは かさを さします。","r":"ame no hi wa kasa o sashimasu.","z":"下雨天要撑雨伞。"}},{"tip":"像一把小钥匙（key），读作 ki","ex":{"e":"🦊","w":"きつね","r":"kitsune","z":"狐狸"},"words":[{"w":"きって","r":"kitte","z":"邮票"},{"w":"きいろ","r":"kiiro","z":"黄色"},{"w":"きのこ","r":"kinoko","z":"蘑菇"}],"sent":{"j":"もりに きつねが います。","r":"mori ni kitsune ga imasu.","z":"森林里有一只小狐狸。"}},{"tip":"像张开的小鸟嘴巴“<”，读作 ku","ex":{"e":"🐻","w":"くま","r":"kuma","z":"小熊"},"words":[{"w":"くつ","r":"kutsu","z":"鞋子"},{"w":"くも","r":"kumo","z":"云朵"},{"w":"くるま","r":"kuruma","z":"小汽车"}],"sent":{"j":"おおきい くまが ねています。","r":"ōkii kuma ga nete imasu.","z":"大熊正在睡觉。"}},{"tip":"像汉字“计”的草书，读作 ke","ex":{"e":"🌅","w":"けさ","r":"kesa","z":"今天早上"},"words":[{"w":"けしごむ","r":"keshigomu","z":"橡皮擦"},{"w":"けむし","r":"kemushi","z":"毛毛虫"},{"w":"とけい","r":"tokei","z":"时钟"}],"sent":{"j":"けさ はやく おきました。","r":"kesa hayaku okimashita.","z":"今天早上我起得很早。"}},{"tip":"像两条弯弯的小鱼，读作 ko","ex":{"e":"🧒","w":"こども","r":"kodomo","z":"小朋友"},"words":[{"w":"こえ","r":"koe","z":"声音"},{"w":"こま","r":"koma","z":"陀螺"},{"w":"ねこ","r":"neko","z":"小猫"}],"sent":{"j":"こどもが げんきに あそびます。","r":"kodomo ga genki ni asobimasu.","z":"小朋友们开心地玩耍。"}},{"tip":"像汉字“左”的草书，注意一笔弯钩，读作 sa","ex":{"e":"🐟","w":"さかな","r":"sakana","z":"小鱼"},"words":[{"w":"さくら","r":"sakura","z":"樱花"},{"w":"さる","r":"saru","z":"猴子"},{"w":"かさ","r":"kasa","z":"雨伞"}],"sent":{"j":"さかなが すいすい およぎます。","r":"sakana ga suisui oyogimasu.","z":"小鱼自由自在地游来游去。"}},{"tip":"像一根钓鱼钩，读作 shi（类似“西”）","ex":{"e":"🦁","w":"しか","r":"shika","z":"小鹿"},"words":[{"w":"しお","r":"shio","z":"盐"},{"w":"しろ","r":"shiro","z":"白色"},{"w":"ほし","r":"hoshi","z":"星星"}],"sent":{"j":"こうえんに しかが います。","r":"kōen ni shika ga imasu.","z":"公园里有一只小鹿。"}},{"tip":"像绕了一圈的小弹簧，读作 su","ex":{"e":"🍣","w":"すし","r":"sushi","z":"寿司"},"words":[{"w":"すいか","r":"suika","z":"西瓜"},{"w":"すずめ","r":"suzume","z":"麻雀"},{"w":"いす","r":"isu","z":"椅子"}],"sent":{"j":"わたしは すしが だいすきです。","r":"watashi wa sushi ga daisuki desu.","z":"我最喜欢吃寿司了。"}},{"tip":"像汉字“世”的草书，读作 se","ex":{"e":"🌍","w":"せかい","r":"sekai","z":"世界"},"words":[{"w":"せみ","r":"semi","z":"知了"},{"w":"せんせい","r":"sensei","z":"老师"},{"w":"せなか","r":"senaka","z":"后背"}],"sent":{"j":"せかいは とても ひろいです。","r":"sekai wa totemo hiroi desu.","z":"世界非常广阔。"}},{"tip":"像一条弯弯曲曲的小路，读作 so","ex":{"e":"🌤️","w":"そら","r":"sora","z":"天空"},"words":[{"w":"そと","r":"soto","z":"外面"},{"w":"そば","r":"soba","z":"荞麦面"},{"w":"あそぶ","r":"asobu","z":"玩耍"}],"sent":{"j":"あおい そらが きれいです。","r":"aoi sora ga kirei desu.","z":"蓝蓝的天空真漂亮。"}},{"tip":"像汉字“太”的草书，左边是“十”右边像“こ”，读作 ta","ex":{"e":"🐙","w":"たこ","r":"tako","z":"章鱼"},"words":[{"w":"たまご","r":"tamago","z":"鸡蛋"},{"w":"たいよう","r":"taiyō","z":"太阳"},{"w":"うた","r":"uta","z":"歌"}],"sent":{"j":"あかい たこが うみに います。","r":"akai tako ga umi ni imasu.","z":"红红的章鱼在大海里。"}},{"tip":"像数字“5”，读作 chi（类似“七”）","ex":{"e":"🗺️","w":"ちず","r":"chizu","z":"地图"},"words":[{"w":"ちいさい","r":"chiisai","z":"小小的"},{"w":"いちご","r":"ichigo","z":"草莓"},{"w":"くち","r":"kuchi","z":"嘴巴"}],"sent":{"j":"ちずを みて たんけんします。","r":"chizu o mite tanken shimasu.","z":"看着地图去探险吧。"}},{"tip":"像一朵弯弯的小海浪，读作 tsu（类似“次”）","ex":{"e":"🌙","w":"つき","r":"tsuki","z":"月亮"},"words":[{"w":"つくえ","r":"tsukue","z":"书桌"},{"w":"つみき","r":"tsumiki","z":"积木"},{"w":"くつ","r":"kutsu","z":"鞋子"}],"sent":{"j":"まるい つきが ひかっています。","r":"marui tsuki ga hikatte imasu.","z":"圆圆的月亮在发光。"}},{"tip":"像一只伸出来的手，读作 te","ex":{"e":"✉️","w":"てがみ","r":"tegami","z":"信件"},"words":[{"w":"て","r":"te","z":"手"},{"w":"てんき","r":"tenki","z":"天气"},{"w":"きって","r":"kitte","z":"邮票"}],"sent":{"j":"ともだちに てがみを かきます。","r":"tomodachi ni tegami o kakimasu.","z":"我给好朋友写信。"}},{"tip":"像一根胡萝卜插着小叶子，读作 to","ex":{"e":"🐦","w":"とり","r":"tori","z":"小鸟"},"words":[{"w":"とけい","r":"tokei","z":"时钟"},{"w":"とら","r":"tora","z":"老虎"},{"w":"おと","r":"oto","z":"声音"}],"sent":{"j":"ちいさい とりが うたいます。","r":"chiisai tori ga utaimasu.","z":"小鸟在唱歌。"}},{"tip":"像汉字“奈”的草书，读作 na","ex":{"e":"☀️","w":"なつ","r":"natsu","z":"夏天"},"words":[{"w":"なし","r":"nashi","z":"梨子"},{"w":"なまえ","r":"namae","z":"名字"},{"w":"はな","r":"hana","z":"花朵"}],"sent":{"j":"なつは うみで あそびます。","r":"natsu wa umi de asobimasu.","z":"夏天我们在海边玩。"}},{"tip":"像汉字“仁”的草书，读作 ni","ex":{"e":"🌈","w":"にじ","r":"niji","z":"彩虹"},"words":[{"w":"にく","r":"niku","z":"肉"},{"w":"にわ","r":"niwa","z":"院子"},{"w":"かに","r":"kani","z":"螃蟹"}],"sent":{"j":"そらに きれいな にじが でました。","r":"sora ni kirei na niji ga demashita.","z":"天空中出现了美丽的彩虹。"}},{"tip":"像汉字“奴”的草书，尾巴打了个小圈，读作 nu","ex":{"e":"🧸","w":"ぬいぐるみ","r":"nuigurumi","z":"毛绒玩具"},"words":[{"w":"ぬの","r":"nuno","z":"布"},{"w":"ぬりえ","r":"nurie","z":"涂色画"},{"w":"いぬ","r":"inu","z":"小狗"}],"sent":{"j":"くまの ぬいぐるみを だきます。","r":"kuma no nuigurumi o dakimasu.","z":"我抱着小熊毛绒玩具。"}},{"tip":"像小猫卷起来的尾巴，读作 ne","ex":{"e":"🐱","w":"ねこ","r":"neko","z":"小猫"},"words":[{"w":"ねずみ","r":"nezumi","z":"小老鼠"},{"w":"ねる","r":"neru","z":"睡觉"},{"w":"ふね","r":"fune","z":"小船"}],"sent":{"j":"かわいい ねこが ないています。","r":"kawaii neko ga naite imasu.","z":"可爱的小猫在喵喵叫。"}},{"tip":"像一个圆圆的团子绕一圈，读作 no","ex":{"e":"🍙","w":"のり","r":"nori","z":"海苔"},"words":[{"w":"のむ","r":"nomu","z":"喝"},{"w":"のる","r":"noru","z":"乘坐"},{"w":"きのこ","r":"kinoko","z":"蘑菇"}],"sent":{"j":"おにぎりに のりを まきます。","r":"onigiri ni nori o makimasu.","z":"给饭团包上海苔。"}},{"tip":"像汉字“波”的草书，读作 ha","ex":{"e":"🌸","w":"はな","r":"hana","z":"花朵"},"words":[{"w":"はっぱ","r":"happa","z":"树叶"},{"w":"はち","r":"hachi","z":"蜜蜂"},{"w":"はし","r":"hashi","z":"筷子"}],"sent":{"j":"にわに はなが さきました。","r":"niwa ni hana ga sakimashita.","z":"院子里的花开了。"}},{"tip":"像笑眯眯的小嘴巴，读作 hi","ex":{"e":"🐥","w":"ひよこ","r":"hiyoko","z":"小鸡"},"words":[{"w":"ひと","r":"hito","z":"人"},{"w":"ひこうき","r":"hikōki","z":"飞机"},{"w":"ひまわり","r":"himawari","z":"向日葵"}],"sent":{"j":"きいろい ひよこが ぴよぴよ なきます。","r":"kiiroi hiyoko ga piyopiyo nakimasu.","z":"黄色的小鸡叽叽叫。"}},{"tip":"像一座富士山，双唇轻吹气读 fu（不咬下唇）","ex":{"e":"⛵","w":"ふね","r":"fune","z":"小船"},"words":[{"w":"ふゆ","r":"fuyu","z":"冬天"},{"w":"ふうせん","r":"fūsen","z":"气球"},{"w":"ふく","r":"fuku","z":"衣服"}],"sent":{"j":"おおきい ふねが うみを すすみます。","r":"ōkii fune ga umi o susumimasu.","z":"大船在大海上前进。"}},{"tip":"像一座尖尖的小山峰，读作 he","ex":{"e":"🏠","w":"へや","r":"heya","z":"房间"},"words":[{"w":"へび","r":"hebi","z":"小蛇"},{"w":"へそ","r":"heso","z":"肚脐"},{"w":"おへや","r":"oheya","z":"小房间"}],"sent":{"j":"わたしの へやは あかるいです。","r":"watashi no heya wa akarui desu.","z":"我的房间很明亮。"}},{"tip":"比“は”多了一横顶帽子，读作 ho","ex":{"e":"⭐","w":"ほし","r":"hoshi","z":"星星"},"words":[{"w":"ほん","r":"hon","z":"书本"},{"w":"ほたる","r":"hotaru","z":"萤火虫"},{"w":"えほん","r":"ehon","z":"绘本"}],"sent":{"j":"よぞらに ほしが きらきら ひかります。","r":"yozora ni hoshi ga kirakira hikarimasu.","z":"夜空中的星星一闪一闪发光。"}},{"tip":"像汉字“末”的草书，两横一竖打个结，读作 ma","ex":{"e":"🫘","w":"まめ","r":"mame","z":"豆子"},"words":[{"w":"まど","r":"mado","z":"窗户"},{"w":"まくら","r":"makura","z":"枕头"},{"w":"くま","r":"kuma","z":"小熊"}],"sent":{"j":"みどりの まめを たべます。","r":"midori no mame o tabemasu.","z":"我吃绿色的豆子。"}},{"tip":"像数字“21”连在一起，读作 mi","ex":{"e":"💧","w":"みず","r":"mizu","z":"水"},"words":[{"w":"みみ","r":"mimi","z":"耳朵"},{"w":"みかん","r":"mikan","z":"橘子"},{"w":"うみ","r":"umi","z":"大海"}],"sent":{"j":"つめたい みずを のみます。","r":"tsumetai mizu o nomimasu.","z":"我喝凉凉的水。"}},{"tip":"像一头小奶牛“哞”，读作 mu","ex":{"e":"🐞","w":"むし","r":"mushi","z":"小虫子"},"words":[{"w":"むら","r":"mura","z":"村庄"},{"w":"むぎ","r":"mugi","z":"麦子"},{"w":"ねむい","r":"nemui","z":"困了"}],"sent":{"j":"はっぱの うえに むしが います。","r":"happa no ue ni mushi ga imasu.","z":"树叶上有一只小虫子。"}},{"tip":"像一只圆圆的眼睛，读作 me","ex":{"e":"👓","w":"めがね","r":"megane","z":"眼镜"},"words":[{"w":"め","r":"me","z":"眼睛"},{"w":"あめ","r":"ame","z":"糖果"},{"w":"かめ","r":"kame","z":"乌龟"}],"sent":{"j":"おとうさんは めがねを かけます。","r":"otōsan wa megane o kakemasu.","z":"爸爸戴着眼镜。"}},{"tip":"像鱼钩上挂了两条鱼饵，读作 mo","ex":{"e":"🍑","w":"もも","r":"momo","z":"桃子"},"words":[{"w":"もり","r":"mori","z":"森林"},{"w":"くも","r":"kumo","z":"云朵"},{"w":"こども","r":"kodomo","z":"小朋友"}],"sent":{"j":"あまい ももは おいしいです。","r":"amai momo wa oishii desu.","z":"甜甜的桃子真好吃。"}},{"tip":"像汉字“也”的草书，读作 ya","ex":{"e":"⛰️","w":"やま","r":"yama","z":"高山"},"words":[{"w":"やさい","r":"yasai","z":"蔬菜"},{"w":"やぎ","r":"yagi","z":"山羊"},{"w":"へや","r":"heya","z":"房间"}],"sent":{"j":"たかい やまが みえます。","r":"takai yama ga miemasu.","z":"能看见高高的山。"}},{"tip":"像一条游动的小鱼，读作 yu","ex":{"e":"❄️","w":"ゆき","r":"yuki","z":"雪花"},"words":[{"w":"ゆび","r":"yubi","z":"手指"},{"w":"ゆめ","r":"yume","z":"梦"},{"w":"ふゆ","r":"fuyu","z":"冬天"}],"sent":{"j":"ふゆに ゆきが ふります。","r":"fuyu ni yuki ga furimasu.","z":"冬天会下雪。"}},{"tip":"像一个小音符“♪”，读作 yo","ex":{"e":"🌃","w":"よる","r":"yoru","z":"夜晚"},"words":[{"w":"よむ","r":"yomu","z":"阅读"},{"w":"ひよこ","r":"hiyoko","z":"小鸡"},{"w":"つよい","r":"tsuyoi","z":"强壮"}],"sent":{"j":"よるは はやく ねます。","r":"yoru wa hayaku nemasu.","z":"晚上我要早点睡觉。"}},{"tip":"像数字“5”戴了顶小帽子，舌尖轻弹读 ra","ex":{"e":"🎺","w":"らっぱ","r":"rappa","z":"小喇叭"},"words":[{"w":"らいおん","r":"raion","z":"狮子"},{"w":"そら","r":"sora","z":"天空"},{"w":"とら","r":"tora","z":"老虎"}],"sent":{"j":"らっぱを ぷっぷと ふきます。","r":"rappa o puppu to fukimasu.","z":"我嘀嘀嗒嗒吹小喇叭。"}},{"tip":"像汉字“利”的右边，两竖轻轻弯曲，读作 ri","ex":{"e":"🍎","w":"りんご","r":"ringo","z":"苹果"},"words":[{"w":"りす","r":"risu","z":"松鼠"},{"w":"とり","r":"tori","z":"小鸟"},{"w":"もり","r":"mori","z":"森林"}],"sent":{"j":"あかい りんごを たべます。","r":"akai ringo o tabemasu.","z":"我吃红红的苹果。"}},{"tip":"像数字“3”下面绕了个小圈，读作 ru","ex":{"e":"🐒","w":"さる","r":"saru","z":"小猴子"},"words":[{"w":"くるま","r":"kuruma","z":"小汽车"},{"w":"よる","r":"yoru","z":"夜晚"},{"w":"はる","r":"haru","z":"春天"}],"sent":{"j":"さるが きに のぼります。","r":"saru ga ki ni noborimasu.","z":"小猴子爬到了树上。"}},{"tip":"像“ね”把小圈伸直了，读作 re","ex":{"e":"🍋","w":"れもん","r":"remon","z":"柠檬"},"words":[{"w":"れきし","r":"rekishi","z":"历史"},{"w":"うれしい","r":"ureshii","z":"开心"},{"w":"きれい","r":"kirei","z":"漂亮"}],"sent":{"j":"きいろい れもんは すっぱいです。","r":"kiiroi remon wa suppai desu.","z":"黄黄的柠檬酸酸的。"}},{"tip":"像数字“3”，没有小尾巴圈，读作 ro","ex":{"e":"6️⃣","w":"ろく","r":"roku","z":"数字六"},"words":[{"w":"しろ","r":"shiro","z":"白色"},{"w":"くろ","r":"kuro","z":"黑色"},{"w":"いろ","r":"iro","z":"颜色"}],"sent":{"j":"りんごが ろくこ あります。","r":"ringo ga rokuko arimasu.","z":"这里有六个苹果。"}},{"tip":"像“れ”把右边弯成一个圆肚子，读作 wa","ex":{"e":"🐊","w":"わに","r":"wani","z":"鳄鱼"},"words":[{"w":"わたし","r":"watashi","z":"我"},{"w":"かわ","r":"kawa","z":"小河"},{"w":"にわ","r":"niwa","z":"院子"}],"sent":{"j":"かわに わにが います。","r":"kawa ni wani ga imasu.","z":"河里有一只鳄鱼。"}},{"tip":"专门用来连接动作和对象的助词，现在读作 o","ex":{"e":"📖","w":"ほんを よむ","r":"hon o yomu","z":"读书"},"words":[{"w":"みずを のむ","r":"mizu o nomu","z":"喝水"},{"w":"てを あらう","r":"te o arau","z":"洗手"},{"w":"うたを うたう","r":"uta o utau","z":"唱歌"}],"sent":{"j":"まいにち ほんを よみます。","r":"mainichi hon o yomimasu.","z":"我每天都读书。"}},{"tip":"像英文字母“h”，放在词的后面发鼻音 n","ex":{"e":"🍊","w":"みかん","r":"mikan","z":"橘子"},"words":[{"w":"ほん","r":"hon","z":"书本"},{"w":"ぱん","r":"pan","z":"面包"},{"w":"でんしゃ","r":"densha","z":"电车"}],"sent":{"j":"あまい みかんを たべます。","r":"amai mikan o tabemasu.","z":"我吃甜甜的橘子。"}}],"kata":[{"tip":"像汉字“阿”的左耳旁，张大嘴巴读 a","ex":{"e":"🍦","w":"アイス","r":"aisu","z":"冰淇淋"},"words":[{"w":"アニメ","r":"anime","z":"动画片"},{"w":"アプリ","r":"apuri","z":"应用程序"},{"w":"ドア","r":"doa","z":"门"}],"sent":{"j":"つめたい アイスが たべたいです。","r":"tsumetai aisu ga tabetai desu.","z":"我想吃冰凉的冰淇淋。"}},{"tip":"像汉字“伊”的单人旁，嘴角拉开读 i","ex":{"e":"🎧","w":"イヤホン","r":"iyahon","z":"耳机"},"words":[{"w":"イルカ","r":"iruka","z":"海豚"},{"w":"イベント","r":"ibento","z":"活动"},{"w":"トイレ","r":"toire","z":"洗手间"}],"sent":{"j":"イヤホンで おんがくを ききます。","r":"iyahon de ongaku o kikimasu.","z":"我用耳机听音乐。"}},{"tip":"像汉字“宇”的宝盖头，双唇微收读 u","ex":{"e":"🎸","w":"ウクレレ","r":"ukurere","z":"尤克里里"},"words":[{"w":"ウサギ","r":"usagi","z":"兔子"},{"w":"ウインナー","r":"uinnā","z":"小香肠"},{"w":"マウス","r":"mausu","z":"鼠标"}],"sent":{"j":"たのしく ウクレレを ひきます。","r":"tanoshiku ukurere o hikimasu.","z":"我开心地弹尤克里里。"}},{"tip":"像汉字“工”，口型半开读 e","ex":{"e":"🛗","w":"エレベーター","r":"erebētā","z":"电梯"},"words":[{"w":"エアコン","r":"eakon","z":"空调"},{"w":"エプロン","r":"epuron","z":"围裙"},{"w":"ピエロ","r":"piero","z":"小丑"}],"sent":{"j":"エレベーターで うえに いきます。","r":"erebētā de ue ni ikimasu.","z":"我们坐电梯上楼。"}},{"tip":"像汉字“才”，嘴唇收圆读 o","ex":{"e":"🍊","w":"オレンジ","r":"orenji","z":"橙子"},"words":[{"w":"オムライス","r":"omuraisu","z":"蛋包饭"},{"w":"タオル","r":"taoru","z":"毛巾"},{"w":"ラジオ","r":"rajio","z":"收音机"}],"sent":{"j":"あまい オレンジを たべます。","r":"amai orenji o tabemasu.","z":"我吃甜甜的橙子。"}},{"tip":"像汉字“力”，去掉平假名“か”的一点，读作 ka","ex":{"e":"📷","w":"カメラ","r":"kamera","z":"照相机"},"words":[{"w":"カレー","r":"karē","z":"咖喱饭"},{"w":"カード","r":"kādo","z":"卡片"},{"w":"カップ","r":"kappu","z":"杯子"}],"sent":{"j":"カメラで しゃしんを とります。","r":"kamera de shashin o torimasu.","z":"我用照相机拍照片。"}},{"tip":"像平假名“き”的上半截，读作 ki","ex":{"e":"🦒","w":"キリン","r":"kirin","z":"长颈鹿"},"words":[{"w":"キウイ","r":"kiui","z":"猕猴桃"},{"w":"キャンプ","r":"kyanpu","z":"露营"},{"w":"ケーキ","r":"kēki","z":"蛋糕"}],"sent":{"j":"くびの ながい キリンを みました。","r":"kubi no nagai kirin o mimashita.","z":"我看见了长脖子的长颈鹿。"}},{"tip":"像汉字“久”的左边，读作 ku","ex":{"e":"🍪","w":"クッキー","r":"kukkī","z":"曲奇饼干"},"words":[{"w":"クラス","r":"kurasu","z":"班级"},{"w":"クレヨン","r":"kureyon","z":"蜡笔"},{"w":"ミルク","r":"miruku","z":"牛奶"}],"sent":{"j":"さくさくの クッキーを やきます。","r":"sakusaku no kukkī o yakimasu.","z":"我们来烤酥脆的曲奇饼干。"}},{"tip":"像汉字“介”的一半，读作 ke","ex":{"e":"🎂","w":"ケーキ","r":"kēki","z":"蛋糕"},"words":[{"w":"ケチャップ","r":"kechappu","z":"番茄酱"},{"w":"ロケット","r":"roketto","z":"火箭"},{"w":"ポケット","r":"poketto","z":"口袋"}],"sent":{"j":"たんじょうびに ケーキを たべます。","r":"tanjōbi ni kēki o tabemasu.","z":"生日的时候要吃蛋糕。"}},{"tip":"像汉字“己”的上半个方框，读作 ko","ex":{"e":"☕","w":"コーヒー","r":"kōhī","z":"咖啡"},"words":[{"w":"コアラ","r":"koara","z":"考拉"},{"w":"コップ","r":"koppu","z":"水杯"},{"w":"チョコ","r":"choko","z":"巧克力"}],"sent":{"j":"パパは コーヒーが すきです。","r":"papa wa kōhī ga suki desu.","z":"爸爸喜欢喝咖啡。"}},{"tip":"像汉字“散”的草字头，读作 sa","ex":{"e":"⚽","w":"サッカー","r":"sakkā","z":"足球"},"words":[{"w":"サラダ","r":"sarada","z":"沙拉"},{"w":"サンダル","r":"sandaru","z":"凉鞋"},{"w":"ハサミ","r":"hasami","z":"剪刀"}],"sent":{"j":"こうえんで サッカーを します。","r":"kōen de sakkā o shimasu.","z":"我在公园里踢足球。"}},{"tip":"两点竖着排，像微笑的眼睛和嘴，从下往上提，读作 shi","ex":{"e":"👕","w":"シャツ","r":"shatsu","z":"衬衫"},"words":[{"w":"シール","r":"shīru","z":"贴纸"},{"w":"シチュー","r":"shichū","z":"奶油炖菜"},{"w":"タクシー","r":"takushī","z":"出租车"}],"sent":{"j":"あたらしい シャツを きます。","r":"atarashii shatsu o kimasu.","z":"我穿上新衬衫。"}},{"tip":"像汉字“须”的一撇一捺，读作 su","ex":{"e":"🥄","w":"スプーン","r":"supūn","z":"勺子"},"words":[{"w":"スープ","r":"sūpu","z":"热汤"},{"w":"スキー","r":"sukī","z":"滑雪"},{"w":"バス","r":"basu","z":"公交车"}],"sent":{"j":"スプーンで スープを のみます。","r":"supūn de sūpu o nomimasu.","z":"我用勺子喝汤。"}},{"tip":"像平假名“せ”变得方方正正，读作 se","ex":{"e":"🧶","w":"セーター","r":"sētā","z":"毛衣"},"words":[{"w":"セット","r":"setto","z":"套装"},{"w":"セロリ","r":"serori","z":"芹菜"},{"w":"メッセージ","r":"messēji","z":"留言"}],"sent":{"j":"あたたかい セーターを きます。","r":"atatakai sētā o kimasu.","z":"我穿上暖暖的毛衣。"}},{"tip":"一点一撇从上往下写，像微笑的嘴角，读作 so","ex":{"e":"🛋️","w":"ソファ","r":"sofa","z":"沙发"},"words":[{"w":"ソーセージ","r":"sōsēji","z":"香肠"},{"w":"ソース","r":"sōsu","z":"酱汁"},{"w":"ソフトクリーム","r":"sofutokurīmu","z":"软冰淇淋"}],"sent":{"j":"ふわふわの ソファに すわります。","r":"fuwafuwa no sofa ni suwarimasu.","z":"我坐在软软的沙发上。"}},{"tip":"像汉字“夕”，读作 ta","ex":{"e":"🚕","w":"タクシー","r":"takushī","z":"出租车"},"words":[{"w":"タオル","r":"taoru","z":"毛巾"},{"w":"タイヤ","r":"taiya","z":"轮胎"},{"w":"ギター","r":"gitā","z":"吉他"}],"sent":{"j":"タクシーに のって でかけます。","r":"takushī ni notte dekakemasu.","z":"我们坐出租车出门。"}},{"tip":"像汉字“千”，读作 chi","ex":{"e":"🧀","w":"チーズ","r":"chīzu","z":"奶酪"},"words":[{"w":"チキン","r":"chikin","z":"鸡肉"},{"w":"チケット","r":"chiketto","z":"门票"},{"w":"チョコ","r":"choko","z":"巧克力"}],"sent":{"j":"パンに チーズを のせます。","r":"pan ni chīzu o nosemasu.","z":"在面包上放一片奶酪。"}},{"tip":"两点横着排，长撇从上往下滑，读作 tsu","ex":{"e":"🎄","w":"ツリー","r":"tsurī","z":"圣诞树"},"words":[{"w":"ツアー","r":"tsuā","z":"旅行团"},{"w":"シャツ","r":"shatsu","z":"衬衫"},{"w":"フルーツ","r":"furūtsu","z":"水果"}],"sent":{"j":"きれいな ツリーを かざります。","r":"kirei na tsurī o kazarimasu.","z":"我们来装饰漂亮的圣诞树。"}},{"tip":"像汉字“天”去掉最后一捺，读作 te","ex":{"e":"📺","w":"テレビ","r":"terebi","z":"电视"},"words":[{"w":"テスト","r":"tesuto","z":"测验"},{"w":"テニス","r":"tenisu","z":"网球"},{"w":"ホテル","r":"hoteru","z":"酒店"}],"sent":{"j":"かぞくで テレビを みます。","r":"kazoku de terebi o mimasu.","z":"我和家人一起看电视。"}},{"tip":"像汉字“卜”，一根萝卜长出小芽，读作 to","ex":{"e":"🍅","w":"トマト","r":"tomato","z":"番茄"},"words":[{"w":"トイレ","r":"toire","z":"洗手间"},{"w":"トラック","r":"torakku","z":"卡车"},{"w":"ノート","r":"nōto","z":"笔记本"}],"sent":{"j":"まっかな トマトが おいしいです。","r":"makka na tomato ga oishii desu.","z":"红彤彤的番茄真好吃。"}},{"tip":"像汉字“十”把竖弯成一撇，读作 na","ex":{"e":"🍌","w":"バナナ","r":"banana","z":"香蕉"},"words":[{"w":"ナイフ","r":"naifu","z":"餐刀"},{"w":"ツナ","r":"tsuna","z":"金枪鱼"},{"w":"ナプキン","r":"napukin","z":"餐巾纸"}],"sent":{"j":"おさるさんは バナナが すきです。","r":"osarusan wa banana ga suki desu.","z":"小猴子最喜欢吃香蕉。"}},{"tip":"像汉字“二”，日语里数字 2 也读 ni","ex":{"e":"📰","w":"ニュース","r":"nyūsu","z":"新闻"},"words":[{"w":"テニス","r":"tenisu","z":"网球"},{"w":"アニメ","r":"anime","z":"动画片"},{"w":"ユニコーン","r":"yunikōn","z":"独角兽"}],"sent":{"j":"あさの ニュースを ききます。","r":"asa no nyūsu o kikimasu.","z":"早上听一听新闻。"}},{"tip":"像汉字“又”，读作 nu","ex":{"e":"🍜","w":"ヌードル","r":"nūdoru","z":"面条"},"words":[{"w":"カヌー","r":"kanū","z":"独木舟"},{"w":"イヌ","r":"inu","z":"小狗"},{"w":"ヌガー","r":"nugā","z":"牛轧糖"}],"sent":{"j":"あったかい ヌードルを たべます。","r":"attakai nūdoru o tabemasu.","z":"我吃热乎乎的面条。"}},{"tip":"像汉字“福”的示字旁，读作 ne","ex":{"e":"👔","w":"ネクタイ","r":"nekutai","z":"领带"},"words":[{"w":"ネット","r":"netto","z":"网"},{"w":"トンネル","r":"tonneru","z":"隧道"},{"w":"マヨネーズ","r":"mayonēzu","z":"蛋黄酱"}],"sent":{"j":"おとうさんは ネクタイを しめます。","r":"otōsan wa nekutai o shimemasu.","z":"爸爸系上了领带。"}},{"tip":"像斜斜的一撇，干脆利落，读作 no","ex":{"e":"📓","w":"ノート","r":"nōto","z":"笔记本"},"words":[{"w":"ピアノ","r":"piano","z":"钢琴"},{"w":"モノレール","r":"monorēru","z":"单轨电车"},{"w":"キノコ","r":"kinoko","z":"蘑菇"}],"sent":{"j":"ノートに じを かきます。","r":"nōto ni ji o kakimasu.","z":"我在笔记本上写字。"}},{"tip":"像汉字“八”，读作 ha","ex":{"e":"🍔","w":"ハンバーガー","r":"hanbāgā","z":"汉堡包"},"words":[{"w":"ハム","r":"hamu","z":"火腿"},{"w":"ハウス","r":"hausu","z":"小屋"},{"w":"ハサミ","r":"hasami","z":"剪刀"}],"sent":{"j":"おおきい ハンバーガーを たべます。","r":"ōkii hanbāgā o tabemasu.","z":"我吃一个大汉堡。"}},{"tip":"像汉字“比”的右边，读作 hi","ex":{"e":"🦸","w":"ヒーロー","r":"hīrō","z":"英雄"},"words":[{"w":"ヒント","r":"hinto","z":"提示"},{"w":"コーヒー","r":"kōhī","z":"咖啡"},{"w":"ヒマワリ","r":"himawari","z":"向日葵"}],"sent":{"j":"ぼくは ヒーローに なりたいです。","r":"boku wa hīrō ni naritai desu.","z":"我想成为小英雄。"}},{"tip":"像一个大大的数字“7”，轻吹气读 fu","ex":{"e":"🍓","w":"フルーツ","r":"furūtsu","z":"水果"},"words":[{"w":"フォーク","r":"fōku","z":"叉子"},{"w":"フラミンゴ","r":"furamingo","z":"火烈鸟"},{"w":"マフラー","r":"mafurā","z":"围巾"}],"sent":{"j":"あまい フルーツが たくさん あります。","r":"amai furūtsu ga takusan arimasu.","z":"这里有很多甜甜的水果。"}},{"tip":"和平假名“へ”长得分毫不差，像小山峰，读作 he","ex":{"e":"🚁","w":"ヘリコプター","r":"herikoputā","z":"直升机"},"words":[{"w":"ヘルメット","r":"herumetto","z":"头盔"},{"w":"ヘアピン","r":"heapin","z":"发卡"},{"w":"ヘビ","r":"hebi","z":"小蛇"}],"sent":{"j":"そらを ヘリコプターが とびます。","r":"sora o herikoputā ga tobimasu.","z":"直升机在天空中飞翔。"}},{"tip":"像汉字“木”去掉下面的一撇一捺换成两点，读作 ho","ex":{"e":"🏨","w":"ホテル","r":"hoteru","z":"酒店"},"words":[{"w":"ホットケーキ","r":"hottokēki","z":"松饼"},{"w":"ホッキョクグマ","r":"hokkyokuguma","z":"北极熊"},{"w":"イヤホン","r":"iyahon","z":"耳机"}],"sent":{"j":"りょこうで ホテルに とまります。","r":"ryokō de hoteru ni tomarimasu.","z":"旅行的时候我们住在酒店里。"}},{"tip":"像一只横着飞的小鸟翅膀，读作 ma","ex":{"e":"😷","w":"マスク","r":"masuku","z":"口罩"},"words":[{"w":"ママ","r":"mama","z":"妈妈"},{"w":"トマト","r":"tomato","z":"番茄"},{"w":"マフラー","r":"mafurā","z":"围巾"}],"sent":{"j":"かぜの ときは マスクを します。","r":"kaze no toki wa masuku o shimasu.","z":"感冒的时候要戴上口罩。"}},{"tip":"像汉字“三”斜斜地排成三道，读作 mi","ex":{"e":"🥛","w":"ミルク","r":"miruku","z":"牛奶"},"words":[{"w":"ミカン","r":"mikan","z":"橘子"},{"w":"ミント","r":"minto","z":"薄荷"},{"w":"ハサミ","r":"hasami","z":"剪刀"}],"sent":{"j":"あさ ミルクを のみます。","r":"asa miruku o nomimasu.","z":"早上我喝一杯牛奶。"}},{"tip":"像汉字“么”的下半部分，读作 mu","ex":{"e":"🎮","w":"ゲーム","r":"gēmu","z":"游戏"},"words":[{"w":"ハム","r":"hamu","z":"火腿"},{"w":"クリーム","r":"kurīmu","z":"奶油"},{"w":"リズム","r":"rizumu","z":"节奏"}],"sent":{"j":"ともだちと ゲームで あそびます。","r":"tomodachi to gēmu de asobimasu.","z":"我和好朋友一起玩游戏。"}},{"tip":"像一个大大的乘号“×”，读作 me","ex":{"e":"🍈","w":"メロン","r":"meron","z":"哈密瓜"},"words":[{"w":"メモ","r":"memo","z":"便签"},{"w":"カメラ","r":"kamera","z":"照相机"},{"w":"アニメ","r":"anime","z":"动画片"}],"sent":{"j":"みどりの メロンは とても あまいです。","r":"midori no meron wa totemo amai desu.","z":"绿色的哈密瓜非常甜。"}},{"tip":"像汉字“毛”变得方方正正，读作 mo","ex":{"e":"🚝","w":"モノレール","r":"monorēru","z":"单轨电车"},"words":[{"w":"メモ","r":"memo","z":"便签"},{"w":"レモン","r":"remon","z":"柠檬"},{"w":"モモ","r":"momo","z":"桃子"}],"sent":{"j":"モノレールが そらを はしります。","r":"monorēru ga sora o hashirimasu.","z":"单轨电车像在空中奔跑。"}},{"tip":"像平假名“や”去掉一点、线条变直，读作 ya","ex":{"e":"🛞","w":"タイヤ","r":"taiya","z":"轮胎"},"words":[{"w":"ヤシ","r":"yashi","z":"椰子树"},{"w":"イヤホン","r":"iyahon","z":"耳机"},{"w":"ダイヤモンド","r":"daiyamondo","z":"钻石"}],"sent":{"j":"くるまの タイヤが くるくる まわります。","r":"kuruma no taiya ga kurukuru mawarimasu.","z":"汽车的轮胎滴溜溜地转。"}},{"tip":"像一只竖起来的小手举着“1”，读作 yu","ex":{"e":"🦄","w":"ユニコーン","r":"yunikōn","z":"独角兽"},"words":[{"w":"ユニフォーム","r":"yunifōmu","z":"队服"},{"w":"ユーモア","r":"yūmoa","z":"幽默"},{"w":"ユリ","r":"yuri","z":"百合花"}],"sent":{"j":"ユニコーンの えを かきます。","r":"yunikōn no e o kakimasu.","z":"我画了一只独角兽。"}},{"tip":"像开口朝左的字母“E”，读作 yo","ex":{"e":"🥣","w":"ヨーグルト","r":"yōguruto","z":"酸奶"},"words":[{"w":"ヨット","r":"yotto","z":"帆船"},{"w":"クレヨン","r":"kureyon","z":"蜡笔"},{"w":"マヨネーズ","r":"mayonēzu","z":"蛋黄酱"}],"sent":{"j":"あさごはんに ヨーグルトを たべます。","r":"asagohan ni yōguruto o tabemasu.","z":"早餐我吃酸奶。"}},{"tip":"上面一短横，下面像“フ”，读作 ra","ex":{"e":"🍜","w":"ラーメン","r":"rāmen","z":"拉面"},"words":[{"w":"ラジオ","r":"rajio","z":"收音机"},{"w":"ライオン","r":"raion","z":"狮子"},{"w":"カメラ","r":"kamera","z":"照相机"}],"sent":{"j":"あつい ラーメンを ふうふう たべます。","r":"atsui rāmen o fūfū tabemasu.","z":"我呼呼吹着吃热腾腾的拉面。"}},{"tip":"和平假名“り”很像，两竖变直，读作 ri","ex":{"e":"🎀","w":"リボン","r":"ribon","z":"蝴蝶结"},"words":[{"w":"リンゴ","r":"ringo","z":"苹果"},{"w":"キリン","r":"kirin","z":"长颈鹿"},{"w":"クリーム","r":"kurīmu","z":"奶油"}],"sent":{"j":"ピンクの リボンを つけます。","r":"pinku no ribon o tsukemasu.","z":"我戴上粉色的蝴蝶结。"}},{"tip":"像汉字“儿”的两笔，读作 ru","ex":{"e":"🏊","w":"プール","r":"pūru","z":"游泳池"},"words":[{"w":"ルール","r":"rūru","z":"规则"},{"w":"ミルク","r":"miruku","z":"牛奶"},{"w":"ホテル","r":"hoteru","z":"酒店"}],"sent":{"j":"なつに プールで およぎます。","r":"natsu ni pūru de oyogimasu.","z":"夏天我在游泳池里游泳。"}},{"tip":"像“ル”的右半边，一个尖尖的小钩，读作 re","ex":{"e":"🍋","w":"レモン","r":"remon","z":"柠檬"},"words":[{"w":"レストラン","r":"resutoran","z":"餐厅"},{"w":"クレヨン","r":"kureyon","z":"蜡笔"},{"w":"テレビ","r":"terebi","z":"电视"}],"sent":{"j":"レモンは きいろくて すっぱいです。","r":"remon wa kiirokute suppai desu.","z":"柠檬黄黄的、酸酸的。"}},{"tip":"像汉字“口”，方方正正，读作 ro","ex":{"e":"🤖","w":"ロボット","r":"robotto","z":"机器人"},"words":[{"w":"ロケット","r":"roketto","z":"火箭"},{"w":"メロン","r":"meron","z":"哈密瓜"},{"w":"ストロベリー","r":"sutoroberī","z":"草莓"}],"sent":{"j":"ロボットが げんきに あるきます。","r":"robotto ga genki ni arukimasu.","z":"机器人神气地走起路来。"}},{"tip":"像“ウ”去掉头顶的一点，读作 wa","ex":{"e":"🧇","w":"ワッフル","r":"waffuru","z":"华夫饼"},"words":[{"w":"ワニ","r":"wani","z":"鳄鱼"},{"w":"ワンピース","r":"wanpīsu","z":"连衣裙"},{"w":"シャワー","r":"shawā","z":"淋浴"}],"sent":{"j":"あまい ワッフルを たべます。","r":"amai waffuru o tabemasu.","z":"我吃甜甜的华夫饼。"}},{"tip":"平假名助词“を”的片假名写法，现代较少见，读作 o","ex":{"e":"📖","w":"ホンヲ ヨム","r":"hon o yomu","z":"读书（片假名写法）"},"words":[{"w":"ミズヲ ノム","r":"mizu o nomu","z":"喝水"},{"w":"ウタヲ ウタウ","r":"uta o utau","z":"唱歌"},{"w":"マンガヲ ミル","r":"manga o miru","z":"看漫画"}],"sent":{"j":"ヲは をと おなじ よみかたです。","r":"o wa o to onaji yomikata desu.","z":"片假名 ヲ 和平假名 を 的读音一样。"}},{"tip":"一点加一提（从下往上提），常在词尾发鼻音 n","ex":{"e":"🍞","w":"パン","r":"pan","z":"面包"},"words":[{"w":"ペン","r":"pen","z":"钢笔"},{"w":"メロン","r":"meron","z":"哈密瓜"},{"w":"キリン","r":"kirin","z":"长颈鹿"}],"sent":{"j":"あさ ふわふわの パンを たべます。","r":"asa fuwafuwa no pan o tabemasu.","z":"早上我吃松软的面包。"}}]};
const KA_WORDS = [
  {j:'おはよう',r:'ohayō',z:'早上好'},
  {j:'こんにちは',r:'konnichiwa',z:'你好（白天）'},
  {j:'こんばんは',r:'konbanwa',z:'晚上好'},
  {j:'ありがとう',r:'arigatō',z:'谢谢'},
  {j:'さようなら',r:'sayōnara',z:'再见'},
  {j:'すみません',r:'sumimasen',z:'对不起 / 打扰了'},
  {j:'はい',r:'hai',z:'好的'},
  {j:'いいえ',r:'iie',z:'不是 / 不用'},
  {j:'がんばって',r:'ganbatte',z:'加油哦'},
  {j:'おいしい',r:'oishii',z:'真好吃'},
  {j:'たのしい',r:'tanoshii',z:'真快乐'},
  {j:'すき',r:'suki',z:'喜欢'},
  {j:'ごめんなさい',r:'gomen nasai',z:'对不起（郑重道歉）'},
  {j:'おやすみなさい',r:'oyasumi nasai',z:'晚安'},
  {j:'いただきます',r:'itadakimasu',z:'我开动了（饭前说）'},
  {j:'ごちそうさま',r:'gochisōsama',z:'谢谢款待（饭后说）'},
  {j:'お願いします',r:'onegai shimasu',z:'拜托了；请'},
  {j:'ちょっと待って',r:'chotto matte',z:'请稍等一下'},
  {j:'元気ですか',r:'genki desu ka',z:'你好吗？'},
  {j:'おめでとう',r:'omedetō',z:'恭喜；生日快乐'},
  {j:'ご飯',r:'gohan',z:'米饭；饭'},
  {j:'パン',r:'pan',z:'面包'},
  {j:'お茶',r:'ocha',z:'茶'},
  {j:'水',r:'mizu',z:'水'},
  {j:'牛乳',r:'gyūnyū',z:'牛奶'},
  {j:'魚',r:'sakana',z:'鱼'},
  {j:'肉',r:'niku',z:'肉'},
  {j:'野菜',r:'yasai',z:'蔬菜'},
  {j:'学校',r:'gakkō',z:'学校'},
  {j:'先生',r:'sensei',z:'老师'},
  {j:'友達',r:'tomodachi',z:'朋友'},
  {j:'宿題',r:'shukudai',z:'作业'},
  {j:'椅子',r:'isu',z:'椅子'},
  {j:'机',r:'tsukue',z:'书桌'},
  {j:'食べます',r:'tabemasu',z:'吃（ます形）'},
  {j:'飲みます',r:'nomimasu',z:'喝（ます形）'},
  {j:'行きます',r:'ikimasu',z:'去（ます形）'},
  {j:'見ます',r:'mimasu',z:'看（ます形）'},
  {j:'いくらですか',r:'ikura desu ka',z:'多少钱？'}
];
const KA_SENTS = [
  {j:'おはようございます。',r:'ohayō gozaimasu',z:'早上好（礼貌说法）'},
  {j:'ありがとうございます。',r:'arigatō gozaimasu',z:'非常感谢。'},
  {j:'日本語を勉強します。',r:'nihongo o benkyō shimasu',z:'我学习日语。'},
  {j:'水を飲みます。',r:'mizu o nomimasu',z:'我喝水。'},
  {j:'猫がかわいいです。',r:'neko ga kawaii desu',z:'小猫真可爱。'},
  {j:'また明日。',r:'mata ashita',z:'明天见。'},
  {j:'これは本です。',r:'kore wa hon desu',z:'这是书。'},
  {j:'りんごを食べます。',r:'ringo o tabemasu',z:'我吃苹果。'},
  {j:'学校へ行きます。',r:'gakkō e ikimasu',z:'我去学校。'},
  {j:'犬は元気です。',r:'inu wa genki desu',z:'小狗很精神。'},
  {j:'日本語が好きです。',r:'nihongo ga suki desu',z:'我喜欢日语。'},
  {j:'先生は優しいです。',r:'sensei wa yasashii desu',z:'老师很和蔼。'},
  {j:'今日はいい天気です。',r:'kyō wa ii tenki desu',z:'今天天气真好。'},
  {j:'さようなら、また会いましょう。',r:'sayōnara, mata aimashō',z:'再见，下次再见面吧。'},
  {j:'お腹が空きました。',r:'onaka ga sukimashita',z:'我肚子饿了。'},
  {j:'本を読みます。',r:'hon o yomimasu',z:'我读书。'},
  {j:'宿題をします。',r:'shukudai o shimasu',z:'我写作业。'},
  {j:'少し寒いです。',r:'sukoshi samui desu',z:'有点冷。'},
  {j:'ありがとう、母さん。',r:'arigatō, kāsan',z:'谢谢妈妈。'}
];
const KA_ROWS = ['あ行','か行','さ行','た行','な行','は行','ま行','や行','ら行','わ行'];


export function mount(root) {
const kaLearnEl = document.getElementById('kataLearn');
const kaListenEl = document.getElementById('kataListen');
const kaWordsEl = document.getElementById('kataWords');
const kaTrainsEl = document.getElementById('kataTrains');
const trainsCtrl = kaTrainsEl ? createTrainsController(kaTrainsEl) : null;
const kaDetail = document.getElementById('kaDetail');
const kaGrid = document.getElementById('kaGrid');
const kaStage = document.getElementById('kaStage');
const waGrid = document.getElementById('waGrid');
const sentGrid = document.getElementById('sentGrid');
const kaModeSeg = document.getElementById('kataModes');
let kaMode = 'learn', kaScript = 'hira', kaIdx = 0;


function kaLesson(script, i){
  const arr = KA_LESSONS[script] || KA_LESSONS.hira;
  return arr[i] || arr[0];
}
function kaHighlight(text, k){
  if (!text || !k) return text || '';
  return String(text).split(k).join('<mark class="ka-hl">' + k + '</mark>');
}
function kaSetPlayingStep(stepNo){
  document.querySelectorAll('#kaDetail .ka-step').forEach(el => {
    el.classList.toggle('playing', stepNo && +el.dataset.step === stepNo);
  });
}
function speakKaEntry(list, i){
  const it = list[i], ls = kaLesson(kaScript, i);
  const parts = [{ text: it.k, step: 1 }, { text: it.k, step: 1, gap: 380 }];
  if (ls && ls.ex && ls.ex.w) parts.push({ text: ls.ex.w, step: 2 });
  speakJaParts(parts, 0.8, false, undefined, {
    onStep: (_, item) => kaSetPlayingStep(item.step),
    onDone: () => kaSetPlayingStep(0)
  });
}
function speakKaAllSteps(){
  const it = kaList()[kaIdx];
  const ls = kaLesson(kaScript, kaIdx);
  if (!it || !ls) return;
  const parts = [
    { text: it.k, rate: 0.78, step: 1, gap: 220 },
    { text: it.k, rate: 0.78, step: 1, gap: 450 },
    { text: ls.ex.w, rate: 0.8, step: 2, gap: 450 }
  ];
  ls.words.forEach((w, wi) => {
    parts.push({ text: w.w, rate: 0.82, step: 3, gap: wi === ls.words.length - 1 ? 480 : 280 });
  });
  parts.push({ text: ls.sent.j, rate: 0.84, step: 4, gap: 220 });
  speakJaParts(parts, 0.8, false, undefined, {
    onStep: (_, item) => kaSetPlayingStep(item.step),
    onDone: () => kaSetPlayingStep(0)
  });
}

function kaRowOf(i){
  if (i < 5) return 0; if (i < 10) return 1; if (i < 15) return 2;
  if (i < 20) return 3; if (i < 25) return 4; if (i < 30) return 5;
  if (i < 35) return 6; if (i < 38) return 7; if (i < 43) return 8; return 9;
}
function kaList(){ return kaScript === 'hira' ? HIRA_DATA : KATA_DATA; }
function renderKaGrid(){
  const list = kaList();
  kaGrid.innerHTML = '';
  list.forEach((it, i) => {
    const b = document.createElement('button');
    b.className = 'ka-tile' + (i === kaIdx ? ' active' : '');
    b.dataset.act = 'ka-open';
    b.dataset.i = i;
    b.innerHTML = '<span class="kt-k">' + it.k + '</span><span class="kt-r">' + it.r + '</span>';
    kaGrid.appendChild(b);
  });
}
let kaStrokeHandle = null;
let kaAlive = true;

function mountActiveStrokeBox(it){
  if (kaStrokeHandle){
    kaStrokeHandle.destroy();
    kaStrokeHandle = null;
  }
  const host = document.getElementById('kaStrokeMount');
  if (!host || !it) return;
  const map = getCachedKanaStrokes();
  kaStrokeHandle = mountKanaStrokeBox(host, it.k, it.r, map ? map[it.k] || null : null);
  if (!map){
    loadKanaStrokes()
      .then((loaded) => {
        if (!kaAlive) return;
        const cur = kaList()[kaIdx];
        const curHost = document.getElementById('kaStrokeMount');
        if (!cur || !curHost || cur.k !== it.k) return;
        if (kaStrokeHandle){
          kaStrokeHandle.destroy();
          kaStrokeHandle = null;
        }
        kaStrokeHandle = mountKanaStrokeBox(curHost, cur.k, cur.r, loaded[cur.k] || null);
      })
      .catch(() => {});
  }
}

function updateKaDetail(){
  const list = kaList();
  const it = list[kaIdx];
  const ls = kaLesson(kaScript, kaIdx);
  const otherK = (kaScript === 'hira' ? KATA_DATA : HIRA_DATA)[kaIdx].k;
  const otherLabel = kaScript === 'hira' ? '片假名：' + otherK : '平假名：' + otherK;
  kaDetail.innerHTML =
    '<div class="ka-nav">' +
      '<button class="ka-nav-btn" data-act="ka-prev" aria-label="上一个假名">◀</button>' +
      '<div class="ka-nav-mid">' +
        '<span class="ka-nav-info">' + KA_ROWS[kaRowOf(kaIdx)] + ' · 第 ' + (kaIdx + 1) + ' / ' + list.length + ' 个</span>' +
        '<button class="ka-pair-pill" data-act="ka-flip" title="切换对应假名">' + otherLabel + ' ⇄</button>' +
      '</div>' +
      '<button class="ka-nav-btn" data-act="ka-next" aria-label="下一个假名">▶</button>' +
    '</div>' +

    '<div class="ka-step s1" data-step="1">' +
      '<div class="ka-step-head"><span class="ka-badge">① 发音</span><span class="ka-step-hint">点大字听纯假名</span></div>' +
      '<div class="ka-s1-body">' +
        '<button class="ka-big-btn" data-act="ka-say-kana" aria-label="听假名 ' + it.k + '">' + it.k + '<small>' + it.r + ' · 🔊</small></button>' +
        '<div class="ka-side">' +
          '<div class="ka-tip">' + ls.tip + '</div>' +
          '<div class="ka-s1-btns">' +
            '<button class="btn primary" data-act="ka-say-kana">🔊 听发音</button>' +
            '<button class="btn mint" data-act="ka-say-all">▶ 四步连读</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="ka-step ka-step-write">' +
      '<div class="ka-step-head"><span class="ka-badge">✍️ 笔顺与描红</span><span class="ka-step-hint">日本教科书标准笔画顺序</span></div>' +
      '<div id="kaStrokeMount"></div>' +
    '</div>' +

    '<div class="ka-step s2" data-step="2">' +
      '<div class="ka-step-head"><span class="ka-badge">② 例子</span><span class="ka-step-hint">看图认一认这个假名</span></div>' +
      '<button class="ka-ex-card" data-act="ka-say-ex">' +
        '<span class="ka-ex-emoji">' + ls.ex.e + '</span>' +
        '<span class="ka-ex-main">' +
          '<span class="ka-ex-w">' + kaHighlight(ls.ex.w, it.k) + '</span>' +
          '<div class="ka-ex-sub">' + ls.ex.r + ' · ' + ls.ex.z + '</div>' +
        '</span>' +
        '<span class="ka-pill-say">🔊 读例子</span>' +
      '</button>' +
    '</div>' +

    '<div class="ka-step s3" data-step="3">' +
      '<div class="ka-step-head"><span class="ka-badge">③ 词语</span><span class="ka-step-hint">点词语听读音</span></div>' +
      '<div class="ka-wchips">' +
        ls.words.map((w, wi) =>
          '<button class="ka-wchip" data-act="ka-say-word" data-wi="' + wi + '">' +
            '<span class="ka-wc-j">' + kaHighlight(w.w, it.k) + '</span>' +
            '<span class="ka-wc-r">' + w.r + '</span>' +
            '<span class="ka-wc-z">' + w.z + '</span>' +
          '</button>'
        ).join('') +
      '</div>' +
    '</div>' +

    '<div class="ka-step s4" data-step="4">' +
      '<div class="ka-step-head"><span class="ka-badge">④ 句子</span><span class="ka-step-hint">放进小短句里跟读</span></div>' +
      '<button class="ka-sent-card" data-act="ka-say-sent">' +
        '<span class="ka-sent-main">' +
          '<div class="ka-sent-j">' + kaHighlight(ls.sent.j, it.k) + '</div>' +
          '<div class="ka-sent-r">' + ls.sent.r + '</div>' +
          '<div class="ka-sent-z">' + ls.sent.z + '</div>' +
        '</span>' +
        '<span class="ka-pill-say">🔊 听句子</span>' +
      '</button>' +
    '</div>';
  Array.from(kaGrid.children).forEach((b, i) => b.classList.toggle('active', i === kaIdx));
  mountActiveStrokeBox(it);
}
function kaOpen(i){
  kaIdx = i;
  updateKaDetail();
  scrollCardIntoView(kaDetail);
  speakKaEntry(kaList(), i);
}

/* ---------- 听一听：听音选假名 ---------- */
const KA_LEN = 10;
const KQ = { list: [], idx: 0, score: 0, wrong: [], started: false, done: false, locked: false };
function kaBest(){ try { return parseInt(localStorage.getItem('kata-best') || '0', 10) || 0; } catch (e) { return 0; } }
function kaSetBest(v){ try { if (v > kaBest()) localStorage.setItem('kata-best', String(v)); } catch (e) {} }

/* 平假名 + 片假名混合题库；s: h 平 / k 片 */
const KA_POOL = [];
HIRA_DATA.forEach((it, i) => KA_POOL.push({ k: it.k, r: it.r, ex: KA_LESSONS.hira[i].ex.w, s: 'h' }));
KATA_DATA.forEach((it, i) => KA_POOL.push({ k: it.k, r: it.r, ex: KA_LESSONS.kata[i].ex.w, s: 'k' }));

function kaIntro(){
  KQ.started = false; KQ.done = false; KQ.locked = false;
  KQ.idx = 0; KQ.score = 0; KQ.wrong = []; KQ.list = [];
  kaStage.innerHTML =
    '<div class="math-intro-emoji">👂</div>' +
    '<div class="math-intro-title">假名听一听</div>' +
    '<div class="math-intro-desc">点喇叭听读音（假名会读两遍），从 4 个假名里选出听到的那个。<br>平假名和片假名都会出现，一共 ' + KA_LEN + ' 道题，答对一题得 2 颗星星。</div>' +
    '<div class="btn-row"><button class="btn primary" data-act="ka-start">开始练习</button></div>' +
    '<div class="math-best">最好成绩 ' + kaBest() + ' / ' + KA_LEN + '</div>';
}
function kaStart(){
  KQ.list = [];
  for (let i = 0; i < KA_LEN; i++){
    const ans = Math.floor(Math.random() * KA_POOL.length);
    const usedR = new Set([KA_POOL[ans].r]);
    const others = [];
    for (const j of shuffle(KA_POOL.map((_, k) => k))){
      if (j === ans || usedR.has(KA_POOL[j].r)) continue;
      usedR.add(KA_POOL[j].r);
      others.push(j);
      if (others.length === 3) break;
    }
    KQ.list.push({ ans: ans, opts: shuffle(others.concat([ans])) });
  }
  KQ.idx = 0; KQ.score = 0; KQ.wrong = [];
  KQ.started = true; KQ.done = false; KQ.locked = false;
  renderKaQ();
}
function renderKaQ(){
  if (!KQ.started || KQ.done) return;
  if (KQ.idx >= KA_LEN){ kaFinish(); return; }
  const q = KQ.list[KQ.idx];
  const opts = q.opts.map((j, i) =>
    '<button class="ka-opt" data-act="ka-choose" data-i="' + i + '">' + KA_POOL[j].k + '</button>').join('');
  kaStage.innerHTML =
    '<div class="math-meta"><span>听一听 · 10 题小闯关</span>' +
    '<span>第 ' + (KQ.idx + 1) + ' / ' + KA_LEN + '　得分 <b>' + KQ.score + '</b></span></div>' +
    '<div class="quiz-bar"><i style="width:' + (KQ.idx / KA_LEN * 100) + '%"></i></div>' +
    '<div class="ka-qtitle">听到的是哪个假名？</div>' +
    '<button class="speaker quiz-speaker" data-act="ka-play" aria-label="再听一遍">🔊</button>' +
    '<div class="ka-opts">' + opts + '</div>' +
    '<div class="k-msg" id="kaFb"></div>';
  const e = KA_POOL[q.ans];
  scheduleTask(() => speakJaParts([e.k, e.k], 0.8), 350);
}
function onKaChoose(btn){
  if (KQ.locked || KQ.done || !KQ.started) return;
  const q = KQ.list[KQ.idx];
  const j = q.opts[+btn.dataset.i];
  const fb = document.getElementById('kaFb');
  const all = kaStage.querySelectorAll('.ka-opt');
  KQ.locked = true;
  all.forEach(b => { b.disabled = true; });
  if (j === q.ans){
    btn.classList.add('right');
    KQ.score += 1;
    addStars(2);
    beep('ok');
    confetti(14);
    const e = KA_POOL[j];
    if (fb) fb.textContent = '✅ 对啦！' + e.k + ' 读 ' + e.r;
    speakJaParts([e.k, e.k, e.ex].filter(Boolean), 0.8);
  } else {
    btn.classList.add('wrong');
    KQ.wrong.push(q.ans);
    recordWrong({
      module: 'kata',
      category: '日语听音选假名',
      question: '听音选假名（读音 ' + KA_POOL[q.ans].r + '）',
      correctAnswer: KA_POOL[q.ans].k + ' (' + KA_POOL[q.ans].r + ')',
      userAnswer: KA_POOL[j] ? KA_POOL[j].k + ' (' + KA_POOL[j].r + ')' : '',
    });
    beep('no');
    const right = Array.from(all).find(b => q.opts[+b.dataset.i] === q.ans);
    if (right) right.classList.add('right');
    const c = KA_POOL[q.ans];
    if (fb) fb.textContent = '正确答案是 ' + c.k + '（' + c.r + '）';
    speakJaParts([c.k, c.k, c.ex].filter(Boolean), 0.8);
  }
  scheduleTask(() => { KQ.locked = false; KQ.idx += 1; renderKaQ(); }, 1500);
}

/* ---------- 词语与短句 ---------- */
function renderKaWords(){
  waGrid.innerHTML = KA_WORDS.map((w, i) =>
    '<button class="wa-card" data-act="wa-say" data-t="w" data-i="' + i + '">' +
      '<span class="wa-jp">' + w.j + '</span>' +
      '<span class="wa-ro">' + w.r + '</span>' +
      '<span class="wa-zh">' + w.z + '</span>' +
      '<span class="wa-say">🔊 听一听</span>' +
    '</button>').join('');
  sentGrid.innerHTML = KA_SENTS.map((w, i) =>
    '<button class="wa-card" data-act="wa-say" data-t="s" data-i="' + i + '">' +
      '<span class="wa-jp">' + w.j + '</span>' +
      '<span class="wa-ro">' + w.r + '</span>' +
      '<span class="wa-zh">' + w.z + '</span>' +
      '<span class="wa-say">🔊 听整句</span>' +
    '</button>').join('');
}
function waSay(t, i){
  const w = t === 'w' ? KA_WORDS[i] : KA_SENTS[i];
  if (!w) return;
  if (t === 'w') speakJaParts([w.j, w.j], 0.82);
  else speakJaParts([w.j], 0.85);
}
function kaFinish(){
  KQ.done = true; KQ.locked = true;
  const score = KQ.score;
  const stars = score >= 9 ? 5 : score >= 7 ? 3 : score >= 5 ? 2 : 1;
  addStars(stars);
  recordEvent({
    module: 'kata',
    action: 'quiz-finish',
    title: '日语 · 听音选假名测验',
    score,
    total: KA_LEN,
    stars,
    detail: KQ.wrong.length ? '错题：' + Array.from(new Set(KQ.wrong)).map(idx => KA_POOL[idx].k).join(' ') : '全部答对',
  });
  kaSetBest(score);
  const msg = score === KA_LEN ? '全部答对，假名小达人就是你！'
    : score >= 7 ? '非常棒，回认一认页点几遍就满分啦'
    : score >= 5 ? '做得不错，先认一认再来挑战'
    : '没关系，先去认一认页点卡片听读音';
  const missed = Array.from(new Set(KQ.wrong));
  const wrongHtml = missed.length
    ? '<div class="result-msg">这几个假名点一点再听听：</div><div class="wrong-list">' +
      missed.map(idx => {
        const e = KA_POOL[idx];
        return '<button class="wrong-chip" data-act="ka-review" data-i="' + idx + '">' + e.k + '（' + e.r + '）</button>';
      }).join('') + '</div>'
    : '';
  kaStage.innerHTML =
    '<div class="math-intro-emoji">' + (score >= 9 ? '🏆' : score >= 7 ? '🎉' : '💪') + '</div>' +
    '<div class="math-intro-title">答对 ' + score + ' / ' + KA_LEN + ' 题</div>' +
    '<div class="result-stars">' + '⭐'.repeat(stars) + '</div>' +
    '<div class="result-msg">' + msg + '</div>' +
    wrongHtml +
    '<div class="btn-row"><button class="btn primary" data-act="ka-start">🔁 再练一次</button></div>' +
    '<div class="math-best">最好成绩 ' + kaBest() + ' / ' + KA_LEN + '</div>';
  if (score >= 7) confetti(42);
}
function setKaMode(m){
  stopAllSpeech();
  clearAppTimers();
  kaMode = m;
  Array.from(kaModeSeg.children).forEach(b => {
    const on = b.dataset.mode === m;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  kaLearnEl.hidden = m !== 'learn';
  kaListenEl.hidden = m !== 'listen';
  kaWordsEl.hidden = m !== 'words';
  if (kaTrainsEl) kaTrainsEl.hidden = m !== 'trains';
  if (m === 'learn'){ renderKaGrid(); updateKaDetail(); }
  else if (m === 'listen') kaIntro();
  else if (m === 'trains') trainsCtrl?.render();
  else renderKaWords();
}


  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    if (trainsCtrl && trainsCtrl.handleAction(act, t)) return;
    switch (act) {
    case 'kata-mode': {
      setKaMode(t.dataset.mode);
      break;
    }
    case 'ka-script': {
      stopAllSpeech();
      kaScript = t.dataset.script;
      document.querySelectorAll('#kataScripts .ktab').forEach(b => {
        const on = b.dataset.script === kaScript;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderKaGrid();
      updateKaDetail();
      break;
    }
    case 'ka-flip': {
      stopAllSpeech();
      kaScript = kaScript === 'hira' ? 'kata' : 'hira';
      document.querySelectorAll('#kataScripts .ktab').forEach(b => {
        const on = b.dataset.script === kaScript;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderKaGrid();
      updateKaDetail();
      const itf = kaList()[kaIdx];
      if (itf) speakJaParts([itf.k, itf.k], 0.8);
      break;
    }
    case 'ka-prev':
    case 'ka-next': {
      const list = kaList();
      kaIdx = (kaIdx + (act === 'ka-next' ? 1 : -1) + list.length) % list.length;
      updateKaDetail();
      const itn = list[kaIdx];
      if (itn) speakJaParts([itn.k, itn.k], 0.8);
      break;
    }
    case 'ka-open': {
      kaOpen(parseInt(t.dataset.i, 10));
      break;
    }
    case 'ka-say-kana': {
      const itk = kaList()[kaIdx];
      if (itk) speakJaParts([itk.k, itk.k], 0.78, false, undefined, {
        onStep: () => kaSetPlayingStep(1),
        onDone: () => kaSetPlayingStep(0)
      });
      break;
    }
    case 'ka-say-all': {
      speakKaAllSteps();
      break;
    }
    case 'ka-say-ex': {
      const lse = kaLesson(kaScript, kaIdx);
      if (lse && lse.ex) speakJaParts([lse.ex.w, lse.ex.w], 0.8, false, undefined, {
        onStep: () => kaSetPlayingStep(2),
        onDone: () => kaSetPlayingStep(0)
      });
      break;
    }
    case 'ka-say-word': {
      const lsw = kaLesson(kaScript, kaIdx);
      const wi = parseInt(t.dataset.wi, 10) || 0;
      if (lsw && lsw.words[wi]) speakJaParts([lsw.words[wi].w], 0.82, false, undefined, {
        onStep: () => kaSetPlayingStep(3),
        onDone: () => kaSetPlayingStep(0)
      });
      break;
    }
    case 'ka-say-sent': {
      const lss = kaLesson(kaScript, kaIdx);
      if (lss && lss.sent) speakJaParts([lss.sent.j], 0.84, false, undefined, {
        onStep: () => kaSetPlayingStep(4),
        onDone: () => kaSetPlayingStep(0)
      });
      break;
    }
    case 'ka-start': {
      kaStart();
      break;
    }
    case 'ka-play': {
      const kq = KQ.list[KQ.idx];
      if (kq){ const e = KA_POOL[kq.ans]; speakJaParts([e.k, e.k], 0.8); }
      break;
    }
    case 'ka-choose': {
      onKaChoose(t);
      break;
    }
    case 'ka-review': {
      const e = KA_POOL[parseInt(t.dataset.i, 10)];
      if (e) speakJaParts([e.k, e.k, e.ex].filter(Boolean), 0.8);
      break;
    }
    case 'wa-say': {
      waSay(t.dataset.t, parseInt(t.dataset.i, 10));
      break;
    }

    }
  };
  root.addEventListener('click', onClick);

  setKaMode(kaMode);

  return () => {
    kaAlive = false;
    if (kaStrokeHandle){
      kaStrokeHandle.destroy();
      kaStrokeHandle = null;
    }
    root.removeEventListener('click', onClick);
  };
}
