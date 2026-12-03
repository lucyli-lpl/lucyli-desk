import type { Bi } from './i18n';

export type ProjectStatus = 'idea' | 'scoping' | 'building' | 'polishing' | 'shipped';

export type DecisionCategory =
  | 'scope_cut'
  | 'pivot'
  | 'tech_choice'
  | 'taste_upgrade'
  | 'milestone';

export interface Project {
  id: string;
  title: string;
  tagline: string;
  status: ProjectStatus;
  progress: number;
  target_days: number;
  due_date: string;
  next_action: string;
  scope_in: string;
  scope_out: string;
  github_url: string;
  demo_url: string;
  tags: string[];
  updated_at: string;
}

export interface DecisionLog {
  id: string;
  project_id: string;
  title: string;
  category: DecisionCategory;
  context: string;
  decision: string;
  alternatives_rejected: string;
  decided_at: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface LaunchPlaybook {
  id: string;
  project_id: string;
  github_checklist: ChecklistItem[];
  x_draft: string;
  xhs_draft: string;
  growth_notes: string;
  published_github: boolean;
  published_x: boolean;
  published_xhs: boolean;
}

export const STATUS_META: Record<
  ProjectStatus,
  { label: Bi; short: string; color: string; dot: string }
> = {
  idea: {
    label: { en: 'Idea pool', zh: '灵感池' },
    short: 'Idea',
    color: 'border-zinc-700/80 bg-zinc-900/70 text-zinc-300',
    dot: 'bg-zinc-400',
  },
  scoping: {
    label: { en: 'Scoping', zh: '范围锁定' },
    short: 'Scoping',
    color: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
  },
  building: {
    label: { en: 'Building', zh: '开发中' },
    short: 'Building',
    color: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    dot: 'bg-sky-400',
  },
  polishing: {
    label: { en: 'Polishing', zh: '打磨上线' },
    short: 'Polishing',
    color: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
    dot: 'bg-violet-400',
  },
  shipped: {
    label: { en: 'Shipped', zh: '已发布' },
    short: 'Shipped',
    color: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
  },
};

export const STATUS_ORDER: ProjectStatus[] = [
  'idea',
  'scoping',
  'building',
  'polishing',
  'shipped',
];

export const DECISION_CATEGORY_META: Record<
  DecisionCategory,
  { label: Bi; badge: string }
> = {
  scope_cut: {
    label: { en: 'Scope cut', zh: '范围砍减' },
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  pivot: {
    label: { en: 'Pivot', zh: '方案调整' },
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  tech_choice: {
    label: { en: 'Tech choice', zh: '技术选型' },
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  taste_upgrade: {
    label: { en: 'Taste upgrade', zh: 'Taste 升级' },
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  milestone: {
    label: { en: 'Milestone', zh: '关键里程碑' },
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
};
