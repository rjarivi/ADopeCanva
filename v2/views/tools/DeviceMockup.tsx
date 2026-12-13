import React, { useState, useRef, useCallback, useEffect } from 'react'
import { toPng, toJpeg } from 'html-to-image'
import {
    Download, RotateCcw, Image as ImageIcon,
    Sparkles, Camera, Focus, Layers, SlidersHorizontal, ExternalLink,
    Globe, Loader2, Link, Maximize2, Minimize2, AlertTriangle, ChevronDown, FolderOpen,
} from 'lucide-react'
import { FileUploader } from '../../components/FileUploader'
import { Button } from '../../components/ui/Button'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import {
    ToolWorkspace,
    ToolSidebar,
    ToolSidebarHeader,
    ToolSidebarFooter,
    ToolStage,
} from '../../components/WorkspaceLayout'
import { useIsMobile } from '../../hooks/useIsMobile'
import { FileData } from '../../types'
import { useFocusedMode } from '../../contexts/FocusedMode'
import { logToolFailure } from '../../utils/toolHealth'
import { useToolFile } from '../../hooks/useToolFile'

// ─── Types ────────────────────────────────────────────────────────────────────

type DofType = 'off' | 'tilt' | 'radial' | 'dir' | 'lens'

interface Settings {
    tiltX: number
    tiltY: number
    roll: number
    zoom: number
    posX: number
    posY: number
    perspective: number
    dofType: DofType
    blur: number
    dofDirection: number
    dofFocalX: number   // 0–100, focal point X for radial/lens
    dofFocalY: number   // 0–100, focal point Y for radial/lens
    canvasBlur: boolean
    borderRadius: number
    bgId: string
    shadow: boolean
    bloom: boolean
    canvasRatio: string
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULTS: Settings = {
    tiltX: 8, tiltY: -15, roll: 3, zoom: 1.4, posX: 60, posY: 30,
    perspective: 900,
    dofType: 'dir', blur: 0.5, dofDirection: 151, dofFocalX: 50, dofFocalY: 50, canvasBlur: false,
    borderRadius: 12, bgId: 'indigo', shadow: true, bloom: false,
    canvasRatio: '16/9',
}

const CANVAS_RATIOS = [
    { id: '16/9',  label: '16:9' },
    { id: '4/3',   label: '4:3' },
    { id: '1/1',   label: '1:1' },
    { id: '9/16',  label: '9:16' },
    { id: '21/9',  label: '21:9' },
]

const DOF_TOOLTIPS: Record<DofType, string> = {
    off:    'No depth-of-field blur',
    tilt:   'Blurs top and bottom edges — simulates tilt-shift lens',
    radial: 'Blurs edges around the center point',
    dir:    'Directional blur from a sharp edge toward one side',
    lens:   'Circular blur expanding outward from center (bokeh)',
}

const PRESETS: { name: string; s: Partial<Settings> }[] = [
    // Flat: no transform, clean light bg, no blur
    { name: 'Flat',      s: { tiltX: 0,  tiltY: 0,   roll: 0, zoom: 1.0, posX: 0,   posY: 0,   dofType: 'off',    blur: 0,   bgId: 'light' } },
    // Cinematic: subtle left lean, slight tilt, directional blur from right edge
    { name: 'Cinematic', s: { tiltX: 6,  tiltY: -12, roll: 2, zoom: 1.2, posX: 40,  posY: 20,  dofType: 'dir',    blur: 0.5, dofDirection: 160, bgId: 'indigo' } },
    // Tilt: overhead-ish tilt, mild Y, tilt-shift blur top+bottom
    { name: 'Tilt',      s: { tiltX: 18, tiltY: -10, roll: 2, zoom: 1.25,posX: 20,  posY: 20,  dofType: 'tilt',   blur: 0.7, bgId: 'ocean' } },
    // Side: strong Y rotation so it sweeps left, directional blur from right
    { name: 'Side',      s: { tiltX: 4,  tiltY: -32, roll: 2, zoom: 1.3, posX: -60, posY: 20,  dofType: 'dir',    blur: 0.8, dofDirection: 165, bgId: 'sunset' } },
    // Overhead: looking down, top-to-bottom tilt, tilt-shift
    { name: 'Overhead',  s: { tiltX: 20, tiltY: 0,   roll: 0, zoom: 1.2, posX: 0,   posY: 10,  dofType: 'tilt',   blur: 0.5, bgId: 'forest' } },
    // Dramatic: strong angle + lens bokeh on the edge
    { name: 'Dramatic',  s: { tiltX: 10, tiltY: -22, roll: 5, zoom: 1.35,posX: 80,  posY: 30,  dofType: 'radial', blur: 1.0, dofFocalX: 30, dofFocalY: 40, bgId: 'mesh' } },
]

const BACKGROUNDS: { id: string; label: string; value: string }[] = [
    { id: 'light',       label: 'Light',       value: '#e5e5e5' },
    { id: 'white',       label: 'White',       value: '#ffffff' },
    { id: 'dark',        label: 'Dark',        value: '#1c1c1e' },
    { id: 'transparent', label: 'Transparent', value: 'transparent' },
    { id: 'indigo',      label: 'Indigo',      value: 'linear-gradient(135deg,#3730a3,#818cf8)' },
    { id: 'sunset',      label: 'Sunset',      value: 'linear-gradient(135deg,#ea580c,#db2777)' },
    { id: 'ocean',       label: 'Ocean',       value: 'linear-gradient(135deg,#0369a1,#4f46e5)' },
    { id: 'forest',      label: 'Forest',      value: 'linear-gradient(135deg,#065f46,#0f766e)' },
    { id: 'mesh',        label: 'Mesh',        value: 'radial-gradient(ellipse at 20% 30%,#4338ca,transparent 60%),radial-gradient(ellipse at 80% 70%,#7c3aed,transparent 60%),#0f0f1a' },
]

const DOF_TYPES: { id: DofType; label: string }[] = [
    { id: 'off',    label: 'Off' },
    { id: 'tilt',   label: 'Tilt' },
    { id: 'radial', label: 'Radial' },
    { id: 'dir',    label: 'Dir' },
    { id: 'lens',   label: 'Lens' },
]

// ─── Progressive DOF blur masks ───────────────────────────────────────────────
// Five layered blur passes (lightest → max, rendered bottom → top).
// Each higher-blur layer is visible in a NARROWER region (extreme edges only).
// Wide 28% feather zone + mid-opacity easing stop for cinematic softness.

function getLayerMask(type: DofType, blurLevel: number, direction: number, fx: number, fy: number): string {
    const at = `${fx}% ${fy}%`
    if (type === 'tilt') {
        const coverage = (0.42 - blurLevel * 0.30) * 100
        const fade = 18
        const p1 = Math.max(0, coverage - fade).toFixed(1)
        const p2 = coverage.toFixed(1)
        const p3 = (100 - coverage).toFixed(1)
        const p4 = Math.min(100, 100 - coverage + fade).toFixed(1)
        return `linear-gradient(to bottom, black 0%, black ${p1}%, transparent ${p2}%, transparent ${p3}%, black ${p4}%, black 100%)`
    }
    if (type === 'radial') {
        const inner = (0.72 - blurLevel * 0.32) * 100
        const mid   = Math.min(inner + 15, 100)
        const outer = Math.min(inner + 30, 100)
        return `radial-gradient(ellipse at ${at}, transparent ${inner.toFixed(0)}%, rgba(0,0,0,0.5) ${mid.toFixed(0)}%, black ${outer.toFixed(0)}%)`
    }
    if (type === 'lens') {
        const inner = (0.52 - blurLevel * 0.30) * 100
        const mid   = Math.min(inner + 16, 100)
        const outer = Math.min(inner + 32, 100)
        return `radial-gradient(circle at ${at}, transparent ${inner.toFixed(0)}%, rgba(0,0,0,0.5) ${mid.toFixed(0)}%, black ${outer.toFixed(0)}%)`
    }
    if (type === 'dir') {
        const sharpEnd = (0.08 + blurLevel * 0.57) * 100
        const midStop  = Math.min(sharpEnd + 14, 100)
        const blurEnd  = Math.min(sharpEnd + 28, 100)
        return `linear-gradient(${direction}deg, transparent 0%, transparent ${sharpEnd.toFixed(1)}%, rgba(0,0,0,0.5) ${midStop.toFixed(1)}%, black ${blurEnd.toFixed(1)}%)`
    }
    return 'none'
}

function getCanvasMask(type: DofType, direction: number, fx: number, fy: number): string {
    const at = `${fx}% ${fy}%`
    if (type === 'tilt') {
        return 'linear-gradient(to bottom, black 0%, transparent 30%, transparent 70%, black 100%)'
    }
    if (type === 'radial') {
        return `radial-gradient(ellipse at ${at}, transparent 35%, black 70%)`
    }
    if (type === 'lens') {
        return `radial-gradient(circle at ${at}, transparent 30%, black 65%)`
    }
    if (type === 'dir') {
        return `linear-gradient(${direction}deg, transparent 0%, transparent 30%, black 55%)`
    }
    return 'none'
}

// ─── Slider ───────────────────────────────────────────────────────────────────

function Slider({ label, value, min, max, step = 1, unit = '', tooltip, defaultValue, onChange }: {
    label: string; value: number; min: number; max: number; step?: number; unit?: string
    tooltip?: string; defaultValue?: number
    onChange: (v: number) => void
}) {
    const [editing, setEditing] = useState(false)
    const [draft, setDraft]     = useState('')
    const pct = ((value - min) / (max - min)) * 100
    const displayValue = step < 1 ? parseFloat(value.toFixed(2)) : Math.round(value)

    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1">
                <span
                    className="text-[11px] font-medium text-zinc-400 cursor-default select-none"
                    title={tooltip}
                >
                    {label}
                </span>
                <div className="flex items-center gap-1">
                    {editing ? (
                        <input
                            autoFocus
                            type="text"
                            inputMode="decimal"
                            value={draft}
                            onChange={e => setDraft(e.target.value)}
                            onBlur={() => {
                                const n = parseFloat(draft)
                                if (!isNaN(n)) onChange(Math.max(min, Math.min(max, parseFloat(n.toFixed(4)))))
                                setEditing(false)
                            }}
                            onKeyDown={e => {
                                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                                if (e.key === 'Escape') setEditing(false)
                            }}
                            className="w-16 text-right bg-zinc-900 border border-indigo-500/60 text-white text-[11px] font-mono tabular-nums rounded-md px-2 py-0.5 outline-none ring-1 ring-indigo-500/20 selection:bg-indigo-500/30"
                            style={{ caretColor: '#818cf8' }}
                        />
                    ) : (
                        <button
                            type="button"
                            onClick={() => { setDraft(String(displayValue)); setEditing(true) }}
                            className="text-[11px] text-zinc-300 font-mono tabular-nums hover:text-white hover:bg-zinc-800 transition-colors px-1.5 py-0.5 rounded"
                            title="Click to enter exact value"
                        >
                            {displayValue}{unit}
                        </button>
                    )}
                    {defaultValue !== undefined && value !== defaultValue && (
                        <button
                            onClick={() => onChange(defaultValue)}
                            className="text-zinc-600 hover:text-zinc-300 transition-colors p-0.5"
                            title="Reset to default"
                        >
                            <RotateCcw className="w-2.5 h-2.5" />
                        </button>
                    )}
                </div>
            </div>
            <input
                type="range" aria-label={label} min={min} max={max} step={step} value={value}
                onChange={e => onChange(Number(e.target.value))}
                className="w-full cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                style={{
                    WebkitAppearance: 'none', appearance: 'none',
                    height: 3, borderRadius: 2,
                    background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${pct}%, #3f3f46 ${pct}%, #3f3f46 100%)`,
                    outline: 'none',
                }}
            />
        </div>
    )
}

