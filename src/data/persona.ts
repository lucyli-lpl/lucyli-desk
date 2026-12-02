export interface PersonaConfig {
  name: string;
  nickname: string;
  role: string;
  company: string;
  mbti: string;
  zodiac: string;
  resumeUrl: string; // 改好简历后把链接填这里即可自动点亮
  greeting: string;
  quickPrompts: string[];
}

/**
 * 在这里随时填入你真实的星座、MBTI、口头禅和简历链接，
 * 桌宠 Agent Bot 会立刻按你的专属人设说话！
 */
export const PINLU_PERSONA: PersonaConfig = {
  name: 'Pinlu Li',
  nickname: 'Lucia',
  role: 'AI Product Manager',
  company: 'YUMC',
  mbti: 'ENTP',
  zodiac: '白羊座',
  resumeUrl: '', // 简历改好后填入 URL 或 '/resume.pdf'
  greeting: '嗨，我是 Lucia，Pinlu 的桌面小分身。来我家坐坐吧，可以聊聊她的 AI 作品、产品品味或者背景。',
  quickPrompts: [
    '先介绍一下 Pinlu 和她的性格？',
    '这台桌面里最推荐先看哪个作品？',
    '她对 AI 产品品味有什么坚持？',
    '怎么看她的简历或联系她？',
  ],
};

export interface BotReply {
  text: string;
  action?: { label: string; openAppId: 'works' | 'shiplog' | 'about' | 'terminal' };
}

/**
 * 本地人设问答引擎（零 API Key 即可丝滑运行；
 * 后续部署到 Vercel 时可直接把 PINLU_PERSONA 拼成 System Prompt 接 /api/chat 升级为真 LLM）
 */
export function generatePersonaReply(input: string): BotReply {
  const q = input.toLowerCase();

  if (q.includes('简历') || q.includes('resume') || q.includes('联系') || q.includes('邮箱')) {
    if (PINLU_PERSONA.resumeUrl) {
      return {
        text: `简历已经准备好啦！你可以直接查看最新简历：${PINLU_PERSONA.resumeUrl} ，或者点开「About Me」看她的完整介绍与 GitHub。`,
        action: { label: '打开 About Me', openAppId: 'about' },
      };
    }
    return {
      text: '她的最新版简历正在精修打磨中（快好啦 ✨），现在可以先点开「About Me」看她的核心定位与 GitHub，或者直接逛逛桌面上已经上线的真实作品！',
      action: { label: '打开 About Me', openAppId: 'about' },
    };
  }

  if (q.includes('mbti') || q.includes('星座') || q.includes('性格') || q.includes('介绍') || q.includes('是谁')) {
    return {
      text: `Pinlu 是在 YUMC 做 AI 产品的产品经理。MBTI 测出来是 ${PINLU_PERSONA.mbti}，${PINLU_PERSONA.zodiac}：点子多、爱追问、什么新东西都想先上手试试；不过一到工作里 J 属性就很强，排期、收尾和交付抓得很紧。她审美挑剔，讨厌千篇一律的模板和为了炫技的花活，偏爱小而精、一眼就懂的好产品。`,
      action: { label: '打开 About Me', openAppId: 'about' },
    };
  }

  if (q.includes('小说') || q.includes('写作') || q.includes('写什么')) {
    return {
      text: '她业余写长篇小说，完成过一部 25 万字的长篇，笔名保密。写作也反过来影响了她做 AI 产品：她很在意一个 agent 说话像不像一个具体的人，桌面上的我就是这么来的。',
    };
  }

  if (q.includes('日常') || q.includes('一天') || q.includes('跑步') || q.includes('节奏')) {
    return {
      text: '她的一天大概是：早上晨跑，白天在工位上搭 agent、画流程图，晚上写小说。你在桌面上看到的我，就是按上海时间照着她的作息在过日子。',
    };
  }

  if (q.includes('硬件') || q.includes('玩偶') || q.includes('毛绒') || q.includes('具身')) {
    return {
      text: '她最近在琢磨 AI 硬件，想做一个能接上大模型、会陪你聊天的毛绒玩偶。软件里的 agent 做多了，她很好奇 AI 有了身体之后，交互会变成什么样。',
    };
  }

  if (q.includes('背景') || q.includes('学历') || q.includes('经历') || q.includes('读书')) {
    return {
      text: '她本科读金融工程，硕士在 LSE。之后做了六年金融科技产品：在建信金科从零冷启动一个 SaaS 平台，第一年签下 150 多家机构客户；在花旗负责一套多 agent 的市场变更决策流程，在 Bloomberg 场景做到 99% 准确率。现在在百胜做企业内部的 AI agent。',
      action: { label: '打开 About Me', openAppId: 'about' },
    };
  }

  if (q.includes('推荐') || q.includes('作品') || q.includes('项目') || q.includes('看哪个') || q.includes('档案')) {
    return {
      text: '最推荐先看两个：①「Lost Archive」是她用 Next.js + Supabase 做的失落文明交互档案馆，氛围感拉满；②「ShipLog」是她用 Supabase 管个人作品集进度和决策溯源的真实看板，能看到她怎么砍需求、防烂尾！',
      action: { label: '打开 Works 作品集', openAppId: 'works' },
    };
  }

  if (q.includes('品味') || q.includes('taste') || q.includes('标准') || q.includes('ai')) {
    return {
      text: '她有三条很狠的 AI 产品红线：① 去掉 AI 还能用的伪需求不要；② 打开豆包/ChatGPT 问一句就能解决 80% 的套壳不要；③ 违背真实用户行为动机的 Demo 幻想不要。她也把这套标准开源成了 ai-product-scout Skill！',
      action: { label: '去 ShipLog 看决策记录', openAppId: 'shiplog' },
    };
  }

  if (q.includes('失落') || q.includes('san') || q.includes('游戏')) {
    return {
      text: '“时间并非奔流的河，而是层层堆叠的废墟。” 点下面直接进入她的失落文明档案局，记得注意你的 San 值区间 👀',
      action: { label: '进入 Lost Archive', openAppId: 'terminal' },
    };
  }

  return {
    text: `哈哈这个问题很有意思！我现在是 Pinlu 的迷你分身 v1（本地人设模式），你可以问我关于她的「性格/MBTI」「YUMC 与 AI 产品品味」「推荐作品」或者「简历与联系方式」，也可以直接点开桌面里的真实项目玩玩看～`,
    action: { label: '打开 Works 逛逛', openAppId: 'works' },
  };
}
