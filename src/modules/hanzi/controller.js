import { speakZh } from '../../core/speech';
import { resizeCanvasPair, scrollCardIntoView } from '../../core/dom';
import { getCachedStrokes, loadStrokeData } from '../../core/strokeData';

export const HANZI = [
  { c: '一', py: 'yī', words: ['一个', '一天', '一起'], g: 1, t: '1' },
  { c: '二', py: 'èr', words: ['二月', '第二', '二十'], g: 1, t: '1' },
  { c: '三', py: 'sān', words: ['三个', '三月', '再三'], g: 1, t: '1' },
  { c: '上', py: 'shàng', words: ['上学', '上面', '早上'], g: 1, t: '1' },
  { c: '口', py: 'kǒu', words: ['门口', '开口', '人口'], g: 1, t: '1' },
  { c: '目', py: 'mù', words: ['目光', '目的', '耳目'], g: 1, t: '1' },
  { c: '耳', py: 'ěr', words: ['耳朵', '木耳', '耳目'], g: 1, t: '1' },
  { c: '手', py: 'shǒu', words: ['小手', '双手', '动手'], g: 1, t: '1' },
  { c: '日', py: 'rì', words: ['日子', '生日', '日出'], g: 1, t: '1' },
  { c: '田', py: 'tián', words: ['田地', '稻田', '农田'], g: 1, t: '1' },
  { c: '禾', py: 'hé', words: ['禾苗', '禾田', '稻禾'], g: 1, t: '1' },
  { c: '火', py: 'huǒ', words: ['火车', '大火', '火苗'], g: 1, t: '1' },
  { c: '虫', py: 'chóng', words: ['虫子', '昆虫', '毛虫'], g: 1, t: '1' },
  { c: '云', py: 'yún', words: ['白云', '乌云', '云朵'], g: 1, t: '1' },
  { c: '山', py: 'shān', words: ['大山', '山上', '高山'], g: 1, t: '1' },
  { c: '八', py: 'bā', words: ['八个', '八月', '十八'], g: 1, t: '1' },
  { c: '十', py: 'shí', words: ['十个', '十分', '十月'], g: 1, t: '1' },
  { c: '了', py: 'le', words: ['好了', '来了', '走了'], g: 1, t: '1' },
  { c: '子', py: 'zi', words: ['儿子', '杯子', '桌子'], g: 1, t: '1' },
  { c: '人', py: 'rén', words: ['大人', '人们', '好人'], g: 1, t: '1' },
  { c: '天', py: 'tiān', words: ['天空', '白天', '今天'], g: 1, t: '2' },
  { c: '地', py: 'dì', words: ['土地', '地方', '大地'], g: 1, t: '2' },
  { c: '你', py: 'nǐ', words: ['你们', '你好', '你我'], g: 1, t: '2' },
  { c: '我', py: 'wǒ', words: ['我们', '我国', '自我'], g: 1, t: '2' },
  { c: '他', py: 'tā', words: ['他们', '其他', '他人'], g: 1, t: '2' },
  { c: '金', py: 'jīn', words: ['金色', '金子', '黄金'], g: 1, t: '2' },
  { c: '木', py: 'mù', words: ['木头', '树木', '木马'], g: 1, t: '2' },
  { c: '水', py: 'shuǐ', words: ['水果', '喝水', '河水'], g: 1, t: '2' },
  { c: '土', py: 'tǔ', words: ['土地', '泥土', '土豆'], g: 1, t: '2' },
  { c: '石', py: 'shí', words: ['石头', '石子', '宝石'], g: 1, t: '2' },
  { c: '月', py: 'yuè', words: ['月亮', '月光', '明月'], g: 1, t: '2' },
  { c: '星', py: 'xīng', words: ['星星', '星空', '明星'], g: 1, t: '2' },
  { c: '春', py: 'chūn', words: ['春天', '春风', '春节'], g: 2, t: '1' },
  { c: '冬', py: 'dōng', words: ['冬天', '冬季', '过冬'], g: 2, t: '1' },
  { c: '风', py: 'fēng', words: ['大风', '风景', '风雨'], g: 2, t: '1' },
  { c: '雪', py: 'xuě', words: ['雪花', '白雪', '下雪'], g: 2, t: '1' },
  { c: '花', py: 'huā', words: ['花朵', '花园', '开花'], g: 2, t: '1' },
  { c: '飞', py: 'fēi', words: ['飞机', '起飞', '飞行'], g: 2, t: '1' },
  { c: '姓', py: 'xìng', words: ['姓名', '姓氏', '贵姓'], g: 2, t: '1' },
  { c: '什', py: 'shén', words: ['什么', '为什么', '什锦'], g: 2, t: '1' },
  { c: '么', py: 'me', words: ['什么', '怎么', '多么'], g: 2, t: '1' },
  { c: '双', py: 'shuāng', words: ['双手', '双方', '一双'], g: 2, t: '1' },
  { c: '国', py: 'guó', words: ['中国', '国家', '国旗'], g: 2, t: '1' },
  { c: '王', py: 'wáng', words: ['国王', '王子', '大王'], g: 2, t: '1' },
  { c: '方', py: 'fāng', words: ['方向', '地方', '方法'], g: 2, t: '1' },
  { c: '字', py: 'zì', words: ['汉字', '生字', '写字'], g: 2, t: '1' },
  { c: '左', py: 'zuǒ', words: ['左边', '左手', '左右'], g: 2, t: '1' },
  { c: '右', py: 'yòu', words: ['右边', '右手', '左右'], g: 2, t: '1' },
  { c: '红', py: 'hóng', words: ['红色', '红旗', '红花'], g: 2, t: '1' },
  { c: '时', py: 'shí', words: ['时间', '小时', '时候'], g: 2, t: '1' },
  { c: '动', py: 'dòng', words: ['动物', '动手', '运动'], g: 2, t: '1' },
  { c: '万', py: 'wàn', words: ['一万', '万一', '千万'], g: 2, t: '1' },
  { c: '柳', py: 'liǔ', words: ['柳树', '柳枝', '杨柳'], g: 2, t: '2' },
  { c: '醒', py: 'xǐng', words: ['醒来', '睡醒', '提醒'], g: 2, t: '2' },
  { c: '雷', py: 'léi', words: ['雷声', '打雷', '雷电'], g: 2, t: '2' },
  { c: '霜', py: 'shuāng', words: ['霜降', '白霜', '冰霜'], g: 2, t: '2' },
  { c: '雾', py: 'wù', words: ['大雾', '雾气', '云雾'], g: 2, t: '2' },
  { c: '群', py: 'qún', words: ['一群', '群众', '群体'], g: 2, t: '2' },
  { c: '队', py: 'duì', words: ['队伍', '排队', '队长'], g: 2, t: '2' },
  { c: '旗', py: 'qí', words: ['红旗', '国旗', '旗子'], g: 2, t: '2' },
  { c: '铜', py: 'tóng', words: ['铜号', '铜牌', '铜钱'], g: 2, t: '2' },
  { c: '号', py: 'hào', words: ['号码', '号角', '口号'], g: 2, t: '2' },
  { c: '领', py: 'lǐng', words: ['领巾', '领导', '带领'], g: 2, t: '2' },
  { c: '巾', py: 'jīn', words: ['毛巾', '围巾', '手巾'], g: 2, t: '2' },
  { c: '晨', py: 'chén', words: ['早晨', '清晨', '晨光'], g: 3, t: '1' },
  { c: '绒', py: 'róng', words: ['绒毛', '绒线', '羽绒'], g: 3, t: '1' },
  { c: '球', py: 'qiú', words: ['皮球', '足球', '球场'], g: 3, t: '1' },
  { c: '汉', py: 'hàn', words: ['汉字', '汉族', '汉语'], g: 3, t: '1' },
  { c: '艳', py: 'yàn', words: ['鲜艳', '艳丽', '娇艳'], g: 3, t: '1' },
  { c: '服', py: 'fú', words: ['衣服', '服装', '舒服'], g: 3, t: '1' },
  { c: '装', py: 'zhuāng', words: ['装扮', '服装', '安装'], g: 3, t: '1' },
  { c: '扮', py: 'bàn', words: ['打扮', '扮演', '装扮'], g: 3, t: '1' },
  { c: '静', py: 'jìng', words: ['安静', '平静', '静悄悄'], g: 3, t: '1' },
  { c: '停', py: 'tíng', words: ['停下', '停车', '停止'], g: 3, t: '1' },
  { c: '粗', py: 'cū', words: ['粗壮', '粗心', '粗大'], g: 3, t: '1' },
  { c: '壮', py: 'zhuàng', words: ['壮实', '强壮', '壮观'], g: 3, t: '1' },
  { c: '影', py: 'yǐng', words: ['影子', '电影', '合影'], g: 3, t: '1' },
  { c: '落', py: 'luò', words: ['落叶', '落下', '降落'], g: 3, t: '1' },
  { c: '荒', py: 'huāng', words: ['荒野', '荒凉', '荒地'], g: 3, t: '1' },
  { c: '笛', py: 'dí', words: ['笛子', '笛声', '长笛'], g: 3, t: '1' },
  { c: '舞', py: 'wǔ', words: ['跳舞', '舞蹈', '舞台'], g: 3, t: '1' },
  { c: '狂', py: 'kuáng', words: ['狂欢', '狂风', '疯狂'], g: 3, t: '1' },
  { c: '罚', py: 'fá', words: ['惩罚', '罚款', '处罚'], g: 3, t: '1' },
  { c: '假', py: 'jià', words: ['放假', '假期', '真假'], g: 3, t: '1' },
  { c: '坡', py: 'pō', words: ['山坡', '斜坡', '坡地'], g: 3, t: '2' },
  { c: '摔', py: 'shuāi', words: ['摔倒', '摔跤', '摔坏'], g: 3, t: '2' },
  { c: '凤', py: 'fèng', words: ['凤凰', '凤尾', '龙凤'], g: 3, t: '2' },
  { c: '尾', py: 'wěi', words: ['尾巴', '结尾', '尾声'], g: 3, t: '2' },
  { c: '雀', py: 'què', words: ['麻雀', '孔雀', '山雀'], g: 3, t: '2' },
  { c: '郊', py: 'jiāo', words: ['郊外', '郊游', '郊区'], g: 3, t: '2' },
  { c: '养', py: 'yǎng', words: ['养花', '养成', '养鱼'], g: 3, t: '2' },
  { c: '粉', py: 'fěn', words: ['粉色', '花粉', '粉笔'], g: 3, t: '2' },
  { c: '粒', py: 'lì', words: ['米粒', '一粒', '颗粒'], g: 3, t: '2' },
  { c: '男', py: 'nán', words: ['男生', '男孩', '男女'], g: 3, t: '2' },
  { c: '或', py: 'huò', words: ['或者', '或是', '或许'], g: 3, t: '2' },
  { c: '者', py: 'zhě', words: ['作者', '记者', '读者'], g: 3, t: '2' },
  { c: '潮', py: 'cháo', words: ['潮水', '涨潮', '潮湿'], g: 4, t: '1' },
  { c: '据', py: 'jù', words: ['根据', '据说', '证据'], g: 4, t: '1' },
  { c: '堤', py: 'dī', words: ['大堤', '堤坝', '堤岸'], g: 4, t: '1' },
  { c: '阔', py: 'kuò', words: ['宽阔', '广阔', '辽阔'], g: 4, t: '1' },
  { c: '笼', py: 'lóng', words: ['鸟笼', '笼罩', '竹笼'], g: 4, t: '1' },
  { c: '罩', py: 'zhào', words: ['笼罩', '口罩', '灯罩'], g: 4, t: '1' },
  { c: '盼', py: 'pàn', words: ['盼望', '期盼', '盼头'], g: 4, t: '1' },
  { c: '滚', py: 'gǔn', words: ['滚动', '翻滚', '滚烫'], g: 4, t: '1' },
  { c: '顿', py: 'dùn', words: ['停顿', '顿时', '一顿'], g: 4, t: '1' },
  { c: '崩', py: 'bēng', words: ['崩塌', '崩溃', '山崩'], g: 4, t: '1' },
  { c: '震', py: 'zhèn', words: ['地震', '震动', '震惊'], g: 4, t: '1' },
  { c: '霎', py: 'shà', words: ['霎时', '一霎', '霎时间'], g: 4, t: '1' },
  { c: '余', py: 'yú', words: ['其余', '多余', '剩余'], g: 4, t: '1' },
  { c: '鹅', py: 'é', words: ['白鹅', '鹅毛', '天鹅'], g: 4, t: '1' },
  { c: '卵', py: 'luǎn', words: ['卵石', '产卵', '鹅卵石'], g: 4, t: '1' },
  { c: '俗', py: 'sú', words: ['风俗', '俗话', '通俗'], g: 4, t: '1' },
  { c: '稻', py: 'dào', words: ['稻子', '稻田', '水稻'], g: 4, t: '1' },
  { c: '熟', py: 'shú', words: ['成熟', '熟悉', '熟练'], g: 4, t: '1' },
  { c: '坑', py: 'kēng', words: ['水坑', '坑洼', '泥坑'], g: 4, t: '1' },
  { c: '洼', py: 'wā', words: ['水洼', '低洼', '洼地'], g: 4, t: '1' },
  { c: '盐', py: 'yán', words: ['食盐', '盐水', '海盐'], g: 4, t: '2' },
  { c: '屹', py: 'yì', words: ['屹立', '屹然', '屹立不倒'], g: 4, t: '2' },
  { c: '鼎', py: 'dǐng', words: ['宝鼎', '鼎盛', '三足鼎'], g: 4, t: '2' },
  { c: '霸', py: 'bà', words: ['霸占', '霸道', '恶霸'], g: 4, t: '2' },
  { c: '渡', py: 'dù', words: ['渡河', '渡口', '渡江'], g: 4, t: '2' },
  { c: '斜', py: 'xié', words: ['斜坡', '倾斜', '斜线'], g: 4, t: '2' },
  { c: '庐', py: 'lú', words: ['庐山', '茅庐', '草庐'], g: 4, t: '2' },
  { c: '缘', py: 'yuán', words: ['缘故', '缘分', '有缘'], g: 4, t: '2' },
  { c: '峰', py: 'fēng', words: ['山峰', '峰顶', '高峰'], g: 4, t: '2' },
  { c: '侧', py: 'cè', words: ['侧面', '侧身', '两侧'], g: 4, t: '2' },
  { c: '穴', py: 'xué', words: ['洞穴', '穴位', '穴居'], g: 4, t: '2' },
  { c: '隙', py: 'xì', words: ['缝隙', '空隙', '间隙'], g: 4, t: '2' },
  { c: '宜', py: 'yí', words: ['适宜', '便宜', '事宜'], g: 5, t: '1' },
  { c: '鹤', py: 'hè', words: ['白鹤', '仙鹤', '鹤立'], g: 5, t: '1' },
  { c: '嫌', py: 'xián', words: ['嫌弃', '讨嫌', '嫌疑'], g: 5, t: '1' },
  { c: '朱', py: 'zhū', words: ['朱红', '朱砂', '朱门'], g: 5, t: '1' },
  { c: '嵌', py: 'qiàn', words: ['镶嵌', '嵌入', '嵌进'], g: 5, t: '1' },
  { c: '框', py: 'kuāng', words: ['门框', '相框', '框架'], g: 5, t: '1' },
  { c: '匣', py: 'xiá', words: ['木匣', '匣子', '宝匣'], g: 5, t: '1' },
  { c: '嗜', py: 'shì', words: ['嗜好', '嗜睡', '嗜酒'], g: 5, t: '1' },
  { c: '哨', py: 'shào', words: ['口哨', '哨兵', '哨声'], g: 5, t: '1' },
  { c: '恩', py: 'ēn', words: ['恩情', '感恩', '恩人'], g: 5, t: '1' },
  { c: '韵', py: 'yùn', words: ['韵味', '韵律', '韵母'], g: 5, t: '1' },
  { c: '亩', py: 'mǔ', words: ['一亩', '亩产', '田亩'], g: 5, t: '1' },
  { c: '播', py: 'bō', words: ['播种', '播放', '广播'], g: 5, t: '1' },
  { c: '浇', py: 'jiāo', words: ['浇水', '浇花', '浇灌'], g: 5, t: '1' },
  { c: '亭', py: 'tíng', words: ['凉亭', '亭子', '亭台'], g: 5, t: '1' },
  { c: '榨', py: 'zhà', words: ['榨汁', '榨油', '榨菜'], g: 5, t: '1' },
  { c: '慕', py: 'mù', words: ['羡慕', '慕名', '爱慕'], g: 5, t: '1' },
  { c: '矮', py: 'ǎi', words: ['矮小', '矮个', '高矮'], g: 5, t: '1' },
  { c: '访', py: 'fǎng', words: ['访问', '拜访', '采访'], g: 5, t: '1' },
  { c: '辈', py: 'bèi', words: ['长辈', '晚辈', '辈分'], g: 5, t: '1' },
  { c: '糕', py: 'gāo', words: ['糕点', '蛋糕', '年糕'], g: 5, t: '2' },
  { c: '饼', py: 'bǐng', words: ['月饼', '饼干', '烧饼'], g: 5, t: '2' },
  { c: '浸', py: 'jìn', words: ['浸泡', '浸湿', '沉浸'], g: 5, t: '2' },
  { c: '缠', py: 'chán', words: ['缠绕', '缠住', '纠缠'], g: 5, t: '2' },
  { c: '搁', py: 'gē', words: ['搁下', '搁置', '搁浅'], g: 5, t: '2' },
  { c: '黏', py: 'nián', words: ['黏住', '黏土', '黏糊'], g: 5, t: '2' },
  { c: '勤', py: 'qín', words: ['勤劳', '勤奋', '勤快'], g: 5, t: '2' },
  { c: '俭', py: 'jiǎn', words: ['节俭', '勤俭', '俭朴'], g: 5, t: '2' },
  { c: '陌', py: 'mò', words: ['陌生', '陌路', '阡陌'], g: 5, t: '2' },
  { c: '雇', py: 'gù', words: ['雇主', '雇佣', '解雇'], g: 5, t: '2' },
  { c: '簇', py: 'cù', words: ['簇拥', '一簇', '簇新'], g: 5, t: '2' },
  { c: '哗', py: 'huá', words: ['喧哗', '哗然', '哗啦'], g: 5, t: '2' },
  { c: '毯', py: 'tǎn', words: ['毯子', '地毯', '毛毯'], g: 6, t: '1' },
  { c: '陈', py: 'chén', words: ['陈列', '陈旧', '陈述'], g: 6, t: '1' },
  { c: '裳', py: 'shang', words: ['衣裳', '红衣裳', '花衣裳'], g: 6, t: '1' },
  { c: '虹', py: 'hóng', words: ['彩虹', '虹桥', '长虹'], g: 6, t: '1' },
  { c: '蹄', py: 'tí', words: ['马蹄', '蹄子', '猪蹄'], g: 6, t: '1' },
  { c: '腐', py: 'fǔ', words: ['腐烂', '豆腐', '腐败'], g: 6, t: '1' },
  { c: '羞', py: 'xiū', words: ['害羞', '羞愧', '羞涩'], g: 6, t: '1' },
  { c: '涩', py: 'sè', words: ['苦涩', '干涩', '生涩'], g: 6, t: '1' },
  { c: '微', py: 'wēi', words: ['微笑', '微小', '细微'], g: 6, t: '1' },
  { c: '缀', py: 'zhuì', words: ['点缀', '缀满', '补缀'], g: 6, t: '1' },
  { c: '幽', py: 'yōu', words: ['幽静', '幽香', '清幽'], g: 6, t: '1' },
  { c: '雅', py: 'yǎ', words: ['文雅', '优雅', '雅致'], g: 6, t: '1' },
  { c: '案', py: 'àn', words: ['方案', '答案', '案子'], g: 6, t: '1' },
  { c: '拙', py: 'zhuō', words: ['笨拙', '拙劣', '朴拙'], g: 6, t: '1' },
  { c: '薄', py: 'bó', words: ['薄雾', '薄弱', '单薄'], g: 6, t: '1' },
  { c: '糊', py: 'hú', words: ['模糊', '糊涂', '糊口'], g: 6, t: '1' },
  { c: '德', py: 'dé', words: ['品德', '道德', '美德'], g: 6, t: '1' },
  { c: '鹊', py: 'què', words: ['喜鹊', '鹊桥', '鹊巢'], g: 6, t: '1' },
  { c: '蝉', py: 'chán', words: ['蝉鸣', '蝉声', '寒蝉'], g: 6, t: '1' },
  { c: '素', py: 'sù', words: ['素雅', '朴素', '素质'], g: 6, t: '1' },
  { c: '勒', py: 'lè', words: ['勾勒', '勒令', '勒紧'], g: 6, t: '2' },
  { c: '迂', py: 'yū', words: ['迂回', '迂腐', '迂缓'], g: 6, t: '2' },
  { c: '襟', py: 'jīn', words: ['衣襟', '胸襟', '对襟'], g: 6, t: '2' },
  { c: '僻', py: 'pì', words: ['偏僻', '僻静', '冷僻'], g: 6, t: '2' },
  { c: '魔', py: 'mó', words: ['魔术', '魔鬼', '魔方'], g: 6, t: '2' },
  { c: '碧', py: 'bì', words: ['碧绿', '碧玉', '碧蓝'], g: 6, t: '2' },
  { c: '瓦', py: 'wǎ', words: ['瓦片', '青瓦', '砖瓦'], g: 6, t: '2' },
  { c: '蓝', py: 'lán', words: ['蓝天', '蓝色', '蔚蓝'], g: 6, t: '2' },
  { c: '漾', py: 'yàng', words: ['荡漾', '漾出', '水漾'], g: 6, t: '2' },
  { c: '蔼', py: 'ǎi', words: ['和蔼', '和蔼可亲', '蔼然'], g: 6, t: '2' },
  { c: '慷', py: 'kāng', words: ['慷慨', '慷慨激昂', '慷慨解囊'], g: 6, t: '2' },
  { c: '慨', py: 'kǎi', words: ['感慨', '慨叹', '慨然'], g: 6, t: '2' }
];


