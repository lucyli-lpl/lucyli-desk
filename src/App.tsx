import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpRight,
  FolderOpen,
  NotebookPen,
  Rocket,
  TerminalSquare,
} from 'lucide-react';
import { BootSplash } from './components/BootSplash';
import { DeskPetAgent } from './components/DeskPetAgent';
import { DesktopWindow, type WindowGeometry } from './components/DesktopWindow';
import { Dock } from './components/Dock';
import { MenuBar } from './components/MenuBar';
import { MultiplayerCursors } from './components/MultiplayerCursors';
import { AboutNotesApp } from './components/apps/AboutNotesApp';
import { LostArchiveApp } from './components/apps/LostArchiveApp';
import { ShipLogApp } from './components/apps/ShipLogApp';
import { WorksFinderApp } from './components/apps/WorksFinderApp';
import { addDecision, loadWorkspace, saveProject } from './lib/storage';
import { useViewport } from './lib/useViewport';
import { useLang } from './i18n';
import type { StringKey } from './i18n/strings';
import type { DecisionLog, LaunchPlaybook, Project } from './types';

type AppId = 'works' | 'shiplog' | 'about' | 'terminal';

interface WindowState {
  id: AppId;
  title: string;
  subtitle: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  geometry: WindowGeometry;
  darkChrome?: boolean;
}

interface IconPos {
  x: number;
  y: number;
}

const INITIAL_WINDOWS: Record<AppId, WindowState> = {
  works: {
    id: 'works',
    title: 'Works',
    subtitle: 'Portfolio Finder',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 10,
    geometry: { x: 160, y: 78, width: 760, height: 480 },
  },
  shiplog: {
    id: 'shiplog',
    title: 'ShipLog',
    subtitle: '作品集项目进度 & 决策溯源',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 11,
    geometry: { x: 180, y: 64, width: 880, height: 560 },
  },
  about: {
    id: 'about',
    title: 'About Lucy.md',
    subtitle: 'Notes',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 12,
    geometry: { x: 240, y: 92, width: 600, height: 470 },
  },
  terminal: {
    id: 'terminal',
    title: 'Lost Archive Bureau',
    subtitle: 'lost-archive-bureau.vercel.app',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 13,
    geometry: { x: 140, y: 56, width: 960, height: 600 },
    darkChrome: true,
  },
};

function getInitialIconPositions(): Record<AppId, IconPos> {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  return {
    works: { x: 36, y: 68 },
    shiplog: { x: 36, y: 182 },
    about: { x: 36, y: 296 },
    terminal: { x: Math.max(140, w - 120), y: 68 },
  };
}

/** Window subtitles that change with the language (the others are names). */
const WINDOW_SUB: Partial<Record<AppId, StringKey>> = {
  works: 'win.works.sub',
  shiplog: 'win.shiplog.sub',
  about: 'win.about.sub',
};

const DESKTOP_APPS = [
  {
    id: 'works' as AppId,
    label: 'app.works' as StringKey,
    icon: FolderOpen,
    gradient: 'from-sky-400 to-blue-500',
  },
  {
    id: 'shiplog' as AppId,
    label: 'app.shiplog' as StringKey,
    icon: Rocket,
    gradient: 'from-emerald-400 to-teal-600',
  },
  {
    id: 'about' as AppId,
    label: 'app.about' as StringKey,
    icon: NotebookPen,
    gradient: 'from-amber-400 to-orange-500',
  },
  {
    id: 'terminal' as AppId,
    label: 'app.terminal' as StringKey,
    icon: TerminalSquare,
    gradient: 'from-zinc-700 to-zinc-900',
  },
];

