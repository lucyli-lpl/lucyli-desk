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
  mbti: 'ENTJ',
  zodiac: '', // 留空就不在回答里提星座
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
      text: `Pinlu 是目前在 YUMC 工作的 AI 产品经理（${[
        PINLU_PERSONA.mbti && `MBTI：${PINLU_PERSONA.mbti}`,
        PINLU_PERSONA.zodiac && `星座：${PINLU_PERSONA.zodiac}`,
      ]
        .filter(Boolean)
        .join(' · ')}）。她审美很挑剔、讨厌千篇一律的模板和为了炫技而做的花活，偏爱“小而精、低认知负荷、一眼懂”的好产品～`,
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
