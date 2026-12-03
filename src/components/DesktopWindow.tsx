import { useEffect, useRef, useState } from 'react';

export interface WindowGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DesktopWindowProps {
  id: string;
  title: string;
  subtitle?: string;
  isActive: boolean;
  isMaximized: boolean;
  zIndex: number;
  initialGeometry: WindowGeometry;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  headerRight?: React.ReactNode;
  darkChrome?: boolean;
  children: React.ReactNode;
}

export function DesktopWindow({
  title,
  subtitle,
  isActive,
  isMaximized,
  zIndex,
  initialGeometry,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  headerRight,
  darkChrome = false,
  children,
}: DesktopWindowProps) {
  const [pos, setPos] = useState({ x: initialGeometry.x, y: initialGeometry.y });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPos({
        x: Math.max(-240, Math.min(window.innerWidth - 140, dragRef.current.origX + dx)),
        y: Math.max(32, Math.min(window.innerHeight - 90, dragRef.current.origY + dy)),
      });
    };
    const handleMouseUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const startDrag = (e: React.MouseEvent) => {
    if (isMaximized) return;
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const style: React.CSSProperties = isMaximized
    ? {
        top: 40,
        left: 8,
        right: 8,
        bottom: 88,
        zIndex,
      }
    : {
        top: pos.y,
        left: pos.x,
        width: initialGeometry.width,
        height: initialGeometry.height,
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: 'calc(100vh - 120px)',
        zIndex,
      };

  return (
    <div
      onMouseDown={onFocus}
      style={style}
      className={`fixed flex flex-col overflow-hidden rounded-[20px] transition-shadow duration-150 ${
        darkChrome
          ? 'border border-zinc-700/80 bg-[#141518]/95 text-zinc-100 backdrop-blur-2xl'
          : 'liquid-glass text-[#1d1d1f]'
      } ${
        isActive
          ? 'shadow-[0_28px_72px_-14px_rgba(84,65,42,0.24),0_0_0_1px_rgba(255,255,255,0.6)]'
          : 'opacity-95'
      }`}
    >
      {/* macOS Titlebar */}
      <div
        onMouseDown={startDrag}
        onDoubleClick={onToggleMaximize}
        className={`flex h-11 shrink-0 cursor-grab items-center justify-between border-b px-4 active:cursor-grabbing ${
          darkChrome
            ? 'border-zinc-800 bg-zinc-900/90'
            : 'border-black/[0.06] bg-white/75'
        }`}
      >
        <div className="flex items-center gap-0.5">
          <button
            onClick={onClose}
            aria-label="Close"
            className="group flex h-6 w-6 items-center justify-center rounded-full"
          >
            <span className="flex h-3 w-3 items-center justify-center rounded-full bg-[#ff5f57] ring-1 ring-black/10 transition group-hover:brightness-95">
              <span className="hidden text-[9px] font-bold leading-none text-black/60 group-hover:block">
                ×
              </span>
            </span>
          </button>
          <button
            onClick={onMinimize}
            aria-label="Minimize"
            className="group flex h-6 w-6 items-center justify-center rounded-full"
          >
            <span className="flex h-3 w-3 items-center justify-center rounded-full bg-[#febc2e] ring-1 ring-black/10 transition group-hover:brightness-95">
              <span className="hidden text-[9px] font-bold leading-none text-black/60 group-hover:block">
                –
              </span>
            </span>
          </button>
          <button
            onClick={onToggleMaximize}
            aria-label="Maximize"
            className="group flex h-6 w-6 items-center justify-center rounded-full"
          >
            <span className="flex h-3 w-3 items-center justify-center rounded-full bg-[#28c840] ring-1 ring-black/10 transition group-hover:brightness-95">
              <span className="hidden text-[8px] font-bold leading-none text-black/60 group-hover:block">
                +
              </span>
            </span>
          </button>
        </div>

        <div className="pointer-events-none flex items-center gap-2 text-center">
          <span
            className={`text-[13px] font-medium tracking-tight ${
              darkChrome ? 'text-zinc-200' : 'text-zinc-800'
            }`}
          >
            {title}
          </span>
          {subtitle && (
            <span className={`text-[11px] ${darkChrome ? 'text-zinc-500' : 'text-zinc-400'}`}>
              — {subtitle}
            </span>
          )}
        </div>

        <div className="flex min-w-[60px] items-center justify-end">{headerRight}</div>
      </div>

      {/* Window Content */}
      <div className="flex-1 overflow-auto select-text">{children}</div>
    </div>
  );
}
