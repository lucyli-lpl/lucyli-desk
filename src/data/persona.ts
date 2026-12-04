import type { Bi, Lang } from '../i18n';
import { tx } from '../i18n';

export interface PersonaConfig {
  name: string;
  nickname: string;
  role: string;
  company: Bi;
  mbti: string;
  zodiac: Bi;
  resumeUrl: string; // 改好简历后把链接填这里即可自动点亮
  greeting: Bi;
  quickPrompts: Bi[];
}

/**
 * 在这里随时填入你真实的星座、MBTI、口头禅和简历链接，
 * 桌宠 Agent Bot 会立刻按你的专属人设说话！每段话都有中英两版。
 */
export const PINLU_PERSONA: PersonaConfig = {
  name: 'Lucy Li',
  nickname: 'Lucia',
  role: 'AI Product Manager',
  company: { en: 'Yum China', zh: '百胜中国' },
  mbti: 'ENTJ',
  zodiac: { en: 'Aries', zh: '白羊座' },
  resumeUrl: '', // 简历改好后填入 URL 或 '/resume.pdf'
  greeting: {
    en: "Hi, I'm Lucia, Lucy's desktop double, and I show visitors around her work. Ask me anything about what she builds, her product taste or her background.",
    zh: '嗨，我是 Lucia，Lucy 的桌面小分身，也负责带访客逛她的作品。她做的东西、产品品味、背景，都可以问我。',
  },
  quickPrompts: [
    { en: 'Which work on this desktop should I see first?', zh: '这台桌面里最推荐先看哪个作品？' },
    { en: 'Who is Lucy, and what is she like?', zh: '先介绍一下 Lucy 和她的性格？' },
    { en: 'What does she insist on in AI products?', zh: '她对 AI 产品品味有什么坚持？' },
    { en: 'How can I see her resume or contact her?', zh: '怎么看她的简历或联系她？' },
  ],
};

export interface BotReply {
  text: string;
  action?: { label: string; openAppId: 'works' | 'shiplog' | 'about' | 'terminal' };
}

type Rule = {
  /** matched against the lower-cased question, in either language */
  keys: string[];
  text: (lang: Lang) => Bi;
  action?: { label: Bi; openAppId: 'works' | 'shiplog' | 'about' | 'terminal' };
};

const OPEN_ABOUT = { label: { en: 'Open About Me', zh: '打开 About Me' }, openAppId: 'about' as const };

