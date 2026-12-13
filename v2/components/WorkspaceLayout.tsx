import React from 'react';
import { RefreshCcw, Sliders } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import { useIsMobile } from '../hooks/useIsMobile';

interface ToolWorkspaceProps {
    children: React.ReactNode;
    className?: string;
    maxWidth?: 'max-w-6xl' | 'max-w-7xl';
}

/**
 * Shared split-pane workspace frame for post-upload tool views.
 * Handles responsive mobile stacking (avoids clipping behind MobileLayout chrome)
 * and desktop viewport containment.
 */
export const ToolWorkspace: React.FC<ToolWorkspaceProps> = ({
    children,
    className = '',
    maxWidth = 'max-w-6xl',
}) => {
    const isMobile = useIsMobile();

    return (
        <div
            className={twMerge(
                'w-full bg-zinc-950 text-zinc-200 flex flex-col md:flex-row overflow-hidden font-sans selection:bg-indigo-500/30',
                isMobile
                    ? 'min-h-[calc(100dvh-160px)] rounded-2xl border border-white/[0.08]'
                    : `h-full ${maxWidth} mx-auto rounded-2xl border border-white/[0.08]`,
                className,
            )}
        >
            {children}
        </div>
    );
};

interface ToolSidebarProps {
    children: React.ReactNode;
    side?: 'left' | 'right';
    className?: string;
}

export const ToolSidebar: React.FC<ToolSidebarProps> = ({
    children,
    side = 'right',
    className = '',
}) => {
    const isMobile = useIsMobile();

    return (
        <aside
            className={twMerge(
                isMobile
                    ? 'order-2 w-full border-t border-white/[0.08]'
                    : side === 'left'
                        ? 'order-1 w-80 lg:w-84 border-r border-white/[0.08] h-full min-h-0'
                        : 'order-2 w-80 lg:w-84 border-l border-white/[0.08] h-full min-h-0',
                'bg-zinc-950 flex flex-col z-20 shrink-0',
                className,
            )}
        >
            {children}
        </aside>
    );
};

interface ToolSidebarHeaderProps {
    icon: LucideIcon;
    title: string;
    onReset?: () => void;
    resetTitle?: string;
    actions?: React.ReactNode;
}

export const ToolSidebarHeader: React.FC<ToolSidebarHeaderProps> = ({
    icon: Icon,
    title,
    onReset,
    resetTitle = 'Reset',
    actions,
}) => (
    <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-zinc-950/90 backdrop-blur-sm">
        <h2 className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100 tracking-tight truncate">
            <span className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
                <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="truncate">{title}</span>
        </h2>
        <div className="flex items-center gap-1 shrink-0">
            {actions}
            {onReset && (
                <button
                    type="button"
                    onClick={onReset}
                    title={resetTitle}
                    aria-label={resetTitle}
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <RefreshCcw size={14} aria-hidden="true" />
                </button>
            )}
        </div>
    </div>
);

interface ToolSidebarFooterProps {
    children: React.ReactNode;
    className?: string;
}

export const ToolSidebarFooter: React.FC<ToolSidebarFooterProps> = ({
    children,
    className = '',
}) => (
    <div className={twMerge('p-4 border-t border-white/[0.08] bg-zinc-950/95 shrink-0 space-y-2.5', className)}>
        {children}
    </div>
);

interface ToolStageProps {
    children: React.ReactNode;
    side?: 'left' | 'right';
    className?: string;
}

export const ToolStage: React.FC<ToolStageProps> = ({
    children,
    side = 'left',
    className = '',
}) => {
    const isMobile = useIsMobile();

    return (
        <div
            role="region"
            aria-label="Tool workspace"
            className={twMerge(
                isMobile
                    ? 'order-1 h-[42dvh] min-h-[240px] w-full'
                    : side === 'left'
                        ? 'order-1 flex-1 h-full min-h-0'
                        : 'order-2 flex-1 h-full min-h-0',
                'relative bg-[#09090b] dot-grid flex items-center justify-center p-4 md:p-6 overflow-hidden shrink-0',
                className,
            )}
        >
            {children}
        </div>
    );
};

interface BeforeAfterSliderProps {
    beforeSrc: string;
    afterSrc: string;
    beforeAlt?: string;
    afterAlt?: string;
    beforeLabel?: string;
    afterLabel?: string;
    value: number;
    onChange: (value: number) => void;
}

/**
 * Shared accessible before/after image comparison scrubber.
 */
export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
    beforeSrc,
    afterSrc,
    beforeAlt = 'Original',
    afterAlt = 'Processed',
    beforeLabel = 'Before',
    afterLabel = 'After',
    value,
    onChange,
}) => (
    <div className="relative w-full h-full group select-none">
        <img
            src={afterSrc}
            alt={afterAlt}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
        <img
            src={beforeSrc}
            alt={beforeAlt}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            style={{ clipPath: `inset(0 ${100 - value}% 0 0)` }}
        />

        <div className="absolute top-3 left-3 bg-zinc-950/80 backdrop-blur-md text-[11px] font-medium text-zinc-200 px-2.5 py-1 rounded-lg border border-white/10 pointer-events-none tabular-nums">
            {beforeLabel}
        </div>
        <div className="absolute top-3 right-3 bg-indigo-600/90 backdrop-blur-md text-[11px] font-medium text-white px-2.5 py-1 rounded-lg border border-indigo-400/30 pointer-events-none tabular-nums">
            {afterLabel}
        </div>

        <div className="absolute inset-y-0 pointer-events-none" style={{ left: `${value}%` }}>
            <div className="absolute inset-y-0 -left-px w-0.5 bg-white/80 shadow-sm" />
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 bg-zinc-100 rounded-full flex items-center justify-center shadow-lg ring-2 ring-black/30 text-indigo-600">
                <Sliders size={14} className="rotate-90" aria-hidden="true" />
            </div>
        </div>

        <input
            type="range"
            aria-label="Before and after comparison"
            min={0}
            max={100}
            value={value}
            onChange={(e) => onChange(parseInt(e.target.value, 10))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
        />
    </div>
);
