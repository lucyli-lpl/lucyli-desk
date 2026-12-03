import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Check,
  Copy,
  FileSearch,
  FolderKanban,
  Megaphone,
  Plus,
  Search,
} from 'lucide-react';
import type {
  DecisionCategory,
  DecisionLog,
  LaunchPlaybook,
  Project,
  ProjectStatus,
} from '../../types';
import { DECISION_CATEGORY_META, STATUS_META, STATUS_ORDER } from '../../types';
import { OnlyTag, tx, useLang } from '../../i18n';
import { decisionText, projectText, type Shown } from '../../data/seedData.en';

/** A data field in the visitor's language, tagged when only the other language exists. */
function F({ s }: { s: Shown }) {
  return (
    <>
      {s.text}
      <OnlyTag only={s.only} />
    </>
  );
}

interface ShipLogAppProps {
  projects: Project[];
  decisions: DecisionLog[];
  playbooks: LaunchPlaybook[];
  onSaveProject: (project: Project) => void;
  onAddDecision: (decision: DecisionLog) => void;
}

type Section = 'board' | 'decisions' | 'launch';

export function ShipLogApp({
  projects,
  decisions,
  playbooks,
  onSaveProject,
  onAddDecision,
}: ShipLogAppProps) {
  const { lang, t } = useLang();
  const [section, setSection] = useState<Section>('board');
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id ?? '');
  const [query, setQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Quick add decision
  const [showAddDec, setShowAddDec] = useState(false);
  const [dTitle, setDTitle] = useState('');
  const [dCat, setDCat] = useState<DecisionCategory>('scope_cut');
  const [dDecision, setDDecision] = useState('');
  const [dContext, setDContext] = useState('');

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedId) ?? projects[0] ?? null,
    [projects, selectedId]
  );

  const urgentProject = useMemo(() => {
    const active = projects.filter((p) => p.status !== 'shipped');
    return active.sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))[0];
  }, [projects]);

  const shippedCount = projects.filter((p) => p.status === 'shipped').length;

  const filteredDecisions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return decisions.filter((d) => {
      if (section === 'decisions' && selectedProject && query === '') {
        // show all when global, or filter by query
      }
      if (!q) return true;
      const proj = projects.find((p) => p.id === d.project_id);
      return (
        d.title.toLowerCase().includes(q) ||
        d.decision.toLowerCase().includes(q) ||
        d.context.toLowerCase().includes(q) ||
        (proj?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [decisions, projects, query, section, selectedProject]);

  const advanceStatus = (project: Project) => {
    const idx = STATUS_ORDER.indexOf(project.status);
    if (idx < 0 || idx >= STATUS_ORDER.length - 1) return;
    const nextStatus: ProjectStatus = STATUS_ORDER[idx + 1];
    const progressMap: Record<ProjectStatus, number> = {
      idea: 10,
      scoping: 25,
      building: 55,
      polishing: 85,
      shipped: 100,
    };
    onSaveProject({
      ...project,
      status: nextStatus,
      progress: Math.max(project.progress, progressMap[nextStatus]),
    });
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleAddDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !dTitle.trim() || !dDecision.trim()) return;
    onAddDecision({
      id: crypto.randomUUID(),
      project_id: selectedProject.id,
      title: dTitle.trim(),
      category: dCat,
      context: dContext.trim(),
      decision: dDecision.trim(),
      alternatives_rejected: '',
      decided_at: new Date().toISOString().slice(0, 10),
    });
    setDTitle('');
    setDContext('');
    setDDecision('');
    setShowAddDec(false);
  };

  const selectedPlaybook = playbooks.find((p) => p.project_id === selectedProject?.id);

  return (
    <div className="flex h-full flex-col bg-[#f8f9fb] text-zinc-800 sm:flex-row">
      {/* macOS Sidebar (a tab strip on phones) */}
      <aside className="flex shrink-0 flex-col border-b border-black/[0.06] bg-white/70 p-2 sm:w-44 sm:border-b-0 sm:border-r sm:p-3">
        <div className="mb-3 hidden px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 sm:block">
          ShipLog PM
        </div>
        <nav className="flex gap-1 overflow-x-auto text-[13px] sm:block sm:space-y-1">
          <button
            onClick={() => setSection('board')}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium transition sm:w-full ${
              section === 'board'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:bg-black/[0.04]'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            {t('ship.board')}
            <span className="ml-auto text-[11px] opacity-70">
              {shippedCount}/{projects.length}
            </span>
          </button>
          <button
            onClick={() => setSection('decisions')}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium transition sm:w-full ${
              section === 'decisions'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:bg-black/[0.04]'
            }`}
          >
            <FileSearch className="h-3.5 w-3.5" />
            {t('ship.decisions')}
            <span className="ml-auto text-[11px] opacity-70">{decisions.length}</span>
          </button>
          <button
            onClick={() => setSection('launch')}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium transition sm:w-full ${
              section === 'launch'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:bg-black/[0.04]'
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" />
            {t('ship.launch')}
          </button>
        </nav>

        <div className="mt-5 mb-2 hidden px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 sm:block">
          {t('ship.projects')}
        </div>
        <div className="hidden flex-1 space-y-0.5 overflow-y-auto sm:block">
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] transition ${
                selectedProject?.id === p.id
                  ? 'bg-black/[0.06] font-medium text-zinc-900'
                  : 'text-zinc-600 hover:bg-black/[0.03]'
              }`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_META[p.status].dot}`} />
              <span className="truncate">{p.title}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Panel */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5">
        {section === 'board' && (
          <div className="space-y-4">
            {urgentProject && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/70 bg-amber-50/80 px-4 py-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                    <BellRing className="h-3.5 w-3.5" />
                    {t('ship.nudge', { date: urgentProject.due_date || t('ship.tbd') })}
                  </div>
                  <div className="text-[13px] font-semibold text-zinc-900">
                    {t('ship.priority', { title: urgentProject.title, p: urgentProject.progress })}
                  </div>
                  <p className="text-[12px] text-zinc-600">
                    {t('ship.next')}
                    <F s={projectText(urgentProject, 'next_action', lang)} />
                  </p>
                </div>
                <button
                  onClick={() => advanceStatus(urgentProject)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-zinc-700"
                >
                  {t('ship.advanceStage')} <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {projects.map((p) => {
                const decCount = decisions.filter((d) => d.project_id === p.id).length;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer rounded-xl border bg-white p-4 transition ${
                      selectedProject?.id === p.id
                        ? 'border-zinc-900/30 shadow-sm'
                        : 'border-black/[0.06] hover:border-black/15'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${STATUS_META[p.status].dot}`} />
                        <h3 className="text-[14px] font-semibold text-zinc-900">{p.title}</h3>
                      </div>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                        {tx(STATUS_META[p.status].label, lang)} · {p.progress}%
                      </span>
                    </div>

                    <p className="mb-3 text-[12px] leading-relaxed text-zinc-500">
                      <F s={projectText(p, 'tagline', lang)} />
                    </p>

                    <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full ${
                          p.status === 'shipped' ? 'bg-emerald-500' : 'bg-zinc-800'
                        }`}
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>

                    <div className="mb-2.5 space-y-1 rounded-lg bg-zinc-50 px-2.5 py-2 text-[11px]">
                      <div className="text-zinc-700">
                        <span className="font-medium text-emerald-700">{t('ship.in')}</span>
                        {p.scope_in ? <F s={projectText(p, 'scope_in', lang)} /> : '—'}
                      </div>
                      <div className="text-zinc-500">
                        <span className="font-medium text-rose-600">{t('ship.out')}</span>
                        {p.scope_out ? <F s={projectText(p, 'scope_out', lang)} /> : '—'}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>
                        {t('ship.ddl', { date: p.due_date || t('ship.tbd'), n: decCount })}
                      </span>
                      {p.status !== 'shipped' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            advanceStatus(p);
                          }}
                          className="rounded-md border border-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-900 hover:text-white"
                        >
                          {t('ship.advance')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {section === 'decisions' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('ship.search')}
                  className="w-full rounded-lg border border-black/10 bg-white py-2 pl-8 pr-3 text-[12px] text-zinc-800 focus:border-zinc-900 focus:outline-none"
                />
              </div>
              <button
                onClick={() => setShowAddDec(!showAddDec)}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-2 text-[12px] font-medium text-white hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('ship.addDecision')}
              </button>
            </div>

            {showAddDec && selectedProject && (
              <form
                onSubmit={handleAddDecision}
                className="space-y-2.5 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div className="text-[12px] font-semibold text-zinc-700">
                  {t('ship.addFor', { title: selectedProject.title })}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    required
                    value={dTitle}
                    onChange={(e) => setDTitle(e.target.value)}
                    placeholder={t('ship.f.title')}
                    className="col-span-2 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px]"
                  />
                  <select
                    value={dCat}
                    onChange={(e) => setDCat(e.target.value as DecisionCategory)}
                    className="rounded-lg border border-zinc-200 px-2 py-1.5 text-[12px]"
                  >
                    {Object.entries(DECISION_CATEGORY_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {tx(v.label, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  value={dContext}
                  onChange={(e) => setDContext(e.target.value)}
                  placeholder={t('ship.f.context')}
                  className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px]"
                />
                <textarea
                  required
                  rows={2}
                  value={dDecision}
                  onChange={(e) => setDDecision(e.target.value)}
                  placeholder={t('ship.f.decision')}
                  className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDec(false)}
                    className="rounded-lg px-3 py-1 text-[12px] text-zinc-500 hover:bg-zinc-100"
                  >
                    {t('ship.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-zinc-900 px-3 py-1 text-[12px] font-medium text-white"
                  >
                    {t('ship.save')}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {filteredDecisions.map((d) => {
                const proj = projects.find((p) => p.id === d.project_id);
                return (
                  <div
                    key={d.id}
                    className="rounded-xl border border-black/[0.06] bg-white p-4"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                          {proj?.title ?? t('ship.unlinked')}
                        </span>
                        <span className="rounded bg-zinc-900/5 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                          {tx(DECISION_CATEGORY_META[d.category].label, lang)}
                        </span>
                        <span className="text-[13px] font-semibold text-zinc-900">
                          <F s={decisionText(d, 'title', lang)} />
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-zinc-400">{d.decided_at}</span>
                    </div>
                    <p className="text-[12px] leading-relaxed text-zinc-700">
                      <span className="font-medium text-emerald-700">{t('ship.decided')}</span>
                      <F s={decisionText(d, 'decision', lang)} />
                    </p>
                    {d.alternatives_rejected && (
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {t('ship.rejected')}
                        <F s={decisionText(d, 'alternatives_rejected', lang)} />
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {section === 'launch' && selectedProject && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold text-zinc-900">
                  {t('ship.launchTitle', { title: selectedProject.title })}
                </h3>
                <p className="text-[12px] text-zinc-500">
                  {t('ship.launchHint')}
                </p>
              </div>
            </div>

            {selectedPlaybook ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-black/[0.06] bg-white p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-zinc-800">
                      {t('ship.xDraft')}
                    </span>
                    <button
                      onClick={() => copyText('x', selectedPlaybook.x_draft)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-50"
                    >
                      {copiedKey === 'x' ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === 'x' ? t('ship.copied') : t('ship.copy')}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 font-mono text-[11.5px] leading-relaxed text-zinc-700">
                    {selectedPlaybook.x_draft}
                  </pre>
                </div>

                <div className="rounded-xl border border-black/[0.06] bg-white p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-zinc-800">
                      {t('ship.xhsDraft')}
                      {/* a Xiaohongshu post is written in Chinese by nature */}
                      <OnlyTag only={lang === 'en' ? 'zh' : undefined} />
                    </span>
                    <button
                      onClick={() => copyText('xhs', selectedPlaybook.xhs_draft)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-50"
                    >
                      {copiedKey === 'xhs' ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === 'xhs' ? t('ship.copied') : t('ship.copy')}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 text-[12px] leading-relaxed text-zinc-700">
                    {selectedPlaybook.xhs_draft}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-8 text-center text-[12px] text-zinc-400">
                {t('ship.noDraft', { title: selectedProject.title })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
