import { useMemo, useState } from 'react';
import { shuffle } from '../../core/dom';
import { beep } from '../../core/sfx';
import type { JpLevel } from './jpSrs';

export type VerbFormKey = 'masu' | 'te' | 'nai' | 'ta' | 'potential' | 'passive';
export type VerbGroup = 1 | 2 | 3;

export interface VerbFormValue {
  jp: string;
  kana: string;
}

export interface JpVerbEntry {
  id: string;
  dict: string;
  kana: string;
  zh: string;
  group: VerbGroup;
  jlpt: 'N5' | 'N4' | 'N3';
  trapNote?: string;
  forms: Record<VerbFormKey, VerbFormValue>;
}

export const VERB_FORM_META: Record<
  VerbFormKey,
  { label: string; short: string; usage: string; jlpt: 'N5' | 'N4' }
> = {
  masu: { label: 'ます形（礼貌形）', short: 'ます形', usage: '日常礼貌句、〜ましょう、〜たい', jlpt: 'N5' },
  te: { label: 'て形（连接/请求）', short: 'て形', usage: '〜てください、〜ている、先后动作连接', jlpt: 'N5' },
  nai: { label: 'ない形（简体否定）', short: 'ない形', usage: '〜ないでください、〜なければならない', jlpt: 'N5' },
  ta: { label: 'た形（简体过去）', short: 'た形', usage: '〜たことがある、〜たり〜たりする', jlpt: 'N5' },
  potential: { label: '可能形（能/会做）', short: '可能形', usage: '表示能力或条件允许（N4 必考）', jlpt: 'N4' },
  passive: { label: '被动形（被……）', short: '被动形', usage: '受身表现、受损被动与敬语基础（N4 必考）', jlpt: 'N4' },
};

const ALL_FORM_KEYS: VerbFormKey[] = ['masu', 'te', 'nai', 'ta', 'potential', 'passive'];

function f(jp: string, kana: string): VerbFormValue {
  return { jp, kana };
}

