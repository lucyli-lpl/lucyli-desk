import { useState } from 'react';
import { ExternalLink, FileCode2, Folder, Sparkles, Terminal } from 'lucide-react';
import { BiText, tx, useLang, type Bi } from '../../i18n';
import type { StringKey } from '../../i18n/strings';

interface WorkItem {
  id: string;
  name: string;
  category: 'skill' | 'methodology' | 'experiment';
  status: Bi;
  summary: Bi;
  highlight: Bi;
  stack: string[];
  githubUrl: string;
  openAppId?: string;
}

const WORKS: WorkItem[] = [
  {
    id: 'ai-product-scout',
    name: 'ai-product-scout',
    category: 'skill',
    status: { en: 'Open source · v2.1', zh: '已开源 v2.1' },
    summary: {
      en: 'A portfolio-idea radar Skill for AI PMs with zero account-ban risk: three real-need veto gates, plus a blind visual-taste calibration loop.',
      zh: '面向 AI 产品经理的零封号风险作品集选题雷达 Skill，内置三道真需求否决闸门与视觉品味盲评校准闭环。',
    },
    highlight: {
      en: 'Separates "picking a case" from the "PM upgrade menu", and keeps a personal taste-profile.md so the AI can\'t drift into its own idea of good taste.',
      zh: '将“选案例”与“PM 加强菜单”拆离，并沉淀个人 taste-profile.md 拒绝 AI 自嗨审美。',
    },
    stack: ['Agent Skill', 'FxTwitter API', 'Visual Calibration'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-product-scout',
  },
  {
    id: 'ai-pm-fieldbook',
    name: 'ai-pm-fieldbook',
    category: 'methodology',
    status: { en: 'Signature method', zh: '方法论代表作' },
    summary: {
      en: 'A capability-boundary method for enterprise AI products: split every product promise into three clear capability zones, and make the human/AI split and error tolerance explicit.',
      zh: '企业级 AI 产品能力边界方法论：将产品承诺拆分为三个清晰能力区间，明确人机分工与容错边界。',
    },
    highlight: {
      en: 'Answers the hardest question in enterprise AI: what goes to the model, and what must stay with people.',
      zh: '回答企业级 AI 产品最难的问题——什么交给模型，什么必须留给人。',
    },
    stack: ['AI PM Methodology', 'Capability Boundary'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-pm-fieldbook',
  },
  {
    id: 'ai-design-patterns',
    name: 'ai-design-patterns',
    category: 'methodology',
    status: { en: 'Interactive version in progress', zh: '升级交互版中' },
    summary: {
      en: 'A living catalog of AI design patterns, organized by interaction mode rather than by company, now being distilled into 6 hands-on interactive cards.',
      zh: 'AI 设计模式追踪库：按交互模式而非公司维度组织的活目录，正在收口为 6 张可交互体验卡片。',
    },
    highlight: {
      en: 'Focuses on how well the interface fits the task, instead of putting a chat box on everything.',
      zh: '聚焦界面与任务的贴合度，而非盲目堆砌聊天框。',
    },
    stack: ['HTML', 'AI Interaction Patterns'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-design-patterns',
  },
  {
    id: 'lost-archive-bureau',
    name: 'lost-archive-bureau',
    category: 'experiment',
    status: { en: 'Live on Vercel', zh: '已上线 Vercel' },
    summary: {
      en: 'An interactive archive of a lost civilization (Next.js 16 + a Supabase realtime message board): 6 encrypted sectors and a random investigator-identity protocol.',
      zh: '失落文明交互档案馆（Next.js 16 + Supabase 实时留言板）——6 大加密扇区与随机调查员身份协议。',
    },
    highlight: {
      en: '"Time is not a flowing river, but ruins stacked layer upon layer."',
      zh: '“时间并非奔流的河，而是层层堆叠的废墟。”',
    },
    stack: ['Next.js 16', 'Supabase Realtime', 'Interactive Archive'],
    githubUrl: 'https://github.com/lucyli-lpl/lost-archive-bureau',
    openAppId: 'terminal',
  },
  {
    id: 'ai-business-anatomy',
    name: 'ai-business-anatomy',
    category: 'skill',
    status: { en: 'Open source', zh: '已开源' },
    summary: {
      en: 'A suite of 3 AI Skills for deep company research: product teardowns, prospectus archaeology and autonomous synthesis.',
      zh: '面向深度公司研究的 3 个 AI Skills 套件：产品拆解、招股书考古与自主综合分析。',
    },
    highlight: {
      en: 'Turns business analysis into reusable, structured agent workflows.',
      zh: '把商业分析流程结构化为可复用的 Agent 工作流。',
    },
    stack: ['Agent Skills', 'Business Analysis'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-business-anatomy',
  },
];

const CATEGORIES = [
  { id: 'all', label: 'works.cat.all' },
  { id: 'skill', label: 'works.cat.skill' },
  { id: 'methodology', label: 'works.cat.methodology' },
  { id: 'experiment', label: 'works.cat.experiment' },
] as const satisfies readonly { id: string; label: StringKey }[];

interface WorksFinderAppProps {
  onOpenApp: (id: string) => void;
}

export function WorksFinderApp({ onOpenApp }: WorksFinderAppProps) {
  const { lang, t } = useLang();
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]['id']>('all');
  const [selected, setSelected] = useState<WorkItem>(WORKS[0]);

  const list = cat === 'all' ? WORKS : WORKS.filter((w) => w.category === cat);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-white text-zinc-800 sm:flex-row sm:overflow-hidden">
      {/* Finder Sidebar (a row of tabs on phones) */}
      <aside className="shrink-0 border-b border-black/[0.06] bg-[#f5f6f8] p-2 sm:w-40 sm:border-b-0 sm:border-r sm:p-3">
        <div className="mb-2 hidden px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 sm:block">
          {t('works.favorites')}
        </div>
        <div className="flex gap-1 overflow-x-auto text-[12.5px] sm:block sm:space-y-0.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCat(c.id);
                const first = c.id === 'all' ? WORKS[0] : WORKS.find((w) => w.category === c.id);
                if (first) setSelected(first);
              }}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left font-medium transition sm:w-full ${
                cat === c.id
                  ? 'bg-sky-500/15 text-sky-700'
                  : 'text-zinc-600 hover:bg-black/[0.04]'
              }`}
            >
              <Folder className="h-3.5 w-3.5 shrink-0" />
              {t(c.label)}
            </button>
          ))}
        </div>
      </aside>

      {/* File List */}
      <div className="shrink-0 border-b border-black/[0.06] p-2 sm:w-56 sm:overflow-y-auto sm:border-b-0 sm:border-r">
        {list.map((item) => (
          <button
            key={item.id}
            onClick={() => setSelected(item)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
              selected.id === item.id
                ? 'bg-sky-500 text-white'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <FileCode2
              className={`h-4 w-4 shrink-0 ${
                selected.id === item.id ? 'text-white' : 'text-sky-500'
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-medium">{item.name}</div>
              <div
                className={`truncate text-[10.5px] ${
                  selected.id === item.id ? 'text-sky-100' : 'text-zinc-400'
                }`}
              >
                {tx(item.status, lang)}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Quick Look Preview */}
      <div className="p-5 sm:flex-1 sm:overflow-y-auto sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
              <Sparkles className="h-3 w-3 text-amber-500" />
              {tx(selected.status, lang)}
            </span>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-zinc-900">
              {selected.name}
            </h2>
          </div>
        </div>

        <p className="text-[13.5px] leading-relaxed text-zinc-600">
          <BiText v={selected.summary} />
        </p>

        <div className="mt-4 rounded-xl border border-black/[0.06] bg-[#f8f9fb] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {t('works.highlight')}
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-zinc-800"><BiText v={selected.highlight} />
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {selected.stack.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-black/[0.08] bg-white px-2 py-0.5 text-[11px] text-zinc-600"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <a
            href={selected.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-zinc-700"
          >
            {t('works.openGithub')}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {selected.openAppId && (
            <button
              onClick={() => onOpenApp(selected.openAppId!)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-[12.5px] font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Terminal className="h-3.5 w-3.5" />
              {t('works.openPreview')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
