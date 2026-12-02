import type { DecisionLog, LaunchPlaybook, Project } from '../types';

export const SEED_PROJECTS: Project[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    title: 'ai-product-scout',
    tagline: '零封号风险的 AI 产品灵感雷达 Skill（X + Show HN + Product Hunt）',
    status: 'polishing',
    progress: 90,
    target_days: 1,
    due_date: '2026-12-01',
    next_action: '在 GitHub 新建 ai-product-scout 仓库并执行 git push -u origin main',
    scope_in: 'SKILL.md（6 条 AI Product Taste 标准）+ 免登录 FxTwitter 抓取脚本 + 中英 README',
    scope_out: '不碰个人 X Cookie、不做复杂后台爬虫、不接收费官方 API',
    github_url: 'https://github.com/lucyli-lpl/ai-product-scout',
    demo_url: '',
    tags: ['Agent Skill', 'AI Taste', 'Zero-Risk'],
    updated_at: '2026-11-30T18:30:00Z',
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    title: 'portfolio-pm (ShipLog)',
    tagline: 'AI PM 个人作品集项目管理 + 决策溯源 + 发布运营看板',
    status: 'building',
    progress: 75,
    target_days: 2,
    due_date: '2026-12-02',
    next_action: '连接 Supabase 项目执行 schema.sql，填入 .env 并部署上线',
    scope_in: '进度看板 + 按项目检索的结构化决策文档 + GitHub/X/小红书发布建议',
    scope_out: '不做多用户权限系统、不做复杂甘特图、不堆砌冗余字段',
    github_url: 'https://github.com/lucyli-lpl/portfolio-pm',
    demo_url: '',
    tags: ['Supabase', 'React', 'Portfolio'],
    updated_at: '2026-11-30T18:35:00Z',
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    title: 'ai-design-patterns',
    tagline: '把静态 AI 设计模式库升级为 6 张可交互体验的微沙盒卡片站',
    status: 'scoping',
    progress: 35,
    target_days: 2,
    due_date: '2026-12-06',
    next_action: '锁定 6 个最经典的 AI 交互模式（划词改写、置信度高亮、人机确认边界等），周末上线 v1',
    scope_in: '6 张带真实交互动效的 AI Pattern 卡片 + 一键复制实现 Prompt',
    scope_out: '不再无限扩充几十个词条，先封板 v1.0 达成 100% 完工',
    github_url: 'https://github.com/lucyli-lpl/ai-design-patterns',
    demo_url: '',
    tags: ['Design Engineering', 'Interactive', 'Showcase'],
    updated_at: '2026-11-30T18:20:00Z',
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    title: 'lost-archive-bureau',
    tagline: '失落文明交互档案馆（强叙事与复古视觉审美实验）',
    status: 'building',
    progress: 50,
    target_days: 4,
    due_date: '2026-12-13',
    next_action: '收口 3 份完整档案交互页 + 加入 1 个 AI 档案解密彩蛋，直接发版上线',
    scope_in: '3 个高完成度交互档案 + 沉浸式排版与音效/动效细节',
    scope_out: '不追求无限世界观剧情线，聚焦“打开 10 秒记住你的审美”',
    github_url: 'https://github.com/lucyli-lpl/lost-archive-bureau',
    demo_url: '',
    tags: ['Creative UI', 'Narrative', 'TypeScript'],
    updated_at: '2026-11-17T10:00:00Z',
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    title: 'ToBSales_MVP',
    tagline: '面向 B2B 销售对话的语义信号提取与客户洞察 MVP',
    status: 'idea',
    progress: 30,
    target_days: 5,
    due_date: '2026-12-20',
    next_action: '砍掉重型 CRM 客户管理模块，聚焦“粘贴一段销售录音文本 -> 10 秒输出成交风险卡片”',
    scope_in: '单页粘贴销售对话 -> 提取买点/异议/下一步行动结构化卡片',
    scope_out: '坚决不做完整 CRM 增删改查和复杂账号体系',
    github_url: 'https://github.com/lucyli-lpl/ToBSales_MVP',
    demo_url: '',
    tags: ['B2B AI', 'Workflow', 'Scope Cut'],
    updated_at: '2026-11-17T10:00:00Z',
  },
];