/** 40 个 N5–N3 高频动词 × 6 大核心变形（逐条人工核验，覆盖 1 类全部词尾 + 行く例外 + 1类る陷阱 + 2类一段 + 3类サ変カ変） */
export const JP_VERB_BANK: JpVerbEntry[] = [
  // ===== Group 1（五段动词 · 24 个） =====
  {
    id: 'v-kau',
    dict: '買う',
    kana: 'かう',
    zh: '买',
    group: 1,
    jlpt: 'N5',
    trapNote: 'う结尾变ない形时变「わ」不是「あ」：買わない！',
    forms: {
      masu: f('買います', 'かいます'),
      te: f('買って', 'かって'),
      nai: f('買わない', 'かわない'),
      ta: f('買った', 'かった'),
      potential: f('買える', 'かえる'),
      passive: f('買われる', 'かわれる'),
    },
  },
  {
    id: 'v-au',
    dict: '会う',
    kana: 'あう',
    zh: '见面',
    group: 1,
    jlpt: 'N5',
    trapNote: 'う结尾：て/た促音便「って/った」，ない形变「わ」。',
    forms: {
      masu: f('会います', 'あいます'),
      te: f('会って', 'あって'),
      nai: f('会わない', 'あわない'),
      ta: f('会った', 'あった'),
      potential: f('会える', 'あえる'),
      passive: f('会われる', 'あわれる'),
    },
  },
  {
    id: 'v-tsukau',
    dict: '使う',
    kana: 'つかう',
    zh: '使用',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('使います', 'つかいます'),
      te: f('使って', 'つかって'),
      nai: f('使わない', 'つかわない'),
      ta: f('使った', 'つかった'),
      potential: f('使える', 'つかえる'),
      passive: f('使われる', 'つかわれる'),
    },
  },
  {
    id: 'v-matsu',
    dict: '待つ',
    kana: 'まつ',
    zh: '等待',
    group: 1,
    jlpt: 'N5',
    trapNote: 'つ结尾：ます形「ち」、ない/被动「た」、て/た促音「って/った」。',
    forms: {
      masu: f('待ちます', 'まちます'),
      te: f('待って', 'まって'),
      nai: f('待たない', 'またない'),
      ta: f('待った', 'まった'),
      potential: f('待てる', 'まてる'),
      passive: f('待たれる', 'またれる'),
    },
  },
  {
    id: 'v-motsu',
    dict: '持つ',
    kana: 'もつ',
    zh: '拿着；拥有',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('持ちます', 'もちます'),
      te: f('持って', 'もって'),
      nai: f('持たない', 'もたない'),
      ta: f('持った', 'もった'),
      potential: f('持てる', 'もてる'),
      passive: f('持たれる', 'もたれる'),
    },
  },
  {
    id: 'v-kaeru',
    dict: '帰る',
    kana: 'かえる',
    zh: '回家；回去',
    group: 1,
    jlpt: 'N5',
    trapNote: '经典陷阱！虽是「え段+る」，但属于 1 类五段动词，不是 2 类！',
    forms: {
      masu: f('帰ります', 'かえります'),
      te: f('帰って', 'かえって'),
      nai: f('帰らない', 'かえらない'),
      ta: f('帰った', 'かえった'),
      potential: f('帰れる', 'かえれる'),
      passive: f('帰られる', 'かえられる'),
    },
  },
  {
    id: 'v-hairu',
    dict: '入る',
    kana: 'はいる',
    zh: '进入',
    group: 1,
    jlpt: 'N5',
    trapNote: '经典陷阱！「い段+る」但是 1 类五段动词：入って / 入らない。',
    forms: {
      masu: f('入ります', 'はいります'),
      te: f('入って', 'はいって'),
      nai: f('入らない', 'はいらない'),
      ta: f('入った', 'はいった'),
      potential: f('入れる', 'はいれる'),
      passive: f('入られる', 'はいられる'),
    },
  },
  {
    id: 'v-shiru',
    dict: '知る',
    kana: 'しる',
    zh: '知道',
    group: 1,
    jlpt: 'N5',
    trapNote: '经典陷阱！1 类五段动词：知って / 知らない（不是知ない）。',
    forms: {
      masu: f('知ります', 'しります'),
      te: f('知って', 'しって'),
      nai: f('知らない', 'しらない'),
      ta: f('知った', 'しった'),
      potential: f('知れる', 'しれる'),
      passive: f('知られる', 'しられる'),
    },
  },
  {
    id: 'v-hashiru',
    dict: '走る',
    kana: 'はしる',
    zh: '跑',
    group: 1,
    jlpt: 'N5',
    trapNote: '经典陷阱！1 类五段动词：走ります / 走って / 走らない。',
    forms: {
      masu: f('走ります', 'はしります'),
      te: f('走って', 'はしって'),
      nai: f('走らない', 'はしらない'),
      ta: f('走った', 'はしった'),
      potential: f('走れる', 'はしれる'),
      passive: f('走られる', 'はしられる'),
    },
  },
  {
    id: 'v-noru',
    dict: '乗る',
    kana: 'のる',
    zh: '乘坐（电车/车）',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('乗ります', 'のります'),
      te: f('乗って', 'のって'),
      nai: f('乗らない', 'のらない'),
      ta: f('乗った', 'のった'),
      potential: f('乗れる', 'のれる'),
      passive: f('乗られる', 'のられる'),
    },
  },
  {
    id: 'v-tsukuru',
    dict: '作る',
    kana: 'つくる',
    zh: '制作；做饭',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('作ります', 'つくります'),
      te: f('作って', 'つくって'),
      nai: f('作らない', 'つくらない'),
      ta: f('作った', 'つくった'),
      potential: f('作れる', 'つくれる'),
      passive: f('作られる', 'つくられる'),
    },
  },
  {
    id: 'v-nomu',
    dict: '飲む',
    kana: 'のむ',
    zh: '喝',
    group: 1,
    jlpt: 'N5',
    trapNote: 'む/ぶ/ぬ 结尾：て/た拨音便且浊化「んで/んだ」！',
    forms: {
      masu: f('飲みます', 'のみます'),
      te: f('飲んで', 'のんで'),
      nai: f('飲まない', 'のまない'),
      ta: f('飲んだ', 'のんだ'),
      potential: f('飲める', 'のめる'),
      passive: f('飲まれる', 'のまれる'),
    },
  },
  {
    id: 'v-yomu',
    dict: '読む',
    kana: 'よむ',
    zh: '读；阅读',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('読みます', 'よみます'),
      te: f('読んで', 'よんで'),
      nai: f('読まない', 'よまない'),
      ta: f('読んだ', 'よんだ'),
      potential: f('読める', 'よめる'),
      passive: f('読まれる', 'よまれる'),
    },
  },
  {
    id: 'v-yasumu',
    dict: '休む',
    kana: 'やすむ',
    zh: '休息；请假',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('休みます', 'やすみます'),
      te: f('休んで', 'やすんで'),
      nai: f('休まない', 'やすまない'),
      ta: f('休んだ', 'やすんだ'),
      potential: f('休める', 'やすめる'),
      passive: f('休まれる', 'やすまれる'),
    },
  },
  {
    id: 'v-asobu',
    dict: '遊ぶ',
    kana: 'あそぶ',
    zh: '玩耍',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('遊びます', 'あそびます'),
      te: f('遊んで', 'あそんで'),
      nai: f('遊ばない', 'あそばない'),
      ta: f('遊んだ', 'あそんだ'),
      potential: f('遊べる', 'あそべる'),
      passive: f('遊ばれる', 'あそばれる'),
    },
  },
  {
    id: 'v-yobu',
    dict: '呼ぶ',
    kana: 'よぶ',
    zh: '叫；呼唤',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('呼びます', 'よびます'),
      te: f('呼んで', 'よんで'),
      nai: f('呼ばない', 'よばない'),
      ta: f('呼んだ', 'よんだ'),
      potential: f('呼べる', 'よべる'),
      passive: f('呼ばれる', 'よばれる'),
    },
  },
  {
    id: 'v-kaku',
    dict: '書く',
    kana: 'かく',
    zh: '写',
    group: 1,
    jlpt: 'N5',
    trapNote: 'く结尾：て/たイ音便「いて/いた」（清音不浊化）。',
    forms: {
      masu: f('書きます', 'かきます'),
      te: f('書いて', 'かいて'),
      nai: f('書かない', 'かかない'),
      ta: f('書いた', 'かいた'),
      potential: f('書ける', 'かける'),
      passive: f('書かれる', 'かかれる'),
    },
  },
  {
    id: 'v-kiku',
    dict: '聞く',
    kana: 'きく',
    zh: '听；询问',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('聞きます', 'ききます'),
      te: f('聞いて', 'きいて'),
      nai: f('聞かない', 'きかない'),
      ta: f('聞いた', 'きいた'),
      potential: f('聞ける', 'きける'),
      passive: f('聞かれる', 'きかれる'),
    },
  },
  {
    id: 'v-hataraku',
    dict: '働く',
    kana: 'はたらく',
    zh: '工作',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('働きます', 'はたらきます'),
      te: f('働いて', 'はたらいて'),
      nai: f('働かない', 'はたらかない'),
      ta: f('働いた', 'はたらいた'),
      potential: f('働ける', 'はたらける'),
      passive: f('働かれる', 'はたらかれる'),
    },
  },
  {
    id: 'v-iku',
    dict: '行く',
    kana: 'いく',
    zh: '去',
    group: 1,
    jlpt: 'N5',
    trapNote: '唯一特殊例外！行く的て/た形不是行いて，而是促音「行って / 行った」！',
    forms: {
      masu: f('行きます', 'いきます'),
      te: f('行って', 'いって'),
      nai: f('行かない', 'いかない'),
      ta: f('行った', 'いった'),
      potential: f('行ける', 'いける'),
      passive: f('行かれる', 'いかれる'),
    },
  },
  {
    id: 'v-oyogu',
    dict: '泳ぐ',
    kana: 'およぐ',
    zh: '游泳',
    group: 1,
    jlpt: 'N5',
    trapNote: 'ぐ结尾：て/たイ音便且浊化「いで/いだ」！',
    forms: {
      masu: f('泳ぎます', 'およぎます'),
      te: f('泳いで', 'およいで'),
      nai: f('泳がない', 'およがない'),
      ta: f('泳いだ', 'およいだ'),
      potential: f('泳げる', 'およげる'),
      passive: f('泳がれる', 'およがれる'),
    },
  },
  {
    id: 'v-isogu',
    dict: '急ぐ',
    kana: 'いそぐ',
    zh: '赶快；着急',
    group: 1,
    jlpt: 'N4',
    trapNote: 'ぐ结尾：て/た形浊化「急いで / 急いだ」。',
    forms: {
      masu: f('急ぎます', 'いそぎます'),
      te: f('急いで', 'いそいで'),
      nai: f('急がない', 'いそがない'),
      ta: f('急いだ', 'いそいだ'),
      potential: f('急げる', 'いそげる'),
      passive: f('急がれる', 'いそがれる'),
    },
  },
  {
    id: 'v-hanasu',
    dict: '話す',
    kana: 'はなす',
    zh: '说话；交谈',
    group: 1,
    jlpt: 'N5',
    trapNote: 'す结尾无音便：直接变「して / した」。',
    forms: {
      masu: f('話します', 'はなします'),
      te: f('話して', 'はなして'),
      nai: f('話さない', 'はなさない'),
      ta: f('話した', 'はなした'),
      potential: f('話せる', 'はなせる'),
      passive: f('話される', 'はなされる'),
    },
  },
  {
    id: 'v-dasu',
    dict: '出す',
    kana: 'だす',
    zh: '拿出；提交',
    group: 1,
    jlpt: 'N5',
    forms: {
      masu: f('出します', 'だします'),
      te: f('出して', 'だして'),
      nai: f('出さない', 'ださない'),
      ta: f('出した', 'だした'),
      potential: f('出せる', 'だせる'),
      passive: f('出される', 'だされる'),
    },
  },

  // ===== Group 2（一段动词 · 12 个） =====
  {
    id: 'v-taberu',
    dict: '食べる',
    kana: 'たべる',
    zh: '吃',
    group: 2,
    jlpt: 'N5',
    trapNote: '2 类一段动词去「る」加词尾；JLPT 考场标准可能/被动形都是「〜られる」。',
    forms: {
      masu: f('食べます', 'たべます'),
      te: f('食べて', 'たべて'),
      nai: f('食べない', 'たべない'),
      ta: f('食べた', 'たべた'),
      potential: f('食べられる', 'たべられる'),
      passive: f('食べられる', 'たべられる'),
    },
  },
  {
    id: 'v-miru',
    dict: '見る',
    kana: 'みる',
    zh: '看',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('見ます', 'みます'),
      te: f('見て', 'みて'),
      nai: f('見ない', 'みない'),
      ta: f('見た', 'みた'),
      potential: f('見られる', 'みられる'),
      passive: f('見られる', 'みられる'),
    },
  },
  {
    id: 'v-neru',
    dict: '寝る',
    kana: 'ねる',
    zh: '睡觉',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('寝ます', 'ねます'),
      te: f('寝て', 'ねて'),
      nai: f('寝ない', 'ねない'),
      ta: f('寝た', 'ねた'),
      potential: f('寝られる', 'ねられる'),
      passive: f('寝られる', 'ねられる'),
    },
  },
  {
    id: 'v-okiru',
    dict: '起きる',
    kana: 'おきる',
    zh: '起床；发生',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('起きます', 'おきます'),
      te: f('起きて', 'おきて'),
      nai: f('起きない', 'おきない'),
      ta: f('起きた', 'おきた'),
      potential: f('起きられる', 'おきられる'),
      passive: f('起きられる', 'おきられる'),
    },
  },
  {
    id: 'v-oshieru',
    dict: '教える',
    kana: 'おしえる',
    zh: '教；告诉',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('教えます', 'おしえます'),
      te: f('教えて', 'おしえて'),
      nai: f('教えない', 'おしえない'),
      ta: f('教えた', 'おしえた'),
      potential: f('教えられる', 'おしえられる'),
      passive: f('教えられる', 'おしえられる'),
    },
  },
  {
    id: 'v-oboeru',
    dict: '覚える',
    kana: 'おぼえる',
    zh: '记住；学会',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('覚えます', 'おぼえます'),
      te: f('覚えて', 'おぼえて'),
      nai: f('覚えない', 'おぼえない'),
      ta: f('覚えた', 'おぼえた'),
      potential: f('覚えられる', 'おぼえられる'),
      passive: f('覚えられる', 'おぼえられる'),
    },
  },
  {
    id: 'v-kariru',
    dict: '借りる',
    kana: 'かりる',
    zh: '借入',
    group: 2,
    jlpt: 'N5',
    trapNote: '「借りる」是 2 类一段动词！直接去る变「借りて / 借りない」。',
    forms: {
      masu: f('借ります', 'かります'),
      te: f('借りて', 'かりて'),
      nai: f('借りない', 'かりない'),
      ta: f('借りた', 'かりた'),
      potential: f('借りられる', 'かりられる'),
      passive: f('借りられる', 'かりられる'),
    },
  },
  {
    id: 'v-wasureru',
    dict: '忘れる',
    kana: 'わすれる',
    zh: '忘记',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('忘れます', 'わすれます'),
      te: f('忘れて', 'わすれて'),
      nai: f('忘れない', 'わすれない'),
      ta: f('忘れた', 'わすれた'),
      potential: f('忘れられる', 'わすれられる'),
      passive: f('忘れられる', 'わすれられる'),
    },
  },
  {
    id: 'v-akeru',
    dict: '開ける',
    kana: 'あける',
    zh: '打开（他动词）',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('開けます', 'あけます'),
      te: f('開けて', 'あけて'),
      nai: f('開けない', 'あけない'),
      ta: f('開けた', 'あけた'),
      potential: f('開けられる', 'あけられる'),
      passive: f('開けられる', 'あけられる'),
    },
  },
  {
    id: 'v-shimeru',
    dict: '閉める',
    kana: 'しめる',
    zh: '关闭（他动词）',
    group: 2,
    jlpt: 'N5',
    forms: {
      masu: f('閉めます', 'しめます'),
      te: f('閉めて', 'しめて'),
      nai: f('閉めない', 'しめない'),
      ta: f('閉めた', 'しめた'),
      potential: f('閉められる', 'しめられる'),
      passive: f('閉められる', 'しめられる'),
    },
  },
  {
    id: 'v-kimeru',
    dict: '決める',
    kana: 'きめる',
    zh: '决定',
    group: 2,
    jlpt: 'N4',
    forms: {
      masu: f('決めます', 'きめます'),
      te: f('決めて', 'きめて'),
      nai: f('決めない', 'きめない'),
      ta: f('決めた', 'きめた'),
      potential: f('決められる', 'きめられる'),
      passive: f('決められる', 'きめられる'),
    },
  },
  {
    id: 'v-tsuzukeru',
    dict: '続ける',
    kana: 'つづける',
    zh: '继续；坚持',
    group: 2,
    jlpt: 'N4',
    forms: {
      masu: f('続けます', 'つづけます'),
      te: f('続けて', 'つづけて'),
      nai: f('続けない', 'つづけない'),
      ta: f('続けた', 'つづけた'),
      potential: f('続けられる', 'つづけられる'),
      passive: f('続けられる', 'つづけられる'),
    },
  },

  // ===== Group 3（不规则动词 · 4 个） =====
  {
    id: 'v-suru',
    dict: 'する',
    kana: 'する',
    zh: '做',
    group: 3,
    jlpt: 'N5',
    trapNote: '3 类サ变动词：可能形是「できる」，被动形是「される」！',
    forms: {
      masu: f('します', 'します'),
      te: f('して', 'して'),
      nai: f('しない', 'しない'),
      ta: f('した', 'した'),
      potential: f('できる', 'できる'),
      passive: f('される', 'される'),
    },
  },
  {
    id: 'v-kuru',
    dict: '来る',
    kana: 'くる',
    zh: '来',
    group: 3,
    jlpt: 'N5',
    trapNote: '3 类カ变动词读音会变！来ます(きます)・来て(きて)・来ない(こない)・来られる(こられる)。',
    forms: {
      masu: f('来ます', 'きます'),
      te: f('来て', 'きて'),
      nai: f('来ない', 'こない'),
      ta: f('来た', 'きた'),
      potential: f('来られる', 'こられる'),
      passive: f('来られる', 'こられる'),
    },
  },
  {
    id: 'v-benkyou',
    dict: '勉強する',
    kana: 'べんきょうする',
    zh: '学习',
    group: 3,
    jlpt: 'N5',
    trapNote: '复合サ变动词，词尾「する」按「します/して/しない/した/できる/される」变。',
    forms: {
      masu: f('勉強します', 'べんきょうします'),
      te: f('勉強して', 'べんきょうして'),
      nai: f('勉強しない', 'べんきょうしない'),
      ta: f('勉強した', 'べんきょうした'),
      potential: f('勉強できる', 'べんきょうできる'),
      passive: f('勉強される', 'べんきょうされる'),
    },
  },
  {
    id: 'v-renraku',
    dict: '連絡する',
    kana: 'れんらくする',
    zh: '联系（职场高频）',
    group: 3,
    jlpt: 'N3',
    trapNote: '职场邮件高频词：ご連絡いたします / 連絡できる / 連絡される。',
    forms: {
      masu: f('連絡します', 'れんらくします'),
      te: f('連絡して', 'れんらくして'),
      nai: f('連絡しない', 'れんらくしない'),
      ta: f('連絡した', 'れんらくした'),
      potential: f('連絡できる', 'れんらくできる'),
      passive: f('連絡される', 'れんらくされる'),
    },
  },
];