export default function App() {
  const [showBoot, setShowBoot] = useState(true);
  const { w: vw, isMobile } = useViewport();
  const { t } = useLang();
  const [onlineCount, setOnlineCount] = useState(1);
  const [windows, setWindows] = useState<Record<AppId, WindowState>>(INITIAL_WINDOWS);
  const [topZ, setTopZ] = useState(20);
  const [activeId, setActiveId] = useState<AppId>('works');

  // Draggable desktop icons
  const [iconPositions, setIconPositions] = useState<Record<AppId, IconPos>>(
    getInitialIconPositions
  );
  const [selectedIcon, setSelectedIcon] = useState<AppId | null>(null);
  const iconDragRef = useRef<{
    id: AppId;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // Tear-off ShipLog widget state (docked in bottom Dock by default, draggable onto desktop)
  const [widgetDocked, setWidgetDocked] = useState(true);
  const [isDraggingWidget, setIsDraggingWidget] = useState(false);
  const [widgetPos, setWidgetPos] = useState<IconPos>(() => ({
    x: typeof window !== 'undefined' ? Math.max(40, window.innerWidth - 280) : 960,
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 260) : 480,
  }));
  const widgetDragRef = useRef<{
    mode: 'tearoff' | 'move';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const suppressWidgetClickRef = useRef(false);

  // Supabase / local workspace data for ShipLog + Desktop Widget
  const [projects, setProjects] = useState<Project[]>([]);
  const [decisions, setDecisions] = useState<DecisionLog[]>([]);
  const [playbooks, setPlaybooks] = useState<LaunchPlaybook[]>([]);
  const [dataSource, setDataSource] = useState<'supabase' | 'local'>('local');

  useEffect(() => {
    loadWorkspace().then((state) => {
      setProjects(state.projects);
      setDecisions(state.decisions);
      setPlaybooks(state.playbooks);
      setDataSource(state.source);
    });
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (iconDragRef.current) {
        const dx = e.clientX - iconDragRef.current.startX;
        const dy = e.clientY - iconDragRef.current.startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          iconDragRef.current.moved = true;
        }
        const id = iconDragRef.current.id;
        setIconPositions((prev) => ({
          ...prev,
          [id]: {
            x: Math.max(12, Math.min(window.innerWidth - 96, iconDragRef.current!.origX + dx)),
            y: Math.max(44, Math.min(window.innerHeight - 170, iconDragRef.current!.origY + dy)),
          },
        }));
      }

      if (widgetDragRef.current) {
        const dx = e.clientX - widgetDragRef.current.startX;
        const dy = e.clientY - widgetDragRef.current.startY;
        const dist = Math.hypot(dx, dy);

        if (widgetDragRef.current.mode === 'tearoff') {
          if (dist > 12) {
            widgetDragRef.current.moved = true;
            widgetDragRef.current.mode = 'move';
            // Spawn cleanly above the Dock so it never overlaps behind Dock icons
            const nextX = Math.max(16, Math.min(window.innerWidth - 260, e.clientX - 120));
            const nextY = Math.max(44, Math.min(window.innerHeight - 220, e.clientY - 120));
            widgetDragRef.current.startX = e.clientX;
            widgetDragRef.current.startY = e.clientY;
            widgetDragRef.current.origX = nextX;
            widgetDragRef.current.origY = nextY;
            setWidgetPos({ x: nextX, y: nextY });
            setWidgetDocked(false);
            setIsDraggingWidget(true);
          }
        } else {
          if (dist > 4) widgetDragRef.current.moved = true;
          const nextX = Math.max(
            16,
            Math.min(window.innerWidth - 260, widgetDragRef.current.origX + dx)
          );
          const nextY = Math.max(
            44,
            Math.min(window.innerHeight - 160, widgetDragRef.current.origY + dy)
          );
          setWidgetPos({ x: nextX, y: nextY });
        }
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      iconDragRef.current = null;
      if (widgetDragRef.current) {
        const wasMoved = widgetDragRef.current.moved;
        const wasMovingFloating = widgetDragRef.current.mode === 'move';
        // Drop near bottom Dock area -> auto snap back into Dock!
        if (wasMovingFloating && wasMoved && e.clientY > window.innerHeight - 88) {
          setWidgetDocked(true);
        }
        if (wasMoved) {
          suppressWidgetClickRef.current = true;
          setTimeout(() => {
            suppressWidgetClickRef.current = false;
          }, 160);
        }
      }
      widgetDragRef.current = null;
      setIsDraggingWidget(false);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const focusWindow = (id: AppId) => {
    const nextZ = topZ + 1;
    setTopZ(nextZ);
    setActiveId(id);
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], isOpen: true, isMinimized: false, zIndex: nextZ },
    }));
  };

  const handleOpenApp = (rawId: string) => {
    const id = rawId as AppId;
    if (!windows[id]) return;
    focusWindow(id);
  };

  const closeWindow = (id: AppId) => {
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], isOpen: false, isMinimized: false, isMaximized: false },
    }));
  };

  const minimizeWindow = (id: AppId) => {
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], isMinimized: true },
    }));
  };

  const toggleMaximize = (id: AppId) => {
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], isMaximized: !prev[id].isMaximized },
    }));
  };

  const shippedCount = useMemo(
    () => projects.filter((p) => p.status === 'shipped').length,
    [projects]
  );
  const currentFocus = useMemo(
    () =>
      projects
        .filter((p) => p.status !== 'shipped')
        .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))[0],
    [projects]
  );

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setSelectedIcon(null);
      }}
      className="macos-wallpaper desktop-grid relative h-screen w-screen overflow-hidden"
    >
      {showBoot && <BootSplash onComplete={() => setShowBoot(false)} />}

      <MultiplayerCursors onOnlineCountChange={setOnlineCount} />

      <MenuBar
        dataSource={dataSource}
        onlineCount={onlineCount}
        onReplayBoot={() => setShowBoot(true)}
      />

      {/* Center Minimal Editorial Hero Intro on Desktop */}
      <main className="pointer-events-none fixed inset-0 z-0 flex flex-col items-center justify-center px-6 pb-[40vh] pt-28 text-center sm:pb-10 sm:pt-0">
        <h1 lang="en" className="max-w-3xl text-[36px] font-bold tracking-[-0.035em] leading-[1.18] text-black sm:text-[52px]">
          {/* The one-line intro stays in English in both languages, like the wallpaper. */}
          I am Lucy,
          <br />
          an AI <span className="inline-block border-b-[3px] border-black/20 pb-0.5">builder</span>{' '}
          {/* phones: "who ships." gets its own line instead of leaving "ships." alone */}
          <br className="sm:hidden" />
          who ships.
        </h1>
      </main>

      {/* Draggable Desktop Icons */}
      {DESKTOP_APPS.map((app) => {
        const Icon = app.icon;
        // On phones the icons sit in one row under the menu bar and open with a single tap.
        const idx = DESKTOP_APPS.indexOf(app);
        const pos = isMobile
          ? { x: 12 + (idx * (vw - 24 - 80)) / (DESKTOP_APPS.length - 1), y: 44 }
          : iconPositions[app.id];
        const isSelected = selectedIcon === app.id;
        return (
          <button
            key={app.id}
            style={{ left: pos.x, top: pos.y }}
            onClick={() => {
              if (isMobile) focusWindow(app.id);
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (isMobile) return;
              setSelectedIcon(app.id);
              iconDragRef.current = {
                id: app.id,
                startX: e.clientX,
                startY: e.clientY,
                origX: pos.x,
                origY: pos.y,
                moved: false,
              };
            }}
            onDoubleClick={() => focusWindow(app.id)}
            className={`fixed z-10 flex w-20 flex-col items-center gap-1.5 rounded-xl p-2 transition-colors ${
              isSelected ? 'bg-sky-500/15 ring-1 ring-sky-500/30' : 'hover:bg-white/45'
            }`}
          >
            <div
              className={`flex h-13 w-13 items-center justify-center rounded-[14px] bg-gradient-to-b ${app.gradient} text-white shadow-[0_8px_18px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.4)]`}
            >
              <Icon className="h-6 w-6 stroke-[1.8]" />
            </div>
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-medium leading-tight ${
                isSelected
                  ? 'bg-sky-600 text-white'
                  : 'text-zinc-800 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
              }`}
            >
              {t(app.label)}
            </span>
          </button>
        );
      })}

      {/* Undocked Floating ShipLog Widget (torn off from bottom Dock) */}
      {!widgetDocked && (
        <aside
          style={{ left: widgetPos.x, top: widgetPos.y }}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            e.preventDefault();
            e.stopPropagation();
            widgetDragRef.current = {
              mode: 'move',
              startX: e.clientX,
              startY: e.clientY,
              origX: widgetPos.x,
              origY: widgetPos.y,
              moved: false,
            };
            setIsDraggingWidget(true);
          }}
          className={`liquid-glass fixed w-60 select-none touch-none rounded-[20px] p-4 transition-transform ${
            isDraggingWidget ? 'z-[65] scale-[1.02]' : 'z-20'
          }`}
        >
          <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
            <span>ShipLog</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setWidgetDocked(true)}
                title={t('widget.dockBack')}
                className="rounded-md p-1 text-zinc-400 hover:bg-black/[0.06] hover:text-zinc-800"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => focusWindow('shiplog')}
                title={t('widget.openBoard')}
                className="rounded-md p-1 text-zinc-400 hover:bg-black/[0.06] hover:text-zinc-800"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div
            onClick={() => {
              if (!suppressWidgetClickRef.current) focusWindow('shiplog');
            }}
            className="mt-1.5 flex items-baseline justify-between"
          >
            <div className="text-xl font-semibold tracking-tight text-zinc-900">
              {shippedCount}
              <span className="ml-1 text-xs font-normal text-zinc-400">
                / {projects.length || 6} {t('widget.shipped')}
              </span>
            </div>
            <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
              {t('widget.logs', { n: decisions.length })}
            </span>
          </div>
          {currentFocus && (
            <div
              onClick={() => {
                if (!suppressWidgetClickRef.current) focusWindow('shiplog');
              }}
              className="mt-2.5 rounded-xl bg-black/[0.035] p-2.5"
            >
              <div className="text-[10px] font-medium text-zinc-400">{t('widget.nowBuilding')}</div>
              <div className="mt-0.5 truncate text-[12px] font-semibold text-zinc-800">
                {currentFocus.title}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07]">
                <div
                  className="h-full rounded-full bg-zinc-900"
                  style={{ width: `${currentFocus.progress}%` }}
                />
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Open Application Windows */}
      {Object.values(windows).map((win) => {
        if (!win.isOpen || win.isMinimized) return null;
        return (
          <DesktopWindow
            key={win.id}
            id={win.id}
            title={win.id === 'works' || win.id === 'shiplog' ? t(`app.${win.id}`) : win.title}
            subtitle={WINDOW_SUB[win.id] ? t(WINDOW_SUB[win.id]!) : win.subtitle}
            isActive={activeId === win.id}
            isMaximized={win.isMaximized || isMobile}
            zIndex={win.zIndex}
            initialGeometry={win.geometry}
            darkChrome={win.darkChrome}
            onFocus={() => focusWindow(win.id)}
            onClose={() => closeWindow(win.id)}
            onMinimize={() => minimizeWindow(win.id)}
            onToggleMaximize={() => toggleMaximize(win.id)}
          >
            {win.id === 'works' && <WorksFinderApp onOpenApp={handleOpenApp} />}
            {win.id === 'shiplog' && (
              <ShipLogApp
                projects={projects}
                decisions={decisions}
                playbooks={playbooks}
                onSaveProject={async (updated) => {
                  const next = await saveProject(updated, projects);
                  setProjects(next);
                }}
                onAddDecision={async (dec) => {
                  const next = await addDecision(dec, decisions);
                  setDecisions(next);
                }}
              />
            )}
            {win.id === 'about' && <AboutNotesApp />}
            {win.id === 'terminal' && <LostArchiveApp />}
          </DesktopWindow>
        );
      })}

      {/* Interactive Cartoon Desk Pet + Lucy Persona Agent Bot */}
      <DeskPetAgent
        bootFinished={!showBoot}
        onOpenApp={handleOpenApp}
        tucked={isMobile && Object.values(windows).some((w) => w.isOpen && !w.isMinimized)}
      />

      {/* Bottom macOS Dock with Magnification + Tear-off ShipLog Widget */}
      <Dock
        items={DESKTOP_APPS.map((app) => ({
          ...app,
          label: t(app.label),
          isOpen: windows[app.id].isOpen,
          isMinimized: windows[app.id].isMinimized,
        }))}
        onClickItem={handleOpenApp}
        widgetDocked={widgetDocked && !isMobile}
        compact={isMobile}
        isDraggingWidget={isDraggingWidget}
        widgetSummary={{
          shippedCount,
          totalCount: projects.length || 6,
          focusTitle: currentFocus?.title ?? t('widget.allShipped'),
          focusProgress: currentFocus?.progress ?? 100,
        }}
        onStartWidgetTearOff={(e) => {
          e.preventDefault();
          e.stopPropagation();
          widgetDragRef.current = {
            mode: 'tearoff',
            startX: e.clientX,
            startY: e.clientY,
            origX: widgetPos.x,
            origY: widgetPos.y,
            moved: false,
          };
        }}
        onClickDockedWidget={() => {
          if (!suppressWidgetClickRef.current) focusWindow('shiplog');
        }}
      />
    </div>
  );
}