export const SEED_DECISIONS: DecisionLog[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    project_id: '11111111-1111-4111-8111-111111111101',
    title: '排除所有依赖个人 X Cookie 的抓取方案，全面转向零封号风险架构',
    category: 'tech_choice',
    context: '需要持续监控 X 上的小而精 AI 项目灵感，但使用本地浏览器 Cookie 存在封号或风控风险。',
    decision: '采用“公开聚合检索（PromptShipped / Show HN / Product Hunt）+ 免登录 FxTwitter API 补全单条推文”的零账号方案。',
    alternatives_rejected: 'twitter-cli / bird CLI（需读取本地 Cookie，有封号风险）；官方 Basic API（$200/月性价比低）。',
    decided_at: '2026-11-30',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    project_id: '11111111-1111-4111-8222-222222222202'.replace('8222', '8111').replace('22222222', '11111111').replace('2222-4222', '1111-4111').replace('222222222202', '111111111102'),
    title: '作品集项目管理器支持 Supabase + 本地模式无缝切换，确保 2 天内可用',
    category: 'tech_choice',
    context: '希望用 Supabase 做数据管理，但还没建库，不想被环境配置卡住进度。',
    decision: '先提供完整 Supabase schema.sql 与标准客户端封装，未填 .env 时自动走 localStorage 演示模式，填入密钥即无缝切入 Supabase。',
    alternatives_rejected: '强依赖后端 API 服务或复杂的 OAuth 多租户登录（会拖慢个人工具上线节奏）。',
    decided_at: '2026-11-30',
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    project_id: '11111111-1111-4111-8111-111111111103',
    title: '封板 6 张交互卡片，终结“活文档永远写不完”陷阱',
    category: 'scope_cut',
    context: 'ai-design-patterns 作为活文档库容易无限扩张，导致一直没有“完工上线”的里程碑。',
    decision: '将 v1.0 严格锁定为 6 个高频 AI 交互模式的真实可玩卡片，先发布上线并挂到个人 Astro 主站。',
    alternatives_rejected: '继续收集 50+ 静态截图案例再统一排版。',
    decided_at: '2026-11-30',
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    project_id: '11111111-1111-4111-8111-111111111105',
    title: '砍掉客户管理 CRUD，聚焦单点“对话语义风险卡片”',
    category: 'pivot',
    context: '同时做语义分析和 CRM 数据管理切口太大，单人开发极易烂尾。',
    decision: '重构为单页极简工具：粘贴销售对话文本，10 秒输出结构化买点与成交风险卡片。',
    alternatives_rejected: '做成完整的微型 B2B CRM 系统。',
    decided_at: '2026-11-30',
  },
];