// ─── Component ────────────────────────────────────────────────────────────────

export const DeviceMockup: React.FC = () => {
    const isMobile = useIsMobile()
    const previewRef   = useRef<HTMLDivElement>(null)
    const imageWrapRef = useRef<HTMLDivElement>(null)

    const { file: fileData, select: selectFile, clear: clearFile } = useToolFile()
    const [imageUrl, setImageUrl]   = useState<string | null>(null)
    const [settings, setSettings]   = useState<Settings>(DEFAULTS)
    const [sourceDrawerOpen, setSourceDrawerOpen] = useState(false)
    const [exporting, setExporting] = useState(false)
    const { focused, setFocused }   = useFocusedMode()
    const [activePreset, setActivePreset] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'camera' | 'dof' | 'style'>('dof')
    const [customBgColor, setCustomBgColor] = useState('#6366f1')
    const [isDragging, setIsDragging] = useState(false)
    const [inputMode, setInputMode]   = useState<'upload' | 'url'>('upload')
    const [urlInput, setUrlInput]     = useState('')
    const [capturing, setCapturing]   = useState(false)
    const [captureError, setCaptureError] = useState('')
    const [isExternalImage, setIsExternalImage] = useState(false)
    const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png')
    // If an external screenshot URL rejects CORS-enabled loading, fall back
    // to plain (non-CORS) display so the preview still renders. Export will
    // then surface a clear "use local images" message instead of a blank.
    const [corsFallback, setCorsFallback] = useState(false)

    // Drag state tracked in refs to avoid stale closures
    const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 })

    const set = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
        setSettings(prev => ({ ...prev, [key]: value }))
        setActivePreset(null)
    }, [])

    const applyPreset = (preset: typeof PRESETS[0]) => {
        setSettings(prev => ({ ...prev, ...preset.s }))
        setActivePreset(preset.name)
    }

    const handleFile = useCallback((fd: FileData | FileData[]) => {
        const selected = Array.isArray(fd) ? fd[0] : fd
        if (!selected) return
        selectFile(selected)
        setImageUrl(prev => {
            if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
            return selected.previewUrl ?? URL.createObjectURL(selected.file);
        })
        setIsExternalImage(false)
        setCorsFallback(false)
    }, [])

    const handleReset = () => {
        clearFile()
        if (imageUrl && !isExternalImage) URL.revokeObjectURL(imageUrl)
        setImageUrl(null)
        setSettings(DEFAULTS)
        setActivePreset(null)
        setUrlInput('')
        setCaptureError('')
        setIsExternalImage(false)
    }

    const handleUrlCapture = async (urlOverride?: string) => {
        const raw = (urlOverride ?? urlInput).trim()
        if (!raw) return
        const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
        setCaptureError('')
        setCapturing(true)
        try {
            let shotUrl = ''

            // ── Primary: microlink.io (free, no API key, reliable) ────────────
            try {
                const controller = new AbortController()
                const timer = setTimeout(() => controller.abort(), 20000)
                const res = await fetch(
                    `https://api.microlink.io/?url=${encodeURIComponent(normalized)}&screenshot=true&meta=false`,
                    { signal: controller.signal }
                )
                clearTimeout(timer)
                const json = await res.json() as { status?: string; data?: { screenshot?: { url?: string } } }
                if (json.status === 'success' && json.data?.screenshot?.url) {
                    shotUrl = json.data.screenshot.url
                }
            } catch {
                // fall through to next service
            }

            // ── Fallback: none by default ────────────────────────────────────
            // A previous version used an authenticated thum.io URL with the
            // account token baked into client code. That credential has been
            // removed from the repo (see SECURITY.md: no secrets in code).
            // Microlink above is the only capture service; anything else
            // falls through to the upload-your-own-screenshot message.
            if (!shotUrl) throw new Error('Could not capture this URL — try adding a screenshot directly instead')
            selectFile({ file: new File([], 'screenshot.png'), size: '—', type: 'image/png', previewUrl: shotUrl })
            setImageUrl(shotUrl)
            setIsExternalImage(true)
        } catch (err: unknown) {
            setCaptureError(err instanceof Error ? err.message : 'Capture failed')
        } finally {
            setCapturing(false)
        }
    }

    // ── Drag to pan ───────────────────────────────────────────────────────────

    const onMouseDown = useCallback((e: React.MouseEvent) => {
        if (e.button !== 0) return
        dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, originX: settings.posX, originY: settings.posY }
        setIsDragging(true)
        e.preventDefault()
    }, [settings.posX, settings.posY])

    const onTouchStart = useCallback((e: React.TouchEvent) => {
        const t = e.touches[0]
        dragRef.current = { active: true, startX: t.clientX, startY: t.clientY, originX: settings.posX, originY: settings.posY }
        setIsDragging(true)
    }, [settings.posX, settings.posY])

    useEffect(() => {
        const onMove = (e: MouseEvent) => {
            if (!dragRef.current.active) return
            const dx = e.clientX - dragRef.current.startX
            const dy = e.clientY - dragRef.current.startY
            setSettings(prev => ({ ...prev, posX: dragRef.current.originX + dx, posY: dragRef.current.originY + dy }))
        }
        const onTouchMove = (e: TouchEvent) => {
            if (!dragRef.current.active) return
            const t = e.touches[0]
            const dx = t.clientX - dragRef.current.startX
            const dy = t.clientY - dragRef.current.startY
            setSettings(prev => ({ ...prev, posX: dragRef.current.originX + dx, posY: dragRef.current.originY + dy }))
        }
        const onUp = () => { dragRef.current.active = false; setIsDragging(false) }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
        window.addEventListener('touchmove', onTouchMove, { passive: true })
        window.addEventListener('touchend', onUp)
        return () => {
            window.removeEventListener('mousemove', onMove)
            window.removeEventListener('mouseup', onUp)
            window.removeEventListener('touchmove', onTouchMove)
            window.removeEventListener('touchend', onUp)
        }
    }, [])

    // ── Scroll to zoom ────────────────────────────────────────────────────────

    useEffect(() => {
        const el = previewRef.current
        if (!el) return
        const onWheel = (e: WheelEvent) => {
            e.preventDefault()
            const factor = Math.exp(-e.deltaY * 0.002);
            setSettings(prev => ({ ...prev, zoom: Math.min(3, Math.max(0.25, prev.zoom * factor)) }))
            setActivePreset(null)
        }
        el.addEventListener('wheel', onWheel, { passive: false })
        return () => el.removeEventListener('wheel', onWheel)
    // Re-run when imageUrl changes so the listener attaches after the
    // preview canvas mounts (previewRef is null until a file is loaded).
    }, [imageUrl])


    // ── Export ────────────────────────────────────────────────────────────────

    const [exportError, setExportError] = useState('')

    const handleExport = useCallback(async () => {
        if (!imageUrl || !previewRef.current) return
        setExporting(true)
        setExportError('')

        const has3DEffect = settings.tiltX !== 0 || settings.tiltY !== 0 || settings.roll !== 0;
        if (has3DEffect) {
            setExportError('Note: 3D tilt effects may not render in exports. The exported image shows the flat layout.');
        }

        // Temporarily disable cross-origin stylesheets so html-to-image
        // doesn't hit SecurityError reading cssRules from Google Fonts etc.
        const disabledSheets: CSSStyleSheet[] = []
        for (const sheet of Array.from(document.styleSheets)) {
            try {
                if (sheet.href && !sheet.href.startsWith(window.location.origin)) {
                    sheet.disabled = true
                    disabledSheets.push(sheet)
                }
            } catch { /* cross-origin sheet — already inaccessible, skip */ }
        }

        try {
            const rect  = previewRef.current.getBoundingClientRect()
            const ratio = 3840 / rect.width
            const isTransparent = settings.bgId === 'transparent'

            if (exportFormat === 'jpeg' && isTransparent) {
                throw new Error('JPEG has no transparency — switch to PNG (transparent) or pick an opaque background first.')
            }

            const options = {
                pixelRatio: ratio,
                skipFonts: true,
                // Transparent bg: force canvas to stay clear so PNG alpha works
                ...(isTransparent && { backgroundColor: 'rgba(0,0,0,0)' }),
                // Skip UI chrome (hint label, focus button, checkerboard overlay)
                filter: (node: Node) =>
                    !(node instanceof Element && node.hasAttribute('data-export-skip')),
            } as const

            const dataUrl = exportFormat === 'jpeg'
                ? await toJpeg(previewRef.current, { ...options, quality: 0.95 })
                : await toPng(previewRef.current, options)

            const a = document.createElement('a')
            a.href     = dataUrl
            a.download = `cinematic-mockup-${Date.now()}.${exportFormat}`
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
        } catch (err) {
            logToolFailure('device-mockup', err, { stage: 'export', corsFallback });
            setExportError(err instanceof Error ? err.message : 'Export failed — this may be due to cross-origin images or 3D effects. Try disabling tilt and using local images.');
        } finally {
            // Re-enable stylesheets regardless of success or failure
            for (const sheet of disabledSheets) sheet.disabled = false
            setExporting(false)
        }
    }, [imageUrl, isExternalImage, settings, exportFormat, corsFallback])

    const { tiltX, tiltY, roll, zoom, posX, posY, perspective,
            dofType, blur, dofDirection, dofFocalX, dofFocalY, canvasBlur, borderRadius, bgId, shadow, bloom, canvasRatio } = settings

    const bg = bgId === 'custom'
        ? { id: 'custom', label: 'Custom', value: customBgColor }
        : (BACKGROUNDS.find(b => b.id === bgId) ?? BACKGROUNDS[0])
    const hasDof   = dofType !== 'off' && blur > 0
    const maxBlurPx = blur * 20

    // Three progressive blur levels: light (index 0, behind) → max (index 2, in front)
    // Only used when canvasBlur is OFF (image-layer DOF mode)
    const DOF_LEVELS = hasDof && !canvasBlur ? [0, 0.25, 0.5, 0.75, 1] as const : []

    const boxShadow = shadow
        ? '0 70px 140px rgba(0,0,0,0.65), 0 30px 60px rgba(0,0,0,0.45), 0 0 0 0.5px rgba(255,255,255,0.06)'
        : 'none'

    const transform3D = `rotateX(${tiltX}deg) rotateY(${tiltY}deg) rotateZ(${roll}deg) scale(${zoom}) translateX(${posX}px) translateY(${posY}px)`

    // ─── Initial state ────────────────────────────────────────────────────────

    if (!fileData || !imageUrl) {
        return (
            <div className="w-full h-full overflow-y-auto no-scrollbar">
                <div className="w-full max-w-5xl mx-auto min-h-full px-4 md:px-6 py-5 md:py-8 flex flex-col justify-center items-center text-center animate-fade-in">
                    <div className="flex-none w-full max-w-3xl mx-auto space-y-2.5 mb-6">
                        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight flex items-center justify-center gap-3.5 font-unbounded text-white">
                            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
                                <Camera size={26} strokeWidth={1.75} aria-hidden="true" />
                            </span>
                            <span>Mockup Generator</span>
                        </h1>
                        <p className="text-sm sm:text-base lg:text-lg text-zinc-400 leading-relaxed">
                            Turn flat screenshots into 3D presentations — perspective, depth-of-field, drag &amp; zoom.
                        </p>
                    </div>

                    {/* Input mode tabs + input area */}
                    <div className="flex-1 min-h-[260px] sm:min-h-[320px] max-h-[480px] w-full flex flex-col">
                        <div className="flex rounded-xl bg-zinc-900/70 border border-white/[0.08] p-1 overflow-hidden mb-3 shrink-0">
                            {(['upload', 'url'] as const).map(mode => (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => { setInputMode(mode); setCaptureError('') }}
                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-[background-color,color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                        inputMode === mode
                                            ? 'bg-indigo-500/15 text-white border border-indigo-500/30'
                                            : 'border border-transparent text-zinc-400 hover:text-zinc-200'
                                    }`}
                                >
                                    {mode === 'upload' ? <ImageIcon className="w-4 h-4" aria-hidden="true" /> : <Globe className="w-4 h-4" aria-hidden="true" />}
                                    {mode === 'upload' ? 'Add Image' : 'Capture URL'}
                                </button>
                            ))}
                        </div>

                        {inputMode === 'upload' ? (
                            <div className="flex-1 w-full bg-zinc-900/50 border border-white/[0.08] rounded-3xl p-2 flex flex-col relative overflow-hidden group hover:border-indigo-500/35 transition-[border-color] duration-150">
                                <FileUploader
                                    onFileSelect={handleFile}
                                    accept="image/*"
                                    label="Add Screenshot"
                                    description="PNG, JPG, WebP"
                                    icon={ImageIcon}
                                    className="rounded-2xl"
                                />
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3 p-5 rounded-2xl bg-zinc-900/50 border border-white/[0.08]">
                                <div className="flex gap-2">
                                    <div className="flex-1 flex items-center gap-2 bg-zinc-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 focus-within:border-indigo-500/50 focus-within:ring-2 focus-within:ring-indigo-500/30 transition-colors">
                                        <Link className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                                        <input
                                            type="url"
                                            value={urlInput}
                                            onChange={e => { setUrlInput(e.target.value); setCaptureError('') }}
                                            onKeyDown={e => e.key === 'Enter' && handleUrlCapture()}
                                            placeholder="https://example.com"
                                            aria-label="Website URL to capture"
                                            className="flex-1 bg-transparent text-white text-sm outline-none placeholder:text-zinc-500"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleUrlCapture()}
                                        disabled={capturing || !urlInput.trim()}
                                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold border border-indigo-400/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                    >
                                        {capturing
                                            ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                            : <Globe className="w-4 h-4" aria-hidden="true" />}
                                        {capturing ? 'Capturing…' : 'Capture'}
                                    </button>
                                </div>
                                {captureError && (
                                    <p role="alert" className="text-xs text-red-400 text-left">{captureError}</p>
                                )}
                                <p className="text-xs text-zinc-400">
                                    Screenshots powered by{' '}
                                    <a href="https://microlink.io" target="_blank" rel="noopener noreferrer" className="text-zinc-300 hover:text-white underline">microlink.io</a>
                                    {' '}— no API key required.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="flex-none w-full grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-6">
                        {[
                            { icon: Camera,            title: '3D Camera',        desc: 'Tilt, Roll, Zoom & Pan' },
                            { icon: Focus,             title: 'Progressive DOF',  desc: 'Cinematic lens blur' },
                            { icon: Sparkles,          title: 'Presets',          desc: 'One-click presets' },
                            { icon: SlidersHorizontal, title: 'Drag & Scroll',    desc: 'Live preview' },
                        ].map(({ icon: Icon, title, desc }) => (
                            <div key={title} className="flex flex-col items-center text-center gap-2.5 p-4 rounded-2xl bg-zinc-900/45 border border-white/[0.07] hover:border-white/15 hover:bg-zinc-900/70 transition-[background-color,border-color] duration-150 group">
                                <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400 group-hover:text-indigo-300 flex items-center justify-center transition-colors">
                                    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-semibold text-zinc-100 tracking-tight">{title}</h3>
                                    <p className="text-xs text-zinc-400 mt-0.5 leading-snug">{desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="w-full mt-4 text-center">
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            Inspired by{' '}
                            <a
                                href="https://ultramock.io"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-indigo-300 hover:text-indigo-200 font-semibold inline-flex items-center gap-0.5"
                            >
                                Ultramock <ExternalLink size={10} aria-hidden="true" />
                            </a>
                            {' '}(by{' '}
                            <a
                                href="https://x.com/joshmillgate"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-zinc-300 hover:text-white underline font-medium"
                            >
                                Josh Millgate
                            </a>
                            ). Check out{' '}
                            <a
                                href="https://ultramock.io"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-indigo-300 hover:underline font-semibold"
                            >
                                ultramock.io
                            </a>.
                        </p>
                    </div>
                </div>
            </div>
        )
    }

    // ─── Active state ─────────────────────────────────────────────────────────

    const isTransparent = bgId === 'transparent'

    return (
        <ToolWorkspace maxWidth="max-w-7xl">
            {/* ── Preview canvas ───────────────────────────────────────────── */}
            <ToolStage side="left" className="p-4 md:p-6">
                <div
                    ref={previewRef}
                    className="relative overflow-hidden rounded-2xl flex items-center justify-center select-none shadow-2xl border border-white/[0.08] max-w-full max-h-full w-full"
                    style={{
                        background: isTransparent ? 'transparent' : bg.value,
                        aspectRatio: canvasRatio,
                        cursor: isDragging ? 'grabbing' : 'grab',
                    }}
                    onMouseDown={onMouseDown}
                    onTouchStart={onTouchStart}
                >
                    {isTransparent && (
                        <div
                            data-export-skip
                            aria-hidden
                            className="bg-checkerboard"
                            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
                        />
                    )}
                {/* The perspective context must be on a non-transforming parent */}
                <div style={{ perspective: `${perspective}px`, perspectiveOrigin: '50% 50%' }}>
                    {/*
                      * IMPORTANT layering:
                      * Outer div  → 3D transform + boxShadow only. NO overflow:hidden here —
                      *   CSS `filter: blur()` on children bleeds outside bounds, and 3D
                      *   transforms break overflow clipping in all browsers.
                      * Inner div  → overflow:hidden + borderRadius. This clips the blur bleed
                      *   in the element's LOCAL coordinate space, before the 3D transform.
                      */}
                    <div
                        ref={imageWrapRef}
                        style={{
                            transform: transform3D,
                            transformOrigin: 'center center',
                            transformStyle: 'preserve-3d',
                            transition: 'none',
                            display: 'inline-block',
                            boxShadow,
                        }}
                    >
                        {/* Inner clip: properly clips blur bleed before perspective is applied */}
                        <div
                            style={{
                                position: 'relative',
                                overflow: 'hidden',
                                borderRadius,
                                lineHeight: 0,
                                display: 'block',
                            }}
                        >
                            {/* Base sharp image */}
                            <img
                                src={imageUrl}
                                alt="mockup"
                                draggable={false}
                                crossOrigin={isExternalImage && !corsFallback ? 'anonymous' : undefined}
                                onError={() => { if (isExternalImage && !corsFallback) setCorsFallback(true); }}
                                style={{
                                    display: 'block',
                                    maxWidth: isMobile ? '85vw' : '62vw',
                                    maxHeight: isMobile ? 240 : 480,
                                    filter: bloom ? 'brightness(1.12) saturate(1.18)' : undefined,
                                    userSelect: 'none',
                                }}
                            />

                            {/* ── Progressive DOF blur layers ──────────────── */}
                            {hasDof && DOF_LEVELS.map((level: number) => {
                                const blurPx = maxBlurPx * (0.25 + level * 0.75)
                                const mask   = getLayerMask(dofType, level, dofDirection, dofFocalX, dofFocalY)
                                return (
                                    <img
                                        key={level}
                                        src={imageUrl}
                                        alt=""
                                        aria-hidden
                                        draggable={false}
                                        crossOrigin={isExternalImage && !corsFallback ? 'anonymous' : undefined}
                                        onError={() => { if (isExternalImage && !corsFallback) setCorsFallback(true); }}
                                        style={{
                                            position: 'absolute',
                                            inset: 0,
                                            width: '100%',
                                            height: '100%',
                                            objectFit: 'cover',
                                            // No scale() here — that was causing the
                                            // "soul leaving body" ghost artifact
                                            filter: `blur(${blurPx}px)`,
                                            pointerEvents: 'none',
                                            userSelect: 'none',
                                            WebkitMaskImage: mask,
                                            maskImage: mask,
                                            WebkitMaskSize: '100% 100%',
                                            maskSize: '100% 100%',
                                        }}
                                    />
                                )
                            })}

                            {/* Subtle gloss highlight (top-left edge) */}
                            <div
                                aria-hidden
                                style={{
                                    position: 'absolute',
                                    inset: 0,
                                    pointerEvents: 'none',
                                    background: 'linear-gradient(145deg, rgba(255,255,255,0.07) 0%, transparent 45%)',
                                }}
                            />
                        </div>
                    </div>
                </div>

                {/* ── Canvas blur overlay ──────────────────────────────────── */}
                {/* Sits on top of everything: backdrop-filter blurs the whole scene */}
                {hasDof && canvasBlur && (
                    <div
                        aria-hidden
                        style={{
                            position: 'absolute',
                            inset: 0,
                            pointerEvents: 'none',
                            backdropFilter: `blur(${maxBlurPx}px)`,
                            WebkitBackdropFilter: `blur(${maxBlurPx}px)`,
                            WebkitMaskImage: getCanvasMask(dofType, dofDirection, dofFocalX, dofFocalY),
                            maskImage: getCanvasMask(dofType, dofDirection, dofFocalX, dofFocalY),
                            WebkitMaskSize: '100% 100%',
                            maskSize: '100% 100%',
                        }}
                    />
                )}

                {/* Hint label — excluded from export */}
                <div data-export-skip className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/30 backdrop-blur-sm text-zinc-400 text-[10px] font-jakarta px-3 py-1 rounded-full select-none pointer-events-none">
                    <span>Drag to pan</span>
                    <span className="opacity-40">·</span>
                    <span>Scroll to zoom</span>
                </div>

                {/* Focus toggle — excluded from export */}
                <button
                    type="button"
                    data-export-skip
                    onClick={() => setFocused(!focused)}
                    title={focused ? 'Exit focused mode' : 'Focused mode'}
                    aria-label={focused ? 'Exit focused mode' : 'Enter focused mode'}
                    className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/40 backdrop-blur-sm text-zinc-300 hover:text-white transition-colors"
                >
                    {focused
                        ? <Minimize2 className="w-3.5 h-3.5" />
                        : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                </div>
            </ToolStage>

            {/* ── Sidebar Controls ─────────────────────────────────────────── */}
            <ToolSidebar side="right">
                <ToolSidebarHeader
                    icon={Camera}
                    title="Mockup Studio"
                    onReset={() => { setSettings(DEFAULTS); setActivePreset(null) }}
                    resetTitle="Reset camera & style settings"
                    actions={
                        <button
                            type="button"
                            onClick={() => setSourceDrawerOpen(v => !v)}
                            title="Replace or clear source screenshot"
                            className={`inline-flex items-center gap-1 px-2 h-8 rounded-lg text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                sourceDrawerOpen
                                    ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300'
                                    : 'bg-zinc-900/70 border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/20'
                            }`}
                        >
                            <FolderOpen size={13} aria-hidden="true" />
                            <span>Source</span>
                        </button>
                    }
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    {/* Collapsible Source Drawer — keeps primary inspector uncluttered */}
                    {sourceDrawerOpen && (
                        <div className="p-3 rounded-xl bg-zinc-900/70 border border-white/[0.08] space-y-2.5 animate-fade-in">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-zinc-300">Replace Screenshot</span>
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="text-[11px] text-zinc-400 hover:text-red-400 transition-colors"
                                >
                                    Clear image
                                </button>
                            </div>
                            <FileUploader onFileSelect={(f) => { handleFile(f); setSourceDrawerOpen(false) }} accept="image/*" label="Add new image" compact />
                            <div className="flex gap-1.5">
                                <div className="flex-1 flex items-center gap-1.5 bg-zinc-950/80 border border-white/10 rounded-lg px-2.5 h-9 focus-within:border-indigo-500/50 transition-colors">
                                    <Link className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
                                    <input
                                        type="url"
                                        value={urlInput}
                                        onChange={e => { setUrlInput(e.target.value); setCaptureError('') }}
                                        onKeyDown={e => e.key === 'Enter' && handleUrlCapture()}
                                        placeholder="https://example.com"
                                        aria-label="Website URL to capture"
                                        className="flex-1 bg-transparent text-white text-xs outline-none placeholder:text-zinc-500 min-w-0"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleUrlCapture()}
                                    disabled={capturing || !urlInput.trim()}
                                    className="h-9 flex items-center gap-1 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 text-xs font-medium transition-colors border border-white/10"
                                >
                                    {capturing ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Globe className="w-3.5 h-3.5" aria-hidden="true" />}
                                    {!capturing && 'Go'}
                                </button>
                            </div>
                            {captureError && <p className="text-xs text-red-400">{captureError}</p>}
                        </div>
                    )}

                    {/* Presets */}
                    <section className="space-y-2">
                        <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block">Presets</span>
                        <div className="grid grid-cols-3 gap-1.5">
                            {PRESETS.map(p => (
                                <button
                                    key={p.name}
                                    type="button"
                                    onClick={() => applyPreset(p)}
                                    className={`h-8 rounded-lg text-xs font-medium transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                        activePreset === p.name
                                            ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                                            : 'bg-zinc-900/70 border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-white'
                                    }`}
                                >
                                    {p.name}
                                </button>
                            ))}
                        </div>
                    </section>

                    {/* Canvas Ratio */}
                    <section className="space-y-2">
                        <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block">Canvas Ratio</span>
                        <SegmentedControl
                            ariaLabel="Canvas aspect ratio"
                            size="sm"
                            value={canvasRatio}
                            onChange={(r) => set('canvasRatio', r)}
                            className="w-full grid grid-cols-5"
                            options={CANVAS_RATIOS.map(r => ({ id: r.id, label: r.label }))}
                        />
                    </section>

                    {/* ── 3-tab Inspector ────────────────────────────────────── */}
                    <section className="space-y-3.5 pt-2 border-t border-white/[0.08]">
                        <SegmentedControl<'dof' | 'camera' | 'style'>
                            ariaLabel="Mockup settings category"
                            size="sm"
                            value={activeTab}
                            onChange={setActiveTab}
                            className="w-full grid grid-cols-3"
                            options={[
                                { id: 'dof', label: 'DOF', icon: Focus },
                                { id: 'camera', label: '3D', icon: Camera },
                                { id: 'style', label: 'Style', icon: Layers },
                            ]}
                        />

                        {/* DOF tab */}
                        {activeTab === 'dof' && (
                            <div className="space-y-3.5">
                                <SegmentedControl<DofType>
                                    ariaLabel="Depth of field mode"
                                    size="sm"
                                    value={dofType}
                                    onChange={(d) => set('dofType', d)}
                                    className="w-full grid grid-cols-5"
                                    options={DOF_TYPES.map(d => ({ id: d.id, label: d.label, title: DOF_TOOLTIPS[d.id] }))}
                                />
                                <Slider label="Blur" tooltip="Intensity of the depth-of-field blur effect" value={blur} min={0} max={3} step={0.05} unit="×" defaultValue={DEFAULTS.blur} onChange={v => set('blur', v)} />
                                {dofType === 'dir' && (
                                    <Slider label="Direction" tooltip="Angle the blur originates from (0–360°)" value={dofDirection} min={0} max={360} step={1} unit="°" defaultValue={DEFAULTS.dofDirection} onChange={v => set('dofDirection', v)} />
                                )}
                                {(dofType === 'radial' || dofType === 'lens') && (
                                    <>
                                        <Slider label="Focal X" tooltip="Horizontal position of the sharp focus point" value={dofFocalX} min={0} max={100} step={1} unit="%" defaultValue={DEFAULTS.dofFocalX} onChange={v => set('dofFocalX', v)} />
                                        <Slider label="Focal Y" tooltip="Vertical position of the sharp focus point" value={dofFocalY} min={0} max={100} step={1} unit="%" defaultValue={DEFAULTS.dofFocalY} onChange={v => set('dofFocalY', v)} />
                                    </>
                                )}
                                {hasDof && (
                                    <button
                                        type="button"
                                        onClick={() => set('canvasBlur', !canvasBlur)}
                                        title={canvasBlur ? 'Scene-wide backdrop blur via CSS filter' : 'Layered blur copies directly on the image'}
                                        className={`w-full h-9 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                            canvasBlur
                                                ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                                                : 'bg-zinc-900 border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                                        }`}
                                    >
                                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                                        Canvas Blur {canvasBlur ? '— scene overlay' : '— image only'}
                                    </button>
                                )}
                            </div>
                        )}

                        {/* 3D tab */}
                        {activeTab === 'camera' && (
                            <div className="space-y-3.5">
                                <Slider label="Tilt X"     tooltip="Rotates the image up or down (X axis)"             value={tiltX} min={-40}  max={40}  step={1}    unit="°"  defaultValue={DEFAULTS.tiltX} onChange={v => set('tiltX', v)} />
                                <Slider label="Tilt Y"     tooltip="Rotates the image left or right (Y axis)"          value={tiltY} min={-50}  max={50}  step={1}    unit="°"  defaultValue={DEFAULTS.tiltY} onChange={v => set('tiltY', v)} />
                                <Slider label="Roll"       tooltip="Rotates the image clockwise or counter-clockwise"  value={roll}  min={-25}  max={25}  step={1}    unit="°"  defaultValue={DEFAULTS.roll}  onChange={v => set('roll', v)} />
                                <Slider label="Zoom"       tooltip="Scale the image in or out"                         value={zoom}  min={0.3}  max={5}   step={0.01} unit="×"  defaultValue={DEFAULTS.zoom}  onChange={v => set('zoom', v)} />
                                <Slider label="Position X" tooltip="Move the image left or right"                      value={posX}  min={-700} max={700} step={2}    unit="px" defaultValue={DEFAULTS.posX}  onChange={v => set('posX', v)} />
                                <Slider label="Position Y" tooltip="Move the image up or down"                         value={posY}  min={-500} max={500} step={2}    unit="px" defaultValue={DEFAULTS.posY}  onChange={v => set('posY', v)} />
                            </div>
                        )}

                        {/* Style tab */}
                        {activeTab === 'style' && (
                            <div className="space-y-3.5">
                                <div>
                                    <span className="text-[11px] font-medium text-zinc-400 block mb-2">Background</span>
                                    <div className="grid grid-cols-5 gap-1.5 mb-2">
                                        {BACKGROUNDS.map(b2 => (
                                            <button
                                                key={b2.id}
                                                type="button"
                                                title={b2.label}
                                                onClick={() => set('bgId', b2.id)}
                                                className={`h-7 rounded-lg border-2 transition-transform ${
                                                    bgId === b2.id ? 'border-indigo-400 scale-105' : 'border-white/10 hover:border-white/30'
                                                }`}
                                                style={{ background: b2.value }}
                                            />
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="color"
                                            aria-label="Custom background color"
                                            value={customBgColor}
                                            onChange={e => { setCustomBgColor(e.target.value); set('bgId', 'custom') }}
                                            className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border border-white/10 p-0.5 shrink-0"
                                        />
                                        <input
                                            type="text"
                                            value={bgId === 'custom' ? customBgColor : ''}
                                            placeholder="Custom hex…"
                                            onChange={e => { setCustomBgColor(e.target.value); set('bgId', 'custom') }}
                                            className="flex-1 h-8 bg-zinc-900 border border-white/10 rounded-lg px-2.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-indigo-500/50 transition-colors"
                                        />
                                    </div>
                                </div>
                                <Slider label="Border Radius" tooltip="Round the corners of the screenshot" value={borderRadius} min={0} max={40} step={1} unit="px" defaultValue={DEFAULTS.borderRadius} onChange={v => set('borderRadius', v)} />
                                <div className="grid grid-cols-2 gap-2">
                                    {(['shadow', 'bloom'] as const).map(key => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => set(key, !settings[key])}
                                            title={key === 'shadow' ? 'Add a dramatic drop shadow beneath the image' : 'Boost brightness and saturation for a glowing look'}
                                            className={`h-9 rounded-lg border text-xs font-medium capitalize transition-colors ${
                                                settings[key]
                                                    ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                                                    : 'bg-zinc-900 border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                                            }`}
                                        >
                                            {key}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Subtle collapsible attribution */}
                    <details className="pt-2 border-t border-white/[0.06] text-[11px] text-zinc-500 group">
                        <summary className="cursor-pointer list-none flex items-center justify-between hover:text-zinc-300 transition-colors select-none">
                            <span className="inline-flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-indigo-400/80" aria-hidden="true" />
                                Inspired by <a href="https://ultramock.io" target="_blank" rel="noopener noreferrer" className="text-zinc-300 hover:text-indigo-300 underline decoration-white/20">Ultramock</a>
                            </span>
                            <ChevronDown className="w-3 h-3 transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <p className="mt-1.5 text-[11px] text-zinc-500 leading-relaxed">
                            Concept by{' '}
                            <a href="https://x.com/joshmillgate" target="_blank" rel="noopener noreferrer" className="text-zinc-400 hover:text-indigo-300 underline">
                                Josh Millgate
                            </a>
                            . Visit{' '}
                            <a href="https://ultramock.io" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline inline-flex items-center gap-0.5">
                                ultramock.io <ExternalLink size={9} aria-hidden="true" />
                            </a>.
                        </p>
                    </details>
                </div>

                {/* Sticky Export Footer */}
                <ToolSidebarFooter>
                    {exportError && (
                        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span className="leading-relaxed break-words">{exportError}</span>
                        </div>
                    )}
                    <SegmentedControl<'png' | 'jpeg'>
                        ariaLabel="Export image format"
                        size="sm"
                        value={exportFormat}
                        onChange={(f) => {
                            if (f === 'jpeg' && bgId === 'transparent') return
                            setExportFormat(f)
                            setExportError('')
                        }}
                        className="w-full grid grid-cols-2"
                        options={[
                            { id: 'png', label: bgId === 'transparent' ? 'PNG (Alpha)' : 'PNG' },
                            { id: 'jpeg', label: bgId === 'transparent' ? 'JPEG (Opaque BG req.)' : 'JPEG' },
                        ]}
                    />
                    <Button
                        onClick={handleExport}
                        disabled={exporting}
                        isLoading={exporting}
                        className="w-full h-11"
                    >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        {exporting ? 'Exporting…' : `Export ${exportFormat.toUpperCase()} (3840px)`}
                    </Button>
                </ToolSidebarFooter>
            </ToolSidebar>
        </ToolWorkspace>
    )
}

export default DeviceMockup
