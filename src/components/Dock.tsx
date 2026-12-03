import { useRef, useState } from 'react';
import { GripVertical, type LucideIcon } from 'lucide-react';
import { useLang } from '../i18n';

export interface DockItem {
  id: string;
  label: string;
  icon: LucideIcon;
  gradient: string;
  isOpen: boolean;
  isMinimized: boolean;
}

export interface DockWidgetSummary {
  shippedCount: number;
  totalCount: number;
  focusTitle: string;
  focusProgress: number;
}

interface DockProps {
  items: DockItem[];
  onClickItem: (id: string) => void;
  widgetDocked: boolean;
  isDraggingWidget: boolean;
  widgetSummary: DockWidgetSummary;
  onStartWidgetTearOff: (e: React.PointerEvent) => void;
  onClickDockedWidget: () => void;
  /** phones: smaller icons, no magnification */
  compact?: boolean;
}

export function Dock({
  items,
  onClickItem,
  widgetDocked,
  isDraggingWidget,
  widgetSummary,
  onStartWidgetTearOff,
  onClickDockedWidget,
  compact = false,
}: DockProps) {
  const { t } = useLang();
  const [mouseX, setMouseX] = useState<number | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // True macOS Dock physics: adjust real width/height so icons push neighbors apart cleanly without overlap
  const getSize = (idx: number) => {
    const base = compact ? 44 : 46;
    if (compact || mouseX === null || isDraggingWidget) return base;
    const el = itemRefs.current[idx];
    if (!el) return base;
    const rect = el.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const dist = Math.abs(mouseX - center);
    const maxDist = 115;
    if (dist >= maxDist) return base;
    const ratio = 1 - dist / maxDist;
    return Math.round(base + 14 * Math.sin((ratio * Math.PI) / 2));
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-50 flex justify-center px-4">
      <div
        data-dock-bar=""
        onMouseMove={(e) => setMouseX(e.clientX)}
        onMouseLeave={() => setMouseX(null)}
        className={`liquid-glass pointer-events-auto flex items-end rounded-[22px] py-2 ${compact ? 'gap-2.5 px-3' : 'gap-3 px-4'}`}
      >
        {items.map((item, idx) => {
          const Icon = item.icon;
          const size = getSize(idx);
          const iconSize = Math.round(size * 0.48);
          return (
            <button
              key={item.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              onClick={() => onClickItem(item.id)}
              className="group relative flex flex-col items-center"
            >
              {/* Tooltip (hidden while dragging widget) */}
              {!isDraggingWidget && (
                <span className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-lg bg-zinc-900/90 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  {item.label}
                </span>
              )}

              <div
                style={{ width: size, height: size }}
                className={`flex items-center justify-center rounded-[13px] bg-gradient-to-b ${item.gradient} text-white shadow-[0_6px_14px_rgba(15,23,42,0.15),inset_0_1px_0_rgba(255,255,255,0.35)] transition-[width,height] duration-150 ease-out`}
              >
                <Icon style={{ width: iconSize, height: iconSize }} className="stroke-[1.8]" />
              </div>

              {/* Active dot */}
              <span
                className={`mt-1 h-1 w-1 rounded-full transition-opacity ${
                  item.isOpen ? 'bg-zinc-800 opacity-100' : 'opacity-0'
                }`}
              />
            </button>
          );
        })}

        {/* Tear-off embedded ShipLog Widget inside Dock */}
        {widgetDocked && (
          <>
            <div className="mx-0.5 mb-2.5 h-8 w-px bg-black/10" />
            <div
              onPointerDown={onStartWidgetTearOff}
              onClick={onClickDockedWidget}
              draggable={false}
              className="liquid-glass-pill group relative mb-1 flex h-[46px] select-none touch-none items-center gap-2.5 rounded-[14px] px-3 text-left transition hover:brightness-[1.03]"
            >
              {!isDraggingWidget && (
                <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-zinc-900/90 px-2.5 py-1 text-[10.5px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  {t('dock.dragOut')} ↗
                </span>
              )}

              <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:text-zinc-700" />
              <div className="min-w-[112px] max-w-[148px]">
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold text-zinc-800">
                  <span className="truncate">{widgetSummary.focusTitle}</span>
                  <span className="shrink-0 text-emerald-700">
                    {widgetSummary.shippedCount}/{widgetSummary.totalCount}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.08]">
                  <div
                    className="h-full rounded-full bg-zinc-900 transition-all"
                    style={{ width: `${widgetSummary.focusProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