export interface VerbDrillOption {
  label: string;
  kana: string;
  isAns: boolean;
}

export interface VerbDrillQuestion {
  key: string;
  verb: JpVerbEntry;
  form: VerbFormKey;
  answer: VerbFormValue;
  options: VerbDrillOption[];
  ruleExplain: string;
}

function getVerbRuleExplain(verb: JpVerbEntry, form: VerbFormKey): string {
  const grp =
    verb.group === 1 ? '1类（五段）' : verb.group === 2 ? '2类（一段）' : '3类（不规则）';
  const base = `${verb.dict}（${verb.kana}）属 ${grp}，${VERB_FORM_META[form].short} → ${verb.forms[form].jp}（${verb.forms[form].kana}）。`;
  if (verb.trapNote) return `${base} 💡 ${verb.trapNote}`;
  if (verb.group === 2) {
    return `${base} 2类一段动词规律最省心：直接去掉词尾「る」接「ます / て / ない / た / られる」。`;
  }
  const end = verb.dict.slice(-1);
  if (form === 'te' || form === 'ta') {
    const suffix = form === 'te' ? 'て' : 'た';
    const dSuffix = form === 'te' ? 'で' : 'だ';
    if (end === 'う' || end === 'つ' || end === 'る') {
      return `${base} 词尾「う・つ・る」发生促音便 → 「っ${suffix}」。`;
    }
    if (end === 'む' || end === 'ぶ' || end === 'ぬ') {
      return `${base} 词尾「む・ぶ・ぬ」发生拨音便并浊化 → 「ん${dSuffix}」。`;
    }
    if (end === 'く') return `${base} 词尾「く」发生イ音便 → 「い${suffix}」（行く除外）。`;
    if (end === 'ぐ') return `${base} 词尾「ぐ」发生イ音便并浊化 → 「い${dSuffix}」。`;
    if (end === 'す') return `${base} 词尾「す」直接变「し${suffix}」。`;
  }
  if (form === 'nai') {
    return `${base} 1类五段变ない形：词尾う段 → あ段 + ない（「う」变「わ」）。`;
  }
  if (form === 'potential') {
    return `${base} 1类五段变可能形：词尾う段 → え段 + る。`;
  }
  if (form === 'passive') {
    return `${base} 1类五段变被动形：词尾う段 → あ段 + れる（「う」变「わ」）。`;
  }
  return `${base} 1类五段变ます形：词尾う段 → い段 + ます。`;
}

