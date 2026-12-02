import { useState } from 'react';
import { ExternalLink, FileCode2, Folder, Sparkles, Terminal } from 'lucide-react';

interface WorkItem {
  id: string;
  name: string;
  category: 'skill' | 'methodology' | 'experiment';
  status: string;
  summary: string;
  highlight: string;
  stack: string[];
  githubUrl: string;
  openAppId?: string;
}

const WORKS: WorkItem[] = [
  {
    id: 'ai-product-scout',
    name: 'ai-product-scout',
    category: 'skill',
    status: '已开源 v2.1',
    summary: '面向 AI 产品经理的零封号风险作品集选题雷达 Skill，内置三道真需求否决闸门与视觉品味盲评校准闭环。',
    highlight: '将“选案例”与“PM 加强菜单”拆离，并沉淀个人 taste-profile.md 拒绝 AI 自嗨审美。',
    stack: ['Agent Skill', 'FxTwitter API', 'Visual Calibration'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-product-scout',
  },
  {
    id: 'ai-pm-fieldbook',
    name: 'ai-pm-fieldbook',
    category: 'methodology',
    status: '方法论代表作',
    summary: '企业级 AI 产品能力边界方法论：将产品承诺拆分为三个清晰能力区间，明确人机分工与容错边界。',
    highlight: '回答企业级 AI 产品最难的问题——什么交给模型，什么必须留给人。',
    stack: ['AI PM Methodology', 'Capability Boundary'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-pm-fieldbook',
  },
  {
    id: 'ai-design-patterns',
    name: 'ai-design-patterns',
    category: 'methodology',
    status: '升级交互版中',
    summary: 'AI 设计模式追踪库：按交互模式而非公司维度组织的活目录，正在收口为 6 张可交互体验卡片。',
    highlight: '聚焦界面与任务的贴合度，而非盲目堆砌聊天框。',
    stack: ['HTML', 'AI Interaction Patterns'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-design-patterns',
  },
  {
    id: 'lost-archive-bureau',
    name: 'lost-archive-bureau',
    category: 'experiment',
    status: '已上线 Vercel',
    summary: '失落文明交互档案馆（Next.js 16 + Supabase 实时留言板）——6 大加密扇区与随机调查员身份协议。',
    highlight: '“时间并非奔流的河，而是层层堆叠的废墟。”',
    stack: ['Next.js 16', 'Supabase Realtime', 'Interactive Archive'],
    githubUrl: 'https://github.com/lucyli-lpl/lost-archive-bureau',
    openAppId: 'terminal',
  },
  {
    id: 'ai-business-anatomy',
    name: 'ai-business-anatomy',
    category: 'skill',
    status: '已开源',
    summary: '面向深度公司研究的 3 个 AI Skills 套件：产品拆解、招股书考古与自主综合分析。',
    highlight: '把商业分析流程结构化为可复用的 Agent 工作流。',
    stack: ['Agent Skills', 'Business Analysis'],
    githubUrl: 'https://github.com/lucyli-lpl/ai-business-anatomy',
  },
];

const CATEGORIES = [
  { id: 'all', label: '全部作品' },
  { id: 'skill', label: 'Agent Skills' },
  { id: 'methodology', label: '方法论与模式' },
  { id: 'experiment', label: '创意实验' },
] as const;

interface WorksFinderAppProps {
  onOpenApp: (id: string) => void;
}

export function WorksFinderApp({ onOpenApp }: WorksFinderAppProps) {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]['id']>('all');
  const [selected, setSelected] = useState<WorkItem>(WORKS[0]);

  const list = cat === 'all' ? WORKS : WORKS.filter((w) => w.category === cat);

  return (
    <div className="flex h-full bg-white text-zinc-800">
      {/* Finder Sidebar */}
      <aside className="w-40 shrink-0 border-r border-black/[0.06] bg-[#f5f6f8] p-3">
        <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Favorites
        </div>
        <div className="space-y-0.5 text-[12.5px]">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCat(c.id);
                const first = c.id === 'all' ? WORKS[0] : WORKS.find((w) => w.category === c.id);
                if (first) setSelected(first);
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-medium transition ${
                cat === c.id
                  ? 'bg-sky-500/15 text-sky-700'
                  : 'text-zinc-600 hover:bg-black/[0.04]'
              }`}
            >
              <Folder className="h-3.5 w-3.5 shrink-0" />
              {c.label}
            </button>
          ))}
        </div>
      </aside>

      {/* File List */}
      <div className="w-56 shrink-0 overflow-y-auto border-r border-black/[0.06] p-2">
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
                {item.status}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Quick Look Preview */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
              <Sparkles className="h-3 w-3 text-amber-500" />
              {selected.status}
            </span>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-zinc-900">
              {selected.name}
            </h2>
          </div>
        </div>

        <p className="text-[13.5px] leading-relaxed text-zinc-600">{selected.summary}</p>

        <div className="mt-4 rounded-xl border border-black/[0.06] bg-[#f8f9fb] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            产品思考亮点
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-zinc-800">{selected.highlight}</p>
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
            打开 GitHub 仓库
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {selected.openAppId && (
            <button
              onClick={() => onOpenApp(selected.openAppId!)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-[12.5px] font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Terminal className="h-3.5 w-3.5" />
              打开桌面预览
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
