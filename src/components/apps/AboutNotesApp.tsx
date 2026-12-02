import { ExternalLink, Mail } from 'lucide-react';

export function AboutNotesApp() {
  return (
    <div className="h-full overflow-y-auto bg-[#fffdf7] px-8 py-7 text-zinc-800">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="border-b border-amber-900/10 pb-4">
          <div className="text-[11px] font-medium uppercase tracking-widest text-amber-700/70">
            Notes · About Me
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            Hi, I&apos;m Lucy Li
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-600">
            AI 产品经理 · 关注「小而精、低认知负荷、人机边界克制」的 AI 产品与工具设计。
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">
            我怎么判断一个好的 AI 产品
          </h2>
          <ul className="space-y-2 text-[13.5px] leading-relaxed text-zinc-700">
            <li>• <strong>反通用助手吞噬</strong>：如果打开通用聊天助手问一句就能解决 80%，就不值得做成独立产品。</li>
            <li>• <strong>熟悉的心理模型</strong>：好产品不需要用户“探索怎么用”，像打开自己的工作电脑一样自然。</li>
            <li>• <strong>把能力边界放对位置</strong>：AI 承担脏活累活，把关键控制权与容错权优雅留给人。</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">
            这台桌面里有什么
          </h2>
          <p className="text-[13.5px] leading-relaxed text-zinc-600">
            你可以直接点开 <strong>Works</strong> 浏览我开源的 Agent Skills 与方法论，或者点开{' '}
            <strong>ShipLog</strong> 查看我正在推进的作品集看板与真实决策溯源文档。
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
            个人主站
          </a>
        </div>
      </div>
    </div>
  );
}
