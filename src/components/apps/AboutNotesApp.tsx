import { ExternalLink, Mail } from 'lucide-react';
import { useLang } from '../../i18n';

/** About page copy, both languages side by side. */
const COPY = {
  en: {
    tagline: 'AI product manager · into small, sharp AI products and tools with low cognitive load and a restrained human/AI boundary.',
    judgeTitle: 'How I judge a good AI product',
    rules: [
      ['Not swallowed by general assistants', ': if asking a general chat assistant one question solves 80% of it, it shouldn’t be a standalone product.'],
      ['A familiar mental model', ': a good product needs no “figuring out”. It should feel as natural as opening your own work laptop.'],
      ['Put the capability boundary in the right place', ': AI takes the grunt work, and the key controls and the right to correct mistakes stay, gracefully, with people.'],
    ],
    deskTitle: "What's on this desktop",
    deskBefore: 'Open ',
    deskMid: ' to browse my open-source Agent Skills and methods, or open ',
    deskAfter: ' to see the portfolio board I’m pushing forward and the real decision log behind it.',
    site: 'Personal site',
  },
  zh: {
    tagline: 'AI 产品经理 · 关注「小而精、低认知负荷、人机边界克制」的 AI 产品与工具设计。',
    judgeTitle: '我怎么判断一个好的 AI 产品',
    rules: [
      ['反通用助手吞噬', '：如果打开通用聊天助手问一句就能解决 80%，就不值得做成独立产品。'],
      ['熟悉的心理模型', '：好产品不需要用户“探索怎么用”，像打开自己的工作电脑一样自然。'],
      ['把能力边界放对位置', '：AI 承担脏活累活，把关键控制权与容错权优雅留给人。'],
    ],
    deskTitle: '这台桌面里有什么',
    deskBefore: '你可以直接点开 ',
    deskMid: ' 浏览我开源的 Agent Skills 与方法论，或者点开 ',
    deskAfter: ' 查看我正在推进的作品集看板与真实决策溯源文档。',
    site: '个人主站',
  },
};

export function AboutNotesApp() {
  const { lang } = useLang();
  const c = COPY[lang];
  return (
    <div className="h-full overflow-y-auto bg-[#fffdf7] px-5 py-6 text-zinc-800 sm:px-8 sm:py-7">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="border-b border-amber-900/10 pb-4">
          <div className="text-[11px] font-medium uppercase tracking-widest text-amber-700/70">
            Notes · About Me
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            Hi, I&apos;m Lucy Li
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-600">{c.tagline}</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">{c.judgeTitle}</h2>
          <ul className="space-y-2 text-[13.5px] leading-relaxed text-zinc-700">
            {c.rules.map(([b, rest]) => (
              <li key={b}>
                • <strong>{b}</strong>
                {rest}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">{c.deskTitle}</h2>
          <p className="text-[13.5px] leading-relaxed text-zinc-600">
            {c.deskBefore}
            <strong>Works</strong>
            {c.deskMid}
            <strong>ShipLog</strong>
            {c.deskAfter}
          </p>
        </section>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <a
            href="https://github.com/lucyli-lpl"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-zinc-700"
          >
            GitHub (@lucyli-lpl)
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="https://lucyli-lpl.github.io"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 bg-white px-3.5 py-2 text-[12.5px] font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Mail className="h-3.5 w-3.5" />
            {c.site}
          </a>
        </div>
      </div>
    </div>
  );
}
