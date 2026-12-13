import React, { useLayoutEffect, useRef, useState } from 'react';
import { twMerge } from 'tailwind-merge';

export interface SegmentedOption<T extends string | number = string> {
    id?: T;
    value?: T;
    label: string;
    icon?: React.ElementType;
    badge?: string | number;
    title?: string;
}

interface SegmentedControlProps<T extends string | number = string> {
    options: SegmentedOption<NoInfer<T>>[];
    value: T;
    onChange: (value: NoInfer<T>) => void;
    ariaLabel?: string;
    size?: 'sm' | 'md';
    className?: string;
    itemClassName?: string;
    hideLabelOnMobile?: boolean;
}

/**
 * Sliding segmented control powered by `glide` easing (cubic-bezier(0.83, 0, 0.17, 1)).
 * Measures the active item's offset/width without layout animations so switching stays 120fps smooth.
 */
export function SegmentedControl<T extends string | number = string>({
    options,
    value,
    onChange,
    ariaLabel,
    size = 'md',
    className = '',
    itemClassName = '',
    hideLabelOnMobile = false,
}: SegmentedControlProps<T>) {
    const containerRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
        left: 0,
        width: 0,
        ready: false,
    });

    const activeKey = String(value);

    const measure = () => {
        const container = containerRef.current;
        const activeEl = itemRefs.current[activeKey];
        if (!container || !activeEl) return;
        setPill({
            left: activeEl.offsetLeft,
            width: activeEl.offsetWidth,
            ready: true,
        });
    };

    useLayoutEffect(() => {
        measure();
        const container = containerRef.current;
        if (!container || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(measure);
        ro.observe(container);
        Object.values(itemRefs.current).forEach((el) => {
            if (el) ro.observe(el);
        });
        return () => ro.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeKey, options.length, size]);

    return (
        <div
            ref={containerRef}
            role="tablist"
            aria-label={ariaLabel}
            className={twMerge(
                `relative inline-flex items-center p-1 rounded-xl bg-zinc-900/75 border border-white/[0.08] overflow-x-auto no-scrollbar max-w-full ${size === 'sm' ? 'h-9' : 'h-10'}`,
                className,
            )}
        >
            {/* Sliding active indicator */}
            {pill.ready && (
                <span
                    aria-hidden="true"
                    className="absolute top-1 bottom-1 left-0 rounded-lg bg-indigo-500/15 border border-indigo-500/30 shadow-[0_2px_10px_rgba(79,70,229,0.16)] pointer-events-none transition-[transform,width] duration-200 ease-glide"
                    style={{
                        width: pill.width,
                        transform: `translate3d(${pill.left}px, 0, 0)`,
                    }}
                />
            )}

            {options.map((opt, idx) => {
                const Icon = opt.icon;
                const optValue = opt.id !== undefined ? opt.id : opt.value;
                const optKey = optValue !== undefined ? String(optValue) : `__seg_${idx}`;
                const isActive = optValue === value;
                return (
                    <button
                        key={optKey}
                        ref={(el) => { itemRefs.current[optKey] = el; }}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        title={opt.title ?? opt.label}
                        onClick={() => optValue !== undefined && onChange(optValue as NoInfer<T>)}
                        className={twMerge(
                            `relative z-10 h-full flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors duration-150 ease-press active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${size === 'sm' ? 'px-2.5 text-xs' : 'px-3 text-xs'}`,
                            isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100',
                            itemClassName,
                        )}
                    >
                        {Icon && <Icon size={size === 'sm' ? 13 : 14} aria-hidden="true" className={isActive ? 'text-indigo-300' : ''} />}
                        <span className={hideLabelOnMobile ? (isActive ? 'inline' : 'hidden sm:inline') : 'inline'}>
                            {opt.label}
                        </span>
                        {opt.badge !== undefined && (
                            <span className={`text-[11px] tabular-nums font-semibold px-1.5 py-0.5 rounded-md hidden 2xl:inline-block ${isActive ? 'bg-white/15 text-white' : 'bg-zinc-800/80 text-zinc-400'}`}>
                                {opt.badge}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