/** 构造贴合中国人常错习惯的 3 个高仿真干扰项 */
export function buildVerbOptions(verb: JpVerbEntry, form: VerbFormKey): VerbDrillOption[] {
  const ans = verb.forms[form];
  const stem = verb.dict.slice(0, -1);
  const kStem = verb.kana.slice(0, -1);
  const end = verb.dict.slice(-1);
  const candidates: Array<{ jp: string; kana: string }> = [];

  if (verb.id === 'v-kuru') {
    if (form === 'masu') {
      candidates.push(f('来ます', 'くます'), f('来ます', 'こます'), f('来ります', 'くります'));
    } else if (form === 'te') {
      candidates.push(f('来て', 'くて'), f('来て', 'こて'), f('来って', 'くって'));
    } else if (form === 'nai') {
      candidates.push(f('来ない', 'きない'), f('来ない', 'くない'), f('来らない', 'くらない'));
    } else if (form === 'ta') {
      candidates.push(f('来た', 'くた'), f('来た', 'こた'), f('来った', 'くった'));
    } else {
      candidates.push(f('来られる', 'きられる'), f('来られる', 'くられる'), f('来れる', 'くれる'));
    }
  } else if (verb.group === 3) {
    const prefix = verb.dict.slice(0, -2);
    const kPrefix = verb.kana.slice(0, -2);
    candidates.push(
      f(`${prefix}すます`, `${kPrefix}すます`),
      f(`${prefix}すて`, `${kPrefix}すて`),
      f(`${prefix}さない`, `${kPrefix}さない`),
      f(`${prefix}すた`, `${kPrefix}すた`),
      f(`${prefix}せられる`, `${kPrefix}せられる`),
      f(`${prefix}しれる`, `${kPrefix}しれる`),
      f(`${prefix}すられる`, `${kPrefix}すられる`),
    );
  } else if (verb.group === 2) {
    // 典型错误：把2类一段误当成1类五段变促音/ら行
    candidates.push(
      f(`${stem}ります`, `${kStem}ります`),
      f(`${stem}って`, `${kStem}って`),
      f(`${stem}らない`, `${kStem}らない`),
      f(`${stem}った`, `${kStem}った`),
      f(`${stem}れる`, `${kStem}れる`),
      f(`${stem}られる`, `${kStem}られる`),
      f(`${stem}て`, `${kStem}て`),
      f(`${stem}ない`, `${kStem}ない`),
      f(`${stem}た`, `${kStem}た`),
    );
  } else {
    // 1类五段：针对每种词尾塞入精准陷阱
    if (verb.id === 'v-iku' && (form === 'te' || form === 'ta')) {
      const s = form === 'te' ? 'て' : 'た';
      candidates.push(f(`行い${s}`, `いい${s}`), f(`行き${s}`, `いき${s}`), f(`行ん${s === 'て' ? 'で' : 'だ'}`, `いん${s === 'て' ? 'で' : 'だ'}`));
    }
    if (end === 'う') {
      candidates.push(
        f(`${stem}あない`, `${kStem}あない`),
        f(`${stem}いて`, `${kStem}いて`),
        f(`${stem}いた`, `${kStem}いた`),
        f(`${stem}んで`, `${kStem}んで`),
        f(`${stem}あれる`, `${kStem}あれる`),
        f(`${stem}うれる`, `${kStem}うれる`),
      );
    } else if (end === 'る') {
      // 误当成2类一段的典型错误
      candidates.push(
        f(`${stem}ます`, `${kStem}ます`),
        f(`${stem}て`, `${kStem}て`),
        f(`${stem}ない`, `${kStem}ない`),
        f(`${stem}た`, `${kStem}た`),
        f(`${stem}いて`, `${kStem}いて`),
        f(`${stem}んで`, `${kStem}んで`),
      );
    } else if (end === 'む' || end === 'ぶ') {
      candidates.push(
        f(`${stem}んて`, `${kStem}んて`),
        f(`${stem}んた`, `${kStem}んた`),
        f(`${stem}って`, `${kStem}って`),
        f(`${stem}った`, `${kStem}った`),
        f(`${stem}いて`, `${kStem}いて`),
      );
    } else if (end === 'く' || end === 'ぐ') {
      candidates.push(
        f(`${stem}いで`, `${kStem}いで`),
        f(`${stem}いて`, `${kStem}いて`),
        f(`${stem}いだ`, `${kStem}いだ`),
        f(`${stem}いた`, `${kStem}いた`),
        f(`${stem}って`, `${kStem}って`),
        f(`${stem}った`, `${kStem}った`),
      );
    } else if (end === 'つ') {
      candidates.push(
        f(`${stem}つます`, `${kStem}つます`),
        f(`${stem}ちない`, `${kStem}ちない`),
        f(`${stem}いて`, `${kStem}いて`),
        f(`${stem}んで`, `${kStem}んで`),
        f(`${stem}ちれる`, `${kStem}ちれる`),
      );
    } else if (end === 'す') {
      candidates.push(
        f(`${stem}って`, `${kStem}って`),
        f(`${stem}いて`, `${kStem}いて`),
        f(`${stem}しない`, `${kStem}しない`),
        f(`${stem}しれる`, `${kStem}しれる`),
      );
    }
    // 补入该动词的其他形态作为兜底干扰
    for (const k of ALL_FORM_KEYS) {
      if (k !== form) candidates.push(verb.forms[k]);
    }
  }

  // 去重（按 jp + kana 联合去重，确保 来る 读音题不冲突）
  const ansSig = `${ans.jp}|${ans.kana}`;
  const seen = new Set<string>([ansSig]);
  const distractors: VerbDrillOption[] = [];
  for (const c of candidates) {
    const sig = `${c.jp}|${c.kana}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    distractors.push({ label: c.jp, kana: c.kana, isAns: false });
    if (distractors.length >= 3) break;
  }

  const showKanaDiff = verb.id === 'v-kuru';
  const answerOpt: VerbDrillOption = {
    label: showKanaDiff ? `${ans.jp}（${ans.kana}）` : ans.jp,
    kana: ans.kana,
    isAns: true,
  };
  const finalDistractors = distractors.map((d) => ({
    ...d,
    label: showKanaDiff ? `${d.label}（${d.kana}）` : d.label,
  }));

  return shuffle([answerOpt, ...finalDistractors]);
}

export function buildVerbQuestion(verb: JpVerbEntry, form: VerbFormKey): VerbDrillQuestion {
  return {
    key: `${verb.id}-${form}`,
    verb,
    form,
    answer: verb.forms[form],
    options: buildVerbOptions(verb, form),
    ruleExplain: getVerbRuleExplain(verb, form),
  };
}

interface JpVerbTrainerProps {
  onSpeak: (text: string) => void;
  onAddSrsWrong: (item: {
    id: string;
    level: JpLevel;
    jpRuby: string;
    zh: string;
    note: string;
  }) => void;
}

export function JpVerbTrainer({ onSpeak, onAddSrsWrong }: JpVerbTrainerProps) {
  const [formFilter, setFormFilter] = useState<'all' | VerbFormKey>('all');
  const [groupFilter, setGroupFilter] = useState<'all' | VerbGroup>('all');
  const [roundSize, setRoundSize] = useState<10 | 20>(10);

  const [questions, setQuestions] = useState<VerbDrillQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [wrongs, setWrongs] = useState<VerbDrillQuestion[]>([]);
  const [finished, setFinished] = useState(false);

  const filteredVerbs = useMemo(() => {
    return JP_VERB_BANK.filter((v) => groupFilter === 'all' || v.group === groupFilter);
  }, [groupFilter]);

  const startRound = (customList?: VerbDrillQuestion[]) => {
    if (customList && customList.length > 0) {
      setQuestions(shuffle(customList));
      setIdx(0);
      setPicked(null);
      setScore(0);
      setWrongs([]);
      setFinished(false);
      return;
    }
    const pool = filteredVerbs.length ? filteredVerbs : JP_VERB_BANK;
    const forms: VerbFormKey[] = formFilter === 'all' ? ALL_FORM_KEYS : [formFilter];
    const allPairs: Array<{ verb: JpVerbEntry; form: VerbFormKey }> = [];
    for (const verb of pool) {
      for (const form of forms) {
        allPairs.push({ verb, form });
      }
    }
    const chosen = shuffle(allPairs)
      .slice(0, Math.min(roundSize, allPairs.length))
      .map((p) => buildVerbQuestion(p.verb, p.form));
    setQuestions(chosen);
    setIdx(0);
    setPicked(null);
    setScore(0);
    setWrongs([]);
    setFinished(false);
  };

  const cur = questions[idx] || null;

  const handleChoose = (optIdx: number) => {
    if (!cur || picked !== null) return;
    setPicked(optIdx);
    const ok = Boolean(cur.options[optIdx]?.isAns);
    beep(ok ? 'ok' : 'no');
    onSpeak(cur.answer.kana);
    if (ok) {
      setScore((s) => s + 1);
    } else {
      setWrongs((prev) => (prev.some((w) => w.key === cur.key) ? prev : [...prev, cur]));
      onAddSrsWrong({
        id: `verb-${cur.key}`,
        level: cur.verb.jlpt === 'N5' ? 'L1' : 'L2',
        jpRuby: `${cur.verb.dict} → ${cur.answer.jp}（${cur.answer.kana}）`,
        zh: `【动词${VERB_FORM_META[cur.form].short}】${cur.verb.zh}`,
        note: cur.ruleExplain,
      });
    }
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      setFinished(true);
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  };

  // 设置大厅
  if (questions.length === 0) {
    return (
      <div className="jp-vt-box">
        <div className="jp-vt-intro">
          <div className="jp-vt-title">⚡ 动词变形快刷（40 高频词 × 6 大必考形态）</div>
          <div className="jp-vt-sub">
            专攻中国人最容易卡壳的「て形音便 / う→わ / 1类る陷阱 / 行く例外 / 可能与被动形」。答错自动收入云端复习本！
          </div>
        </div>

        <div className="jp-vt-sec">
          <div className="jp-vt-lab">1. 选择要刷的变形</div>
          <div className="jp-vt-chips">
            <button
              type="button"
              className={`jp-scaf-btn${formFilter === 'all' ? ' on' : ''}`}
              onClick={() => setFormFilter('all')}
            >
              🔀 全形混刷
            </button>
            {ALL_FORM_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className={`jp-scaf-btn${formFilter === k ? ' on' : ''}`}
                onClick={() => setFormFilter(k)}
              >
                {VERB_FORM_META[k].short}
              </button>
            ))}
          </div>
        </div>

        <div className="jp-vt-sec">
          <div className="jp-vt-lab">2. 动词分类（当前 {filteredVerbs.length} 个词）</div>
          <div className="jp-vt-chips">
            {(
              [
                ['all', '🌐 全部 40 词'],
                [1, '1类·五段（24）'],
                [2, '2类·一段（12）'],
                [3, '3类·不规则（4）'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={String(val)}
                type="button"
                className={`jp-scaf-btn${groupFilter === val ? ' on' : ''}`}
                onClick={() => setGroupFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="jp-vt-sec">
          <div className="jp-vt-lab">3. 每轮题数</div>
          <div className="jp-vt-chips">
            {([10, 20] as const).map((n) => (
              <button
                key={n}
                type="button"
                className={`jp-scaf-btn${roundSize === n ? ' on' : ''}`}
                onClick={() => setRoundSize(n)}
              >
                {n} 题快刷
              </button>
            ))}
          </div>
        </div>

        <div className="jp-vt-start-row">
          <button type="button" className="btn primary" onClick={() => startRound()}>
            ⚡ 开始动词变形快刷
          </button>
        </div>
      </div>
    );
  }

  // 本轮结算
  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="jp-vt-box jp-vt-done">
        <div className="jp-vt-done-ico">{pct >= 90 ? '🏆' : pct >= 70 ? '💪' : '🔥'}</div>
        <div className="jp-vt-done-score">
          {score} / {questions.length}（正确率 {pct}%）
        </div>
        <div className="jp-vt-sub">
          {wrongs.length === 0
            ? '太稳了！这轮动词变形零失误，考场反应速度已经上来了！'
            : `有 ${wrongs.length} 题已自动加入你的云端「🧠 间隔复习」本，建议趁热再刷一遍错题。`}
        </div>

        {wrongs.length > 0 && (
          <div className="jp-dr-wronglist">
            <div className="jp-dr-wrong-h">本轮易错变形（点喇叭听读音）</div>
            {wrongs.map((w) => (
              <div key={w.key} className="jp-dr-wrong-row">
                <button
                  type="button"
                  className="jp-mini-say"
                  onClick={() => onSpeak(w.answer.kana)}
                >
                  🔊
                </button>
                <div className="jp-dr-wrong-main">
                  <b>
                    {w.verb.dict} → {w.answer.jp}
                  </b>
                  <span>
                    {VERB_FORM_META[w.form].short} · {w.answer.kana}
                  </span>
                </div>
                <span className="jp-dr-wrong-zh">{w.verb.zh}</span>
              </div>
            ))}
          </div>
        )}

        <div className="jp-dr-done-btns">
          {wrongs.length > 0 && (
            <button type="button" className="btn primary" onClick={() => startRound(wrongs)}>
              🔁 只刷这 {wrongs.length} 道错题
            </button>
          )}
          <button type="button" className="btn mint" onClick={() => startRound()}>
            ⚡ 再来一轮新题
          </button>
          <button type="button" className="btn ghost" onClick={() => setQuestions([])}>
            返回筛选
          </button>
        </div>
      </div>
    );
  }

  // 做题页
  return (
    <div className="jp-quiz-box">
      <div className="dt-meta-bar">
        <span className="q-badge">
          ⚡ 第 {idx + 1} / {questions.length} 题 · {cur.verb.jlpt} · {cur.verb.group}类动词
        </span>
        <span className="q-score">答对 {score}</span>
      </div>

      <div className="jp-vt-card">
        <div className="jp-vt-badge-row">
          <span className="jp-vt-form-pill">请变 → {VERB_FORM_META[cur.form].label}</span>
          <button type="button" className="jp-tool-btn" onClick={() => onSpeak(cur.verb.kana)}>
            🔊 听原形
          </button>
        </div>
        <div className="jp-vt-dict">
          {cur.verb.dict}
          <span>（{cur.verb.kana}）</span>
        </div>
        <div className="jp-vt-meaning">中文：{cur.verb.zh} · {VERB_FORM_META[cur.form].usage}</div>
      </div>

      <div className="jp-quiz-opts">
        {cur.options.map((opt, oi) => {
          let cls = 'jp-quiz-opt';
          if (picked !== null) {
            if (opt.isAns) cls += ' right';
            else if (picked === oi) cls += ' wrong';
          }
          return (
            <button
              key={`${cur.key}-${oi}`}
              type="button"
              className={cls}
              disabled={picked !== null}
              onClick={() => handleChoose(oi)}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="jp-explain-box">
          <div className="jp-explain-main">
            {cur.options[picked]?.isAns ? '✅ 变形正确！' : `❌ 正确答案：${cur.answer.jp}（${cur.answer.kana}）`}
          </div>
          <div className="jp-explain-sub">{cur.ruleExplain}</div>
          <div className="jp-vt-next-row">
            <button type="button" className="jp-tool-btn" onClick={() => onSpeak(cur.answer.kana)}>
              🔊 再听正确变形
            </button>
            <button type="button" className="btn primary" onClick={handleNext}>
              {idx + 1 >= questions.length ? '查看本轮结算 →' : '下一题 →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