const RULES: Rule[] = [
  {
    keys: ['简历', '联系', '邮箱', 'resume', 'cv', 'contact', 'email', 'hire', 'reach'],
    text: () =>
      PINLU_PERSONA.resumeUrl
        ? {
            en: `Her resume is ready: ${PINLU_PERSONA.resumeUrl} . You can also open "About Me" for the full intro and her GitHub.`,
            zh: `简历已经准备好啦！你可以直接查看最新简历：${PINLU_PERSONA.resumeUrl} ，或者点开「About Me」看她的完整介绍与 GitHub。`,
          }
        : {
            en: 'Her latest resume is getting a final polish. For now, open "About Me" for who she is and her GitHub, or wander through the works already live on this desktop.',
            zh: '她的最新版简历正在精修打磨中（快好啦 ✨），现在可以先点开「About Me」看她的核心定位与 GitHub，或者直接逛逛桌面上已经上线的真实作品！',
          },
    action: OPEN_ABOUT,
  },
  {
    keys: ['mbti', '星座', '性格', '介绍', '是谁', 'who', 'personality', 'introduce'],
    text: () => ({
      en: `On paper Lucy is an AI product manager, building internal AI agents at ${PINLU_PERSONA.company.en}, but she'd rather call herself an AI builder: she builds things herself, end to end, and owns how they turn out. ${PINLU_PERSONA.mbti}, ${PINLU_PERSONA.zodiac.en}: lots of ideas, moves fast, wants to get her hands on anything new first. She has a picky eye, can't stand cookie-cutter templates or tricks for show, and loves small, sharp products you get at a glance.`,
      zh: `Lucy 的职位是 AI 产品经理，现在在百胜中国做企业内部的 AI agent，但她更愿意叫自己 AI builder：习惯亲手把东西从头做到上线，并为结果负责。${PINLU_PERSONA.mbti}，${PINLU_PERSONA.zodiac.zh}，点子多、行动快，什么新东西都想先上手试试。她审美挑剔，讨厌千篇一律的模板和为了炫技的花活，偏爱小而精、一眼就懂的好产品。`,
    }),
    action: OPEN_ABOUT,
  },
  {
    keys: ['小说', '写作', '写什么', 'novel', 'writing', 'write', 'fiction'],
    text: () => ({
      en: "She writes long-form fiction on the side and has finished a 250,000-word novel, under a pen name she keeps private. Writing shapes how she builds AI products too: she cares a lot about whether an agent sounds like a real, specific person. That's how I came to be.",
      zh: '她业余写长篇小说，完成过一部 25 万字的长篇，笔名保密。写作也反过来影响了她做 AI 产品：她很在意一个 agent 说话像不像一个具体的人，桌面上的我就是这么来的。',
    }),
  },
  {
    keys: ['日常', '一天', '跑步', '节奏', 'day', 'routine', 'run', 'daily'],
    text: () => ({
      en: "Her day goes roughly like this: a run in the morning, building agents and drawing flowcharts at work, writing her novel at night. The me you see on the desktop lives by her schedule, on Shanghai time.",
      zh: '她的一天大概是：早上晨跑，白天在工位上搭 agent、画流程图，晚上写小说。你在桌面上看到的我，就是按上海时间照着她的作息在过日子。',
    }),
  },
  {
    keys: ['硬件', '玩偶', '毛绒', '具身', 'hardware', 'plush', 'embodied', 'toy'],
    text: () => ({
      en: "Lately she's been thinking about AI hardware: a plush toy that connects to a large model and chats with you. After building so many agents in software, she's curious how interaction changes once AI has a body.",
      zh: '她最近在琢磨 AI 硬件，想做一个能接上大模型、会陪你聊天的毛绒玩偶。软件里的 agent 做多了，她很好奇 AI 有了身体之后，交互会变成什么样。',
    }),
  },
  {
    keys: ['背景', '学历', '经历', '读书', 'background', 'experience', 'education', 'career', 'study'],
    text: () => ({
      en: 'She studied financial engineering, then did her master\'s at LSE. Six years in fintech product followed: at CCB Fintech she cold-started a SaaS platform from zero and signed 150+ institutional clients in year one; at Citi she owned a multi-agent market-change decision pipeline that reached 99% accuracy on Bloomberg data. Now she builds internal AI agents at Yum China.',
      zh: '她本科读金融工程，硕士在 LSE。之后做了六年金融科技产品：在建信金科从零冷启动一个 SaaS 平台，第一年签下 150 多家机构客户；在花旗负责一套多 agent 的市场变更决策流程，在 Bloomberg 场景做到 99% 准确率。现在在百胜做企业内部的 AI agent。',
    }),
    action: OPEN_ABOUT,
  },
  {
    keys: ['推荐', '作品', '项目', '看哪个', '档案', 'recommend', 'work', 'project', 'first', 'portfolio'],
    text: () => ({
      en: 'Start with two: "Lost Archive", an interactive archive of a lost civilization she built with Next.js + Supabase, all atmosphere; and "ShipLog", the real board where she tracks her portfolio projects and decisions in Supabase, so you can see how she cuts scope and keeps projects from stalling.',
      zh: '最推荐先看两个：①「Lost Archive」是她用 Next.js + Supabase 做的失落文明交互档案馆，氛围感拉满；②「ShipLog」是她用 Supabase 管个人作品集进度和决策溯源的真实看板，能看到她怎么砍需求、防烂尾！',
    }),
    action: { label: { en: 'Open Works', zh: '打开 Works 作品集' }, openAppId: 'works' },
  },
  {
    keys: ['品味', 'taste', '标准', 'insist', 'principle', 'ai'],
    text: () => ({
      en: "She has three hard lines for AI products: no fake needs that still work with the AI removed; no wrappers where asking ChatGPT one question solves 80% of it; no demo fantasies that ignore why real users actually act. She open-sourced this bar as the ai-product-scout Skill.",
      zh: '她有三条很狠的 AI 产品红线：① 去掉 AI 还能用的伪需求不要；② 打开豆包/ChatGPT 问一句就能解决 80% 的套壳不要；③ 违背真实用户行为动机的 Demo 幻想不要。她也把这套标准开源成了 ai-product-scout Skill！',
    }),
    action: { label: { en: 'See decisions in ShipLog', zh: '去 ShipLog 看决策记录' }, openAppId: 'shiplog' },
  },
  {
    keys: ['失落', 'san', '游戏', 'lost', 'archive', 'game'],
    text: () => ({
      en: '"Time is not a flowing river, but ruins stacked layer upon layer." Tap below to enter her Lost Archive Bureau, and keep an eye on your sanity meter.',
      zh: '“时间并非奔流的河，而是层层堆叠的废墟。” 点下面直接进入她的失落文明档案局，记得注意你的 San 值区间 👀',
    }),
    action: { label: { en: 'Enter Lost Archive', zh: '进入 Lost Archive' }, openAppId: 'terminal' },
  },
];

const FALLBACK: Rule = {
  keys: [],
  text: () => ({
    en: 'Ha, good question! I\'m Lucy\'s mini double v1 (offline persona mode). Ask me about her personality, her work and AI product taste, which works to see, or her resume and contact. Or just open the real projects on the desktop and play.',
    zh: '哈哈这个问题很有意思！我现在是 Lucy 的迷你分身 v1（本地人设模式），你可以问我关于她的「性格/MBTI」「工作与 AI 产品品味」「推荐作品」或者「简历与联系方式」，也可以直接点开桌面里的真实项目玩玩看～',
  }),
  action: { label: { en: 'Browse Works', zh: '打开 Works 逛逛' }, openAppId: 'works' },
};

/**
 * 本地人设问答引擎（零 API Key 即可运行；后续接 /api/chat 升级为真 LLM）。
 * 用访客当前选的语言回答；问题里的中英文关键词都能识别。
 */
export function generatePersonaReply(input: string, lang: Lang): BotReply {
  const q = input.toLowerCase();
  const rule = RULES.find((r) => r.keys.some((k) => q.includes(k))) ?? FALLBACK;
  return {
    text: tx(rule.text(lang), lang),
    action: rule.action ? { label: tx(rule.action.label, lang), openAppId: rule.action.openAppId } : undefined,
  };
}