export function mount(root) {
  let mounted = true;
  let hzStrokeMap = getCachedStrokes();

const hzDetail = document.getElementById('hzDetail');
const hzGrid = document.getElementById('hzGrid');
const hzBase = document.getElementById('hzBase');
const hzInk = document.getElementById('hzInk');
let hzIdx = 0;
const HZ = { ctx: null, ictx: null, w: 0, h: 0, dpr: 0, hasInk: false };

let hzGrade = 1, hzType = '0';

function hzList(){
  return HANZI.filter(h => h.g === hzGrade && (hzType === '0' || h.t === hzType));
}

function renderHanzi(){
  const list = hzList();
  if (hzIdx >= list.length) hzIdx = 0;
  if (hzIdx < 0) hzIdx = 0;
  const cnt = document.getElementById('hzCount');
  if (cnt) cnt.textContent = '共 ' + list.length + ' 字';
  Array.from(document.querySelectorAll('#hzGrades .hz-chip')).forEach(b => {
    b.classList.toggle('on', +b.dataset.g === hzGrade);
  });
  Array.from(document.querySelectorAll('#hzTypes .hz-chip')).forEach(b => {
    b.classList.toggle('on', b.dataset.t === hzType);
  });
  if (hzGrid){
    hzGrid.innerHTML = '';
    list.forEach((h, i) => {
      const b = document.createElement('button');
      b.className = 'hz-tile' + (i === hzIdx ? ' active' : '');
      b.dataset.act = 'hz-open';
      b.dataset.i = i;
      b.innerHTML = '<span class="ht-char">' + h.c + '</span><span class="ht-py">' + h.py + '</span>';
      hzGrid.appendChild(b);
    });
  }
  updateHanziDetail();
}

function updateHanziDetail(){
  const list = hzList();
  const h = list[hzIdx];
  if (!h) return;
  const isOne = h.t === '1';
  hzDetail.innerHTML =
    '<div class="hz-tags">' +
      '<span class="hz-tag">' + ['','一','二','三','四','五','六'][h.g] + '年级</span>' +
      '<span class="hz-tag' + (isOne ? '' : ' type2') + '">' + (isOne ? '一类字 · 会写' : '二类字 · 会认') + '</span>' +
    '</div>' +
    '<div class="hz-big">' + h.c + '</div>' +
    '<div class="hz-info">' +
      '<div class="hz-py">' + h.py + '</div>' +
      '<div class="hz-wordlabel">必考词语</div>' +
      '<div class="hz-words">' +
        h.words.map(w => '<button class="hz-word-chip" data-act="hz-word" data-w="' + w + '">' + w + '</button>').join('') +
      '</div>' +
      '<div class="hz-actions"><button class="btn primary" data-act="hz-say">🔊 读一读</button></div>' +
    '</div>';
  const cntEl = document.getElementById('hzCount');
  if (cntEl) cntEl.textContent = (hzType === '1' ? '一类字' : hzType === '2' ? '二类字' : '本年级生字') + '共 ' + list.length + ' 字 · 第 ' + (hzIdx + 1) + ' 个';
  Array.from(document.querySelectorAll('#hzTypes .hz-chip')).forEach(b => b.classList.toggle('on', b.dataset.t === hzType));
  if (hzGrid){
    Array.from(hzGrid.children).forEach((b, i) => b.classList.toggle('active', i === hzIdx));
  }
  renderStroke(h);
  requestAnimationFrame(() => { fitHz(false); });
}

/* ---------- 笔顺（内嵌标准笔顺数据，横排分步显示） ---------- */
let hzStrokeList = [], hzStepBoxes = [];

function renderStroke(h){
  const strip = document.getElementById('hzSteps');
  if (!strip) return;
  if (!hzStrokeMap){
    const infoEl = document.getElementById('hzStrokeInfo');
    if (infoEl) infoEl.textContent = '笔顺数据按需加载中...';
    strip.innerHTML = '<div class="hz-stroke-loading">正在加载标准笔顺数据...</div>';
    return;
  }
  hzStrokeList = hzStrokeMap[h.c] || [];
  hzStepBoxes = [];
  const info = document.getElementById('hzStrokeInfo');
  strip.innerHTML = '';
  if (!hzStrokeList.length){
    if (info) info.textContent = '';
    strip.innerHTML = '<div class="hz-stroke-loading">这个字暂时没有笔顺数据</div>';
    return;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // 按整字包围盒缩放，保证不同字在格子里都大小合适
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  hzStrokeList.forEach(p => {
    const nums = p.match(/-?\d+(?:\.\d+)?/g) || [];
    for (let k = 0; k + 1 < nums.length; k += 2){
      const x = +nums[k], y = +nums[k + 1];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  });
  const n = hzStrokeList.length;
  const avail = (strip.clientWidth || 330);
  const gap = 5;
  const cap = n <= 3 ? 76 : (n <= 5 ? 60 : 52);
  const fitSize = Math.floor((avail - (n - 1) * gap) / n);
  const size = Math.max(42, Math.min(cap, fitSize));
  const totalW = n * size + (n - 1) * gap;
  const overflow = totalW > avail;
  strip.style.justifyContent = overflow ? 'flex-start' : 'center';
  strip.scrollLeft = 0;
  if (info) info.textContent = '共 ' + n + ' 画' + (overflow ? ' · 可左右滑动' : '');
  hzStrokeList.forEach((p, i) => {
    const box = document.createElement('div');
    box.className = 'hz-step';
    box.style.width = size + 'px';
    const cv = document.createElement('canvas');
    cv.width = size * dpr;
    cv.height = size * dpr;
    cv.style.width = size + 'px';
    cv.style.height = size + 'px';
    box.appendChild(cv);
    const lab = document.createElement('b');
    lab.textContent = (i + 1);
    box.appendChild(lab);
    strip.appendChild(box);
    hzStepBoxes.push(box);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = size * 0.08;
    const gw = Math.max(x1 - x0, 1), gh = Math.max(y1 - y0, 1);
    const sc = Math.min((size - pad * 2) / gw, (size - pad * 2) / gh);
    /* 笔顺路径数据为“原点在左下、y 向上”的坐标；画布是 y 向下，需垂直翻转，否则整字上下颠倒 */
    const ox = (size - gw * sc) / 2 - x0 * sc;
    const oy = (size - gh * sc) / 2 + y1 * sc;
    hzStrokeList.forEach((pathStr, j) => {
      if (j > i) return;
      const path = new Path2D(pathStr);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(sc, -sc);
      ctx.fillStyle = (j === i) ? '#B4661B' : '#E5D6C1';
      ctx.fill(path);
      ctx.restore();
    });
  });
}



function fitHz(clearInk){
  const wrap = document.getElementById('hzWrap');
  if (!wrap) return;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (!HZ.ctx) HZ.ctx = hzBase.getContext('2d');
  if (!HZ.ictx) HZ.ictx = hzInk.getContext('2d');
  const changed = w !== HZ.w || h !== HZ.h || dpr !== HZ.dpr;
  if (changed){
    resizeCanvasPair(hzBase, hzInk, HZ.ctx, HZ.ictx, w, h, dpr, !clearInk && HZ.hasInk);
    HZ.w = w; HZ.h = h; HZ.dpr = dpr;
  } else if (clearInk){
    HZ.ictx.clearRect(0, 0, w, h);
  }
  if (clearInk) HZ.hasInk = false;
  drawHzBase();
}

function drawHzBase(){
  if (!HZ.ctx) return;
  const ctx = HZ.ctx, w = HZ.w, h = HZ.h;
  ctx.clearRect(0, 0, w, h);
  const side = Math.min(h * 0.84, w * 0.62);
  const x = (w - side) / 2, y = (h - side) / 2;
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#eadcc9';
  ctx.strokeRect(x, y, side, side);
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = '#f0e2cf';
  ctx.beginPath(); ctx.moveTo(x + side / 2, y); ctx.lineTo(x + side / 2, y + side); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + side / 2); ctx.lineTo(x + side, y + side / 2); ctx.stroke();
  ctx.setLineDash([]);

  const ch = (hzList()[hzIdx] || HANZI[0]).c;
  let fs = side * 0.8;
  ctx.font = '600 ' + fs + 'px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 描红底字用浅色实线，笔画复杂的字也不会被虚线切碎
  ctx.lineWidth = Math.max(3, side * 0.014);
  ctx.strokeStyle = '#E6D5BE';
  ctx.strokeText(ch, w / 2, h / 2);
}

function clearHzInk(){
  if (HZ.ictx) HZ.ictx.clearRect(0, 0, HZ.w, HZ.h);
  HZ.hasInk = false;
}

(function initHzPointer(){
  let down = false, last = null;
  const pos = e => { const r = hzInk.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  hzInk.addEventListener('touchmove', e => { e.preventDefault(); }, { passive: false });
  hzInk.addEventListener('pointerdown', e => {
    if (!HZ.ictx) return;
    e.preventDefault();
    down = true;
    HZ.hasInk = true;
    last = pos(e);
    try { hzInk.setPointerCapture(e.pointerId); } catch (err) {}
    HZ.ictx.lineCap = 'round';
    HZ.ictx.lineJoin = 'round';
    const baseW = Math.max(7, HZ.w * 0.032);
    HZ.ictx.lineWidth = e.pointerType === 'pen' ? baseW * 0.8 : baseW;
    HZ.ictx.strokeStyle = '#D98A4E';
    HZ.ictx.beginPath();
    HZ.ictx.arc(last.x, last.y, HZ.ictx.lineWidth / 2, 0, Math.PI * 2);
    HZ.ictx.fillStyle = '#D98A4E';
    HZ.ictx.fill();
  });
  hzInk.addEventListener('pointermove', e => {
    if (!down) return;
    e.preventDefault();
    const p = pos(e);
    HZ.ictx.beginPath(); HZ.ictx.moveTo(last.x, last.y); HZ.ictx.lineTo(p.x, p.y); HZ.ictx.stroke();
    last = p;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => {
    hzInk.addEventListener(ev, () => { down = false; last = null; });
  });
})();



  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
    case 'hz-grade': {
      hzGrade = parseInt(t.dataset.g, 10) || 1;
      hzIdx = 0;
      renderHanzi();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
      break;
    }
    case 'hz-type': {
      hzType = t.dataset.t;
      hzIdx = 0;
      renderHanzi();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
      break;
    }
    case 'hz-open': {
      hzIdx = parseInt(t.dataset.i, 10);
      updateHanziDetail();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
      scrollCardIntoView(hzDetail);
      const h = hzList()[hzIdx];
      if (h) speakZh(h.c + '，' + h.words.join('，'), 0.85);
      break;
    }
    case 'hz-say': {
      const h = hzList()[hzIdx];
      if (h) speakZh(h.c + '，' + h.words.join('，'), 0.85);
      break;
    }
    case 'hz-prev': {
      const list = hzList();
      hzIdx = (hzIdx - 1 + list.length) % list.length;
      updateHanziDetail();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
      break;
    }
    case 'hz-next': {
      const list = hzList();
      hzIdx = (hzIdx + 1) % list.length;
      updateHanziDetail();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
      break;
    }
    case 'hz-word': {
      if (t.dataset.w) speakZh(t.dataset.w, 0.85);
      break;
    }
    case 'hz-clear': {
      clearHzInk();
      break;
    }

    }
  };
  root.addEventListener('click', onClick);

  let rzTimer = null;
  const relayout = () => {
    const cur = hzList()[hzIdx];
    if (cur) renderStroke(cur);
    fitHz(false);
  };
  const onResize = () => {
    clearTimeout(rzTimer);
    rzTimer = setTimeout(relayout, 180);
  };
  const onOrient = () => {
    setTimeout(relayout, 320);
    setTimeout(relayout, 680);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onOrient);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onResize);
  }

  renderHanzi();

  if (!hzStrokeMap) {
    loadStrokeData()
      .then((data) => {
        hzStrokeMap = data;
        if (!mounted) return;
        const cur = hzList()[hzIdx];
        if (cur) renderStroke(cur);
      })
      .catch(() => {
        if (!mounted) return;
        const strip = document.getElementById('hzSteps');
        if (strip) strip.innerHTML = '<div class="hz-stroke-loading">笔顺数据加载失败，请刷新重试</div>';
      });
  }

  return () => {
    mounted = false;
    clearTimeout(rzTimer);
    root.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onOrient);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', onResize);
    }
  };
}