export const SEED_PLAYBOOKS: LaunchPlaybook[] = [
  {
    id: '33333333-3333-4333-8333-333333333301',
    project_id: '11111111-1111-4111-8111-111111111101',
    github_checklist: [
      { id: 'c1', label: 'README 包含一句话价值、截图/结构图和 3 行安装命令', done: true },
      { id: 'c2', label: '移除所有本地绝对路径和隐私信息', done: true },
      { id: 'c3', label: '在 GitHub 新建仓库并推送 main 分支', done: false },
      { id: 'c4', label: '添加 GitHub Topics（agent-skill, ai-pm, product-taste）', done: false },
    ],
    x_draft: `I built an open-source Agent Skill for AI PMs: ai-product-scout 🔍

Instead of scrolling X for hours (or risking account bans with cookie scrapers), my agent scouts small, high-taste, weekend-buildable AI projects and dissects them by 6 product taste rules:
1. One sharp job
2. Beyond the chatbox
3. 10-second Aha moment
4. Human-in-the-loop restraint

Zero login. Zero ban risk.
Repo: https://github.com/lucyli-lpl/ai-product-scout`,
    xhs_draft: `【标题】做 AI 产品经理，我写了个“零封号风险”的 Agent Skill 帮我全网挖高审美小项目！

【首图建议】深色极简卡片：左半边是「6 条 AI Product Taste 筛选标准」，右半边是运行后的「作品集复刻卡」截图。

【正文】
很多 AI PM 想丰富作品集，但从 0 想点子太难、直接套壳聊天框又太没品味。
我给自己写了一个开源 Agent Skill（ai-product-scout）：
✅ 不碰个人 X 账号 Cookie，0 封号风险
✅ 自动过滤水帖和套壳，只挑「去对话框化、10 秒有视觉/价值冲击、周末就能做完」的小而精项目
✅ 直接输出复刻可行性 + 个人微创新建议

已经开源在 GitHub（lucyli-lpl/ai-product-scout），评论区扣 1 发链接，欢迎一起交流 AI Product Taste！

#AI产品经理 #作品集 #VibeCoding #独立开发 #AIAgent`,
    growth_notes: 'X 适合发英文简洁版 + 附一张终端/卡片截图，带 #buildinpublic；小红书重点突出「AI PM 作品集焦虑 + 6 条 Taste 筛选标准」干货感，收藏率会很高。',
    published_github: false,
    published_x: false,
    published_xhs: false,
  },
  {
    id: '33333333-3333-4333-8333-333333333302',
    project_id: '11111111-1111-4111-8111-111111111102',
    github_checklist: [
      { id: 'c1', label: '在 Supabase 执行 schema.sql 建表', done: false },
      { id: 'c2', label: '配置 .env 并验证读写 Supabase', done: false },
      { id: 'c3', label: '部署到 Vercel 并录制 15 秒操作 GIF 放进 README', done: false },
      { id: 'c4', label: '挂载到个人主站 lucyli-lpl.github.io', done: false },
    ],
    x_draft: `My biggest weakness as a solo builder: starting 10 AI projects and finishing 2.

So I built ShipLog — a tiny Portfolio PM app (React + Supabase) that forces me to finish:
• Visual shipping board
• Searchable decision logs (every scope cut & pivot recorded)
• Built-in X & Xiaohongshu launch playbooks
• Paired with a scheduled AI Agent that actually nags me on deadlines

Shipping this tool IS project #1.
https://github.com/lucyli-lpl/portfolio-pm`,
    xhs_draft: `【标题】治好个人项目“永远做一半”！我用 Supabase + AI 做了个作品集督促看板

【首图建议】看板首页高质感暗色截图 + 顶部「完成率统计 & AI 项目经理催更条」红框高亮。

【正文】
翻了一下自己的 GitHub，点子很多、方法论很全，但总觉得项目做了一半就放那了……
痛定思痛，我给自己做了个极简的「AI 作品集项目管理器」：
1️⃣ 首页进度看板：强制每个项目写清「做什么」和「坚决不做什么」
2️⃣ 决策溯源文档：每次和 AI 讨论砍需求、改方案都结构化存进 Supabase，面试复盘直接查
3️⃣ 运营发布台：项目做完自动配好 GitHub 清单 + X/小红书文案草稿
4️⃣ 定时催更：让 AI Agent 当我的项目经理，到期就催我推进下一步！

#AI产品经理 #个人作品集 #Supabase #独立开发 #效率工具`,
    growth_notes: '“治好烂尾”在 X 和小红书都是极强共鸣点！上线后录一段 15 秒丝滑切换看板 + 决策溯源的录屏，互动率会比纯文字高 3 倍。',
    published_github: false,
    published_x: false,
    published_xhs: false,
  },
];

export function createDefaultPlaybook(project: Project): LaunchPlaybook {
  return {
    id: crypto.randomUUID(),
    project_id: project.id,
    github_checklist: [
      { id: 'c1', label: '补全 README（一句话定位 + 15 秒演示 GIF + 技术栈）', done: false },
      { id: 'c2', label: '检查无硬编码密钥或本地路径', done: false },
      { id: 'c3', label: '部署可点击的在线 Demo（Vercel / GitHub Pages）', done: false },
      { id: 'c4', label: '同步更新到个人作品集主站 lucyli-lpl.github.io', done: false },
    ],
    x_draft: `Just shipped ${project.title} 🚀

${project.tagline}

Built in ${project.target_days} days with a strict scope:
✅ In: ${project.scope_in || 'Core interactive loop'}
❌ Cut: ${project.scope_out || 'Feature bloat'}

Try it / code: ${project.demo_url || project.github_url || '<link>'}
#buildinpublic #AI`,
    xhs_draft: `【标题】${project.target_days} 天做完一个小而精的 AI 作品：${project.title}

【首图建议】产品核心交互界面截图 + 一句话亮点大字标。

【正文】
这次强迫自己严格控范围，终于把「${project.title}」完整上线了！
✨ 核心解决：${project.tagline}
✂️ 克制砍掉：${project.scope_out || '所有非核心功能'}

源码和在线体验链接放在评论区，欢迎同行交流产品交互细节～
#AI产品经理 #作品集 #独立开发 #小而美`,
    growth_notes: '发布后 24 小时内收集评论区真实反馈，挑 1~2 条记入「决策溯源文档」作为 v1.1 迭代依据。',
    published_github: false,
    published_x: false,
    published_xhs: false,
  };
}
