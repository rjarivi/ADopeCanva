import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Pipette,
  Copy,
  Check,
  Download,
  CheckCircle2,
  AlertCircle,
  ArrowUpDown,
  Lock,
  Unlock,
  Shuffle,
  Sparkles,
  Crosshair,
  Wand2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import {
  ToolWorkspace,
  ToolSidebar,
  ToolSidebarHeader,
  ToolSidebarFooter,
  ToolStage,
} from '../../components/WorkspaceLayout';

// --- Types ---
type ActiveTab = 'harmony' | 'contrast' | 'tints-shades' | 'converter';
type HarmonyStrategy =
  | 'analogous-5'
  | 'monochromatic'
  | 'complementary'
  | 'triadic'
  | 'split-complementary'
  | 'tetradic';

interface Hsl {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
}

interface Rgb {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
}

interface Cmyk {
  c: number; // 0-100
  m: number; // 0-100
  y: number; // 0-100
  k: number; // 0-100
}

interface ColorDetail {
  role: string;
  hex: string;
  rgb: Rgb;
  hsl: Hsl;
}

interface TailwindShadeStep {
  stop: number;
  hex: string;
  rgb: Rgb;
  hsl: Hsl;
  contrastWhite: number;
  contrastDark: number;
}

// Native EyeDropper API (Chrome/Edge) — feature-detected
type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

// --- Helpers for Color Math ---

const hexToRgb = (hex: string): Rgb | null => {
  const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  const fullHex = hex.replace(shorthandRegex, (_, r, g, b) => r + r + g + g + b + b);
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
};

const rgbToHex = (r: number, g: number, b: number): string => {
  const clamp = (val: number) => Math.max(0, Math.min(255, Math.round(val)));
  const toHex = (val: number) => clamp(val).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

const rgbToHsl = (r: number, g: number, b: number): Hsl => {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
};

const hslToRgb = (h: number, s: number, l: number): Rgb => {
  const nh = (((h % 360) + 360) % 360) / 360;
  const ns = Math.max(0, Math.min(100, s)) / 100;
  const nl = Math.max(0, Math.min(100, l)) / 100;
  let r = nl;
  let g = nl;
  let b = nl;

  if (ns !== 0) {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
    const p = 2 * nl - q;
    r = hue2rgb(p, q, nh + 1 / 3);
    g = hue2rgb(p, q, nh);
    b = hue2rgb(p, q, nh - 1 / 3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
};

const rgbToCmyk = (r: number, g: number, b: number): Cmyk => {
  r /= 255;
  g /= 255;
  b /= 255;
  const k = 1 - Math.max(r, g, b);
  if (k === 1) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const c = Math.round(((1 - r - k) / (1 - k)) * 100);
  const m = Math.round(((1 - g - k) / (1 - k)) * 100);
  const y = Math.round(((1 - b - k) / (1 - k)) * 100);
  return { c, m, y, k: Math.round(k * 100) };
};

const cmykToRgb = (c: number, m: number, y: number, k: number): Rgb => {
  c /= 100;
  m /= 100;
  y /= 100;
  k /= 100;
  const r = Math.round(255 * (1 - c) * (1 - k));
  const g = Math.round(255 * (1 - m) * (1 - k));
  const b = Math.round(255 * (1 - y) * (1 - k));
  return { r, g, b };
};

const getRelativeLuminance = (rgb: Rgb): number => {
  const calc = (val: number) => {
    const s = val / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * calc(rgb.r) + 0.7152 * calc(rgb.g) + 0.0722 * calc(rgb.b);
};

const getContrastRatio = (fg: Rgb, bg: Rgb): number => {
  const l1 = getRelativeLuminance(fg);
  const l2 = getRelativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return parseFloat(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
};

const getReadableInk = (rgb: Rgb): '#09090B' | '#FFFFFF' => {
  return getRelativeLuminance(rgb) > 0.32 ? '#09090B' : '#FFFFFF';
};

// Curated Tailwind-calibrated swatch presets
const PRESET_SWATCHES = [
  { hex: '#4F46E5', label: 'Indigo' },
  { hex: '#3B82F6', label: 'Blue' },
  { hex: '#06B6D4', label: 'Cyan' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#84CC16', label: 'Lime' },
  { hex: '#F59E0B', label: 'Amber' },
  { hex: '#F97316', label: 'Orange' },
  { hex: '#EF4444', label: 'Red' },
  { hex: '#EC4899', label: 'Pink' },
  { hex: '#8B5CF6', label: 'Violet' },
  { hex: '#71717A', label: 'Zinc' },
  { hex: '#18181B', label: 'Obsidian' },
];

// --- Color Generator for Palette ---
const getHarmonyColors = (baseHsl: Hsl, strategy: HarmonyStrategy): ColorDetail[] => {
  const { h, s, l } = baseHsl;
  const steps: { role: string; hsl: Hsl }[] = [];

  switch (strategy) {
    case 'analogous-5':
      steps.push(
        { role: 'Deep Accent', hsl: { h: (h - 40 + 360) % 360, s: Math.min(100, s + 5), l: Math.max(16, l - 14) } },
        { role: 'Secondary', hsl: { h: (h - 20 + 360) % 360, s, l: Math.max(20, l - 4) } },
        { role: 'Primary', hsl: baseHsl },
        { role: 'Highlight', hsl: { h: (h + 20) % 360, s, l: Math.min(82, l + 6) } },
        { role: 'Contrast Pop', hsl: { h: (h + 150) % 360, s: Math.max(35, s - 8), l: Math.min(72, Math.max(38, l)) } },
      );
      break;
    case 'monochromatic':
      steps.push(
        { role: '900 Ink', hsl: { h, s: Math.min(100, s + 8), l: Math.max(12, l - 34) } },
        { role: '700 Deep', hsl: { h, s: Math.min(100, s + 4), l: Math.max(20, l - 17) } },
        { role: '500 Base', hsl: baseHsl },
        { role: '300 Soft', hsl: { h, s: Math.max(18, s - 8), l: Math.min(82, l + 16) } },
        { role: '100 Tint', hsl: { h, s: Math.max(15, s - 16), l: Math.min(94, l + 32) } },
      );
      break;
    case 'complementary':
      steps.push(
        { role: 'Base Deep', hsl: { h, s, l: Math.max(16, l - 18) } },
        { role: 'Primary', hsl: baseHsl },
        { role: 'Soft Tint', hsl: { h, s: Math.max(15, s - 22), l: Math.min(92, l + 26) } },
        { role: 'Complement', hsl: { h: (h + 180) % 360, s, l } },
        { role: 'Comp. Deep', hsl: { h: (h + 180) % 360, s, l: Math.max(18, l - 16) } },
      );
      break;
    case 'triadic':
      steps.push(
        { role: 'Primary', hsl: baseHsl },
        { role: 'Soft Surface', hsl: { h, s: Math.max(12, Math.round(s * 0.45)), l: Math.min(93, l + 30) } },
        { role: 'Triad +120°', hsl: { h: (h + 120) % 360, s, l } },
        { role: 'Triad +240°', hsl: { h: (h + 240) % 360, s, l } },
      );
      break;
    case 'split-complementary':
      steps.push(
        { role: 'Primary', hsl: baseHsl },
        { role: 'Primary Dark', hsl: { h, s, l: Math.max(14, l - 22) } },
        { role: 'Split +150°', hsl: { h: (h + 150) % 360, s, l } },
        { role: 'Split +210°', hsl: { h: (h + 210) % 360, s, l } },
      );
      break;
    case 'tetradic':
      steps.push(
        { role: 'Primary', hsl: baseHsl },
        { role: 'Adjacent +30°', hsl: { h: (h + 30) % 360, s, l } },
        { role: 'Opposite +180°', hsl: { h: (h + 180) % 360, s, l } },
        { role: 'Pair +210°', hsl: { h: (h + 210) % 360, s, l } },
      );
      break;
  }

  return steps.map(({ role, hsl }) => {
    const cleanHsl: Hsl = {
      h: Math.round(((hsl.h % 360) + 360) % 360),
      s: Math.round(Math.max(0, Math.min(100, hsl.s))),
      l: Math.round(Math.max(0, Math.min(100, hsl.l))),
    };
    const rgb = hslToRgb(cleanHsl.h, cleanHsl.s, cleanHsl.l);
    return {
      role,
      hex: rgbToHex(rgb.r, rgb.g, rgb.b),
      rgb,
      hsl: cleanHsl,
    };
  });
};

const TAILWIND_STOPS: { stop: number; targetL: number; satFactor: number }[] = [
  { stop: 50, targetL: 97, satFactor: 0.72 },
  { stop: 100, targetL: 93, satFactor: 0.8 },
  { stop: 200, targetL: 85, satFactor: 0.86 },
  { stop: 300, targetL: 74, satFactor: 0.92 },
  { stop: 400, targetL: 62, satFactor: 0.97 },
  { stop: 500, targetL: 52, satFactor: 1.0 },
  { stop: 600, targetL: 43, satFactor: 1.0 },
  { stop: 700, targetL: 35, satFactor: 0.96 },
  { stop: 800, targetL: 26, satFactor: 0.9 },
  { stop: 900, targetL: 19, satFactor: 0.84 },
  { stop: 950, targetL: 11, satFactor: 0.78 },
];

const WHITE_RGB: Rgb = { r: 255, g: 255, b: 255 };
const ZINC_950_RGB: Rgb = { r: 9, g: 9, b: 11 };

const buildTailwindScale = (baseHsl: Hsl): TailwindShadeStep[] => {
  return TAILWIND_STOPS.map(({ stop, targetL, satFactor }) => {
    const stepHsl: Hsl = {
      h: baseHsl.h,
      s: Math.round(Math.min(100, baseHsl.s * satFactor)),
      l: targetL,
    };
    const rgb = hslToRgb(stepHsl.h, stepHsl.s, stepHsl.l);
    return {
      stop,
      hex: rgbToHex(rgb.r, rgb.g, rgb.b),
      rgb,
      hsl: stepHsl,
      contrastWhite: getContrastRatio(WHITE_RGB, rgb),
      contrastDark: getContrastRatio(ZINC_950_RGB, rgb),
    };
  });
};

export const ColorTool: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('harmony');

  // Shared Base Color State
  const [baseHex, setBaseHex] = useState('#4F46E5');
  const [baseRgb, setBaseRgb] = useState<Rgb>({ r: 79, g: 70, b: 229 });
  const [baseHsl, setBaseHsl] = useState<Hsl>({ h: 243, s: 75, l: 59 });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedExport, setCopiedExport] = useState<string | null>(null);
  const hasEyeDropper =
    typeof (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper !== 'undefined';

  // Palette Lock state by column index
  const [lockedIndices, setLockedIndices] = useState<Record<number, boolean>>({});
  const [lockedHexes, setLockedHexes] = useState<Record<number, ColorDetail>>({});
  const [harmonyStrategy, setHarmonyStrategy] = useState<HarmonyStrategy>('analogous-5');

  // --- Sync Helpers ---
  const updateFromHex = useCallback((hex: string) => {
    const cleanedHex = hex.trim();
    if (/^#?([0-9A-F]{3}|[0-9A-F]{6})$/i.test(cleanedHex)) {
      const normalized = cleanedHex.startsWith('#') ? cleanedHex : `#${cleanedHex}`;
      const fullHex =
        normalized.length === 4
          ? `#${normalized[1]}${normalized[1]}${normalized[2]}${normalized[2]}${normalized[3]}${normalized[3]}`
          : normalized;
      const rgb = hexToRgb(fullHex);
      if (rgb) {
        setBaseHex(fullHex.toUpperCase());
        setBaseRgb(rgb);
        setBaseHsl(rgbToHsl(rgb.r, rgb.g, rgb.b));
        return;
      }
    }
    setBaseHex(hex);
  }, []);

  const updateFromRgb = useCallback((r: number, g: number, b: number) => {
    const cr = Math.max(0, Math.min(255, Math.round(r)));
    const cg = Math.max(0, Math.min(255, Math.round(g)));
    const cb = Math.max(0, Math.min(255, Math.round(b)));
    setBaseHex(rgbToHex(cr, cg, cb));
    setBaseRgb({ r: cr, g: cg, b: cb });
    setBaseHsl(rgbToHsl(cr, cg, cb));
  }, []);

  const updateFromHsl = useCallback((h: number, s: number, l: number) => {
    const ch = Math.max(0, Math.min(360, Math.round(h)));
    const cs = Math.max(0, Math.min(100, Math.round(s)));
    const cl = Math.max(0, Math.min(100, Math.round(l)));
    const rgb = hslToRgb(ch, cs, cl);
    setBaseHex(rgbToHex(rgb.r, rgb.g, rgb.b));
    setBaseRgb(rgb);
    setBaseHsl({ h: ch, s: cs, l: cl });
  }, []);

  const randomizeColor = useCallback(() => {
    const h = Math.floor(Math.random() * 360);
    const s = 55 + Math.floor(Math.random() * 36);
    const l = 38 + Math.floor(Math.random() * 28);
    updateFromHsl(h, s, l);
  }, [updateFromHsl]);

  // Spacebar shortcut on Palette Studio to explore palettes quickly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'harmony') return;
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      randomizeColor();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, randomizeColor]);

  const openEyeDropper = async () => {
    try {
      const ctor = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper;
      if (!ctor) return;
      const result = await new ctor().open();
      updateFromHex(result.sRGBHex);
    } catch {
      // User cancelled the eyedropper
    }
  };

  const triggerCopy = (text: string, labelKey = text) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(labelKey);
    setTimeout(() => setCopiedKey(null), 1400);
  };

  const copyExport = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedExport(key);
    setTimeout(() => setCopiedExport(null), 1600);
  };

  // --- Tab 1: Computed Harmony Colors (respecting locked columns) ---
  const generatedHarmony = useMemo(
    () => getHarmonyColors(baseHsl, harmonyStrategy),
    [baseHsl, harmonyStrategy]
  );

  const harmonyColors = useMemo(
    () =>
      generatedHarmony.map((col, idx) =>
        lockedIndices[idx] && lockedHexes[idx] ? lockedHexes[idx] : col
      ),
    [generatedHarmony, lockedIndices, lockedHexes]
  );

  const toggleLock = (idx: number, detail: ColorDetail) => {
    setLockedIndices((prev) => {
      const next = !prev[idx];
      if (next) {
        setLockedHexes((lh) => ({ ...lh, [idx]: detail }));
      } else {
        setLockedHexes((lh) => {
          const copy = { ...lh };
          delete copy[idx];
          return copy;
        });
      }
      return { ...prev, [idx]: next };
    });
  };

  const resetAll = () => {
    setLockedIndices({});
    setLockedHexes({});
    setHarmonyStrategy('analogous-5');
    updateFromHex('#4F46E5');
  };

  const downloadPaletteAsPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const numColors = harmonyColors.length;
    const blockWidth = canvas.width / numColors;

    harmonyColors.forEach((color, i) => {
      ctx.fillStyle = color.hex;
      ctx.fillRect(i * blockWidth, 0, blockWidth, 410);

      ctx.fillStyle = '#09090b';
      ctx.fillRect(i * blockWidth, 410, blockWidth, 150);

      ctx.fillStyle = '#a1a1aa';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(color.role.toUpperCase(), i * blockWidth + blockWidth / 2, 444);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(color.hex, i * blockWidth + blockWidth / 2, 478);

      ctx.fillStyle = '#71717a';
      ctx.font = '13px monospace';
      ctx.fillText(
        `rgb(${color.rgb.r}, ${color.rgb.g}, ${color.rgb.b})`,
        i * blockWidth + blockWidth / 2,
        508
      );
      ctx.fillText(
        `hsl(${color.hsl.h}, ${color.hsl.s}%, ${color.hsl.l}%)`,
        i * blockWidth + blockWidth / 2,
        530
      );
    });

    const link = document.createElement('a');
    link.download = `palette-${harmonyStrategy}-${baseHex.replace('#', '')}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const paletteExports = useMemo(
    () => ({
      cssVars: `:root {\n${harmonyColors
        .map((c, i) => `  --palette-${i + 1}: ${c.hex}; /* ${c.role} */`)
        .join('\n')}\n}`,
      tailwind: `@theme {\n${harmonyColors
        .map((c, i) => `  --color-brand-${i + 1}: ${c.hex};`)
        .join('\n')}\n}`,
    }),
    [harmonyColors]
  );

  const downloadPaletteJson = () => {
    const palette = harmonyColors.map((c, i) => ({
      index: i + 1,
      role: c.role,
      hex: c.hex,
      rgb: `rgb(${c.rgb.r}, ${c.rgb.g}, ${c.rgb.b})`,
      hsl: `hsl(${c.hsl.h}, ${c.hsl.s}%, ${c.hsl.l}%)`,
    }));
    const blob = new Blob([JSON.stringify(palette, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `palette-${harmonyStrategy}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // --- Tab 2: Contrast Checker State ---
  const [contrastFg, setContrastFg] = useState('#FFFFFF');
  const [contrastBg, setContrastBg] = useState('#4F46E5');
  const contrastFgRgb = hexToRgb(contrastFg) || WHITE_RGB;
  const contrastBgRgb = hexToRgb(contrastBg) || { r: 79, g: 70, b: 229 };
  const contrastRatio = getContrastRatio(contrastFgRgb, contrastBgRgb);

  const passAA_Normal = contrastRatio >= 4.5;
  const passAA_Large = contrastRatio >= 3.0;
  const passAAA_Normal = contrastRatio >= 7.0;
  const passAAA_Large = contrastRatio >= 4.5;

  const autoFixContrastAA = () => {
    const bgLum = getRelativeLuminance(contrastBgRgb);
    const fgHsl = rgbToHsl(contrastFgRgb.r, contrastFgRgb.g, contrastFgRgb.b);
    const step = bgLum > 0.3 ? -2 : 2;
    let testL = fgHsl.l;
    for (let i = 0; i < 55; i++) {
      testL = Math.max(0, Math.min(100, testL + step));
      const candidate = hslToRgb(fgHsl.h, fgHsl.s, testL);
      if (getContrastRatio(candidate, contrastBgRgb) >= 4.6) {
        setContrastFg(rgbToHex(candidate.r, candidate.g, candidate.b));
        return;
      }
      if (testL === 0 || testL === 100) break;
    }
    setContrastFg(bgLum > 0.3 ? '#09090B' : '#FFFFFF');
  };

  // --- Tab 3: Tailwind 50–950 Scale State ---
  const tailwindScale = useMemo(() => buildTailwindScale(baseHsl), [baseHsl]);

  const scaleCssVars = useMemo(
    () =>
      `:root {\n${tailwindScale
        .map((s) => `  --color-primary-${s.stop}: ${s.hex};`)
        .join('\n')}\n}`,
    [tailwindScale]
  );

  const scaleTailwindTheme = useMemo(
    () =>
      `@theme {\n${tailwindScale
        .map((s) => `  --color-primary-${s.stop}: ${s.hex};`)
        .join('\n')}\n}`,
    [tailwindScale]
  );

  // --- Tab 4: Multi-Converter State ---
  const [cmykC, setCmykC] = useState(0);
  const [cmykM, setCmykM] = useState(0);
  const [cmykY, setCmykY] = useState(0);
  const [cmykK, setCmykK] = useState(0);
  const isEditingCmyk = useRef(false);

  useEffect(() => {
    if (isEditingCmyk.current) return;
    const cmyk = rgbToCmyk(baseRgb.r, baseRgb.g, baseRgb.b);
    setCmykC(cmyk.c);
    setCmykM(cmyk.m);
    setCmykY(cmyk.y);
    setCmykK(cmyk.k);
  }, [baseRgb]);

  const handleCmykChange = (channel: 'c' | 'm' | 'y' | 'k', val: number) => {
    isEditingCmyk.current = true;
    let updatedC = cmykC;
    let updatedM = cmykM;
    let updatedY = cmykY;
    let updatedK = cmykK;

    const value = Math.max(0, Math.min(100, val));
    if (channel === 'c') {
      setCmykC(value);
      updatedC = value;
    }
    if (channel === 'm') {
      setCmykM(value);
      updatedM = value;
    }
    if (channel === 'y') {
      setCmykY(value);
      updatedY = value;
    }
    if (channel === 'k') {
      setCmykK(value);
      updatedK = value;
    }

    const rgb = cmykToRgb(updatedC, updatedM, updatedY, updatedK);
    setBaseHex(rgbToHex(rgb.r, rgb.g, rgb.b));
    setBaseRgb(rgb);
    setBaseHsl(rgbToHsl(rgb.r, rgb.g, rgb.b));
    setTimeout(() => {
      isEditingCmyk.current = false;
    }, 0);
  };

  // Pick a primary button & surface accent for the live UI strip
  const primarySwatch = harmonyColors[Math.min(2, harmonyColors.length - 1)] || harmonyColors[0];
  const accentSwatch = harmonyColors[harmonyColors.length - 1] || harmonyColors[0];
  const primaryInk = getReadableInk(primarySwatch.rgb);
  const accentInk = getReadableInk(accentSwatch.rgb);
  const baseInk = getReadableInk(baseRgb);

  return (
    <ToolWorkspace maxWidth="max-w-7xl">
      {/* Left Control Rail */}
      <ToolSidebar side="left" className="order-2 md:order-1">
        <ToolSidebarHeader
          icon={Pipette}
          title="Color Studio"
          onReset={resetAll}
          resetTitle="Reset color studio"
          actions={
            <button
              type="button"
              onClick={randomizeColor}
              title="Randomize color (Spacebar in Palette)"
              aria-label="Randomize base color"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <Shuffle size={14} aria-hidden="true" />
            </button>
          }
        />

        <div className="p-4 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
          {/* Compact Interactive Color Well + HEX Input */}
          <div className="rounded-xl border border-white/[0.08] bg-zinc-900/40 overflow-hidden">
            <div
              className="h-20 w-full px-4 py-3 flex items-end justify-between relative transition-colors"
              style={{ backgroundColor: baseHex }}
            >
              <div>
                <span
                  className="text-[10px] font-bold uppercase tracking-widest opacity-75 block"
                  style={{ color: baseInk }}
                >
                  Base Swatch
                </span>
                <span
                  className="text-base font-mono font-bold tabular-nums tracking-tight"
                  style={{ color: baseInk }}
                >
                  {baseHex.toUpperCase()}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {hasEyeDropper && (
                  <button
                    type="button"
                    onClick={openEyeDropper}
                    title="Sample color from screen"
                    aria-label="Sample color from screen"
                    className="w-8 h-8 rounded-lg bg-black/35 hover:bg-black/55 text-white backdrop-blur-sm flex items-center justify-center transition-colors border border-white/15"
                  >
                    <Pipette size={14} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => triggerCopy(baseHex.toUpperCase(), 'sidebar-hex')}
                  title="Copy HEX"
                  aria-label="Copy base hex color"
                  className="w-8 h-8 rounded-lg bg-black/35 hover:bg-black/55 text-white backdrop-blur-sm flex items-center justify-center transition-colors border border-white/15"
                >
                  {copiedKey === 'sidebar-hex' ? (
                    <Check size={14} className="text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-2.5 flex items-center gap-2.5 bg-zinc-950/60 border-t border-white/[0.06]">
              <input
                type="color"
                aria-label="Native color picker"
                value={/^#[0-9A-F]{6}$/i.test(baseHex) ? baseHex : '#4F46E5'}
                onChange={(e) => updateFromHex(e.target.value)}
                className="w-8 h-8 border-0 bg-transparent rounded-lg cursor-pointer shrink-0 outline-none"
              />
              <input
                id="base-color-hex"
                type="text"
                aria-label="Hex color code"
                value={baseHex}
                onChange={(e) => updateFromHex(e.target.value)}
                maxLength={7}
                className="flex-1 min-w-0 bg-transparent border-0 p-0 text-sm font-mono tabular-nums font-bold text-white focus:ring-0 focus:outline-none uppercase"
                placeholder="#4F46E5"
              />
              <span className="text-[10px] font-mono tabular-nums text-zinc-500 shrink-0">
                {baseHsl.h}° {baseHsl.s}% {baseHsl.l}%
              </span>
            </div>
          </div>

          {/* Direct Tactile HSL Sliders */}
          <div className="space-y-3 p-3.5 rounded-xl bg-zinc-900/30 border border-white/[0.06]">
            {/* Hue */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="hsl-hue" className="font-semibold text-zinc-400 uppercase tracking-wider">
                  Hue
                </label>
                <span className="font-mono tabular-nums text-zinc-300 font-semibold">{baseHsl.h}°</span>
              </div>
              <input
                id="hsl-hue"
                type="range"
                min={0}
                max={360}
                value={baseHsl.h}
                onChange={(e) => updateFromHsl(Number(e.target.value), baseHsl.s, baseHsl.l)}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-white"
                style={{
                  background:
                    'linear-gradient(to right, #ef4444, #f59e0b, #10b981, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                }}
              />
            </div>

            {/* Saturation */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="hsl-sat" className="font-semibold text-zinc-400 uppercase tracking-wider">
                  Saturation
                </label>
                <span className="font-mono tabular-nums text-zinc-300 font-semibold">{baseHsl.s}%</span>
              </div>
              <input
                id="hsl-sat"
                type="range"
                min={0}
                max={100}
                value={baseHsl.s}
                onChange={(e) => updateFromHsl(baseHsl.h, Number(e.target.value), baseHsl.l)}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-white"
                style={{
                  background: `linear-gradient(to right, hsl(${baseHsl.h}, 0%, ${baseHsl.l}%), hsl(${baseHsl.h}, 100%, ${baseHsl.l}%))`,
                }}
              />
            </div>

            {/* Lightness */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="hsl-lit" className="font-semibold text-zinc-400 uppercase tracking-wider">
                  Lightness
                </label>
                <span className="font-mono tabular-nums text-zinc-300 font-semibold">{baseHsl.l}%</span>
              </div>
              <input
                id="hsl-lit"
                type="range"
                min={0}
                max={100}
                value={baseHsl.l}
                onChange={(e) => updateFromHsl(baseHsl.h, baseHsl.s, Number(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-white"
                style={{
                  background: `linear-gradient(to right, #000000, hsl(${baseHsl.h}, ${baseHsl.s}%, 50%), #ffffff)`,
                }}
              />
            </div>
          </div>

          {/* Quick Format Copy Chips */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                triggerCopy(`rgb(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b})`, 'quick-rgb')
              }
              className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-900 border border-white/[0.06] text-[11px] font-mono tabular-nums text-zinc-300 transition-colors"
            >
              <span className="truncate">
                {copiedKey === 'quick-rgb' ? 'Copied RGB' : `${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b}`}
              </span>
              {copiedKey === 'quick-rgb' ? (
                <Check size={12} className="text-emerald-400 shrink-0 ml-1" />
              ) : (
                <Copy size={12} className="text-zinc-500 shrink-0 ml-1" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                triggerCopy(`hsl(${baseHsl.h}, ${baseHsl.s}%, ${baseHsl.l}%)`, 'quick-hsl')
              }
              className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-900 border border-white/[0.06] text-[11px] font-mono tabular-nums text-zinc-300 transition-colors"
            >
              <span className="truncate">
                {copiedKey === 'quick-hsl' ? 'Copied HSL' : `${baseHsl.h}° ${baseHsl.s}% ${baseHsl.l}%`}
              </span>
              {copiedKey === 'quick-hsl' ? (
                <Check size={12} className="text-emerald-400 shrink-0 ml-1" />
              ) : (
                <Copy size={12} className="text-zinc-500 shrink-0 ml-1" />
              )}
            </button>
          </div>

          {/* Tailwind-Calibrated Presets */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">
              Curated Seeds
            </span>
            <div className="grid grid-cols-6 gap-1.5">
              {PRESET_SWATCHES.map((preset) => {
                const isSelected = baseHex.toUpperCase() === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => updateFromHex(preset.hex)}
                    title={`${preset.label} (${preset.hex})`}
                    aria-label={`Select ${preset.label} ${preset.hex}`}
                    className={`w-full aspect-square rounded-lg border transition-transform hover:scale-105 active:scale-95 ${
                      isSelected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-950 border-white/40'
                        : 'border-white/10'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <ToolSidebarFooter>
          <Button
            onClick={randomizeColor}
            variant="secondary"
            size="sm"
            className="w-full h-10 rounded-xl font-semibold text-xs justify-center"
          >
            <Shuffle size={14} className="mr-2" aria-hidden="true" />
            Generate New Palette
            <span className="ml-2 px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-400">
              Space
            </span>
          </Button>
        </ToolSidebarFooter>
      </ToolSidebar>

      {/* Main Stage */}
      <ToolStage
        side="right"
        className="order-1 md:order-2 flex-col items-stretch justify-start p-0 md:p-0 bg-[#09090b] min-w-0"
      >
        {/* Workspace Top Navigation */}
        <div className="h-14 px-5 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-[#09090b]/95 backdrop-blur-md">
          <SegmentedControl
            ariaLabel="Color tool modes"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { id: 'harmony', label: 'Palette Studio' },
              { id: 'tints-shades', label: 'Tailwind 50–950' },
              { id: 'contrast', label: 'WCAG Contrast' },
              { id: 'converter', label: 'Format Converter' },
            ]}
          />
          <span className="hidden lg:inline text-[11px] font-mono text-zinc-500 tabular-nums">
            {baseHex.toUpperCase()} · {baseHsl.h}° {baseHsl.s}% {baseHsl.l}%
          </span>
        </div>

        {/* Workspace Scroll Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 md:p-6 custom-scrollbar">
          {/* TAB 1: PALETTE STUDIO (Coolors-style Full-Height Columns + Live UI Strip) */}
          {activeTab === 'harmony' && (
            <div className="flex flex-col gap-4 h-full min-h-[500px]">
              {/* Sub-toolbar: Strategy & Export Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-48">
                    <Select
                      size="sm"
                      value={harmonyStrategy}
                      onChange={(val) => setHarmonyStrategy(val as HarmonyStrategy)}
                      options={[
                        { value: 'analogous-5', label: 'Designer UI (5 colors)' },
                        { value: 'monochromatic', label: 'Monochromatic (5)' },
                        { value: 'complementary', label: 'Complementary (5)' },
                        { value: 'triadic', label: 'Triadic (4 colors)' },
                        { value: 'split-complementary', label: 'Split Comp. (4)' },
                        { value: 'tetradic', label: 'Tetradic (4 colors)' },
                      ]}
                    />
                  </div>
                  <span className="hidden sm:inline text-[11px] text-zinc-500">
                    Click any hex to copy · Hover to lock
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    onClick={() => copyExport('css-vars', paletteExports.cssVars)}
                    variant="secondary"
                    size="sm"
                    className="h-9 text-xs rounded-lg"
                  >
                    {copiedExport === 'css-vars' ? (
                      <Check size={13} className="mr-1.5 text-emerald-400" />
                    ) : (
                      <Copy size={13} className="mr-1.5" />
                    )}
                    CSS Vars
                  </Button>
                  <Button
                    onClick={() => copyExport('tailwind', paletteExports.tailwind)}
                    variant="secondary"
                    size="sm"
                    className="h-9 text-xs rounded-lg"
                  >
                    {copiedExport === 'tailwind' ? (
                      <Check size={13} className="mr-1.5 text-emerald-400" />
                    ) : (
                      <Copy size={13} className="mr-1.5" />
                    )}
                    Tailwind
                  </Button>
                  <Button
                    onClick={downloadPaletteJson}
                    variant="secondary"
                    size="sm"
                    className="h-9 text-xs rounded-lg"
                  >
                    JSON
                  </Button>
                  <Button
                    onClick={downloadPaletteAsPng}
                    variant="primary"
                    size="sm"
                    className="h-9 text-xs rounded-lg"
                  >
                    <Download size={13} className="mr-1.5" />
                    Export PNG
                  </Button>
                </div>
              </div>

              {/* Interactive Full-Width Swatch Strip */}
              <div className="flex-1 min-h-[300px] rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col md:flex-row">
                {harmonyColors.map((color, idx) => {
                  const ink = getReadableInk(color.rgb);
                  const isLocked = Boolean(lockedIndices[idx]);
                  const ratioWhite = getContrastRatio(WHITE_RGB, color.rgb);
                  const ratioDark = getContrastRatio(ZINC_950_RGB, color.rgb);
                  const bestRatio = Math.max(ratioWhite, ratioDark);
                  const bestInkLabel = ratioWhite >= ratioDark ? 'W' : 'B';

                  return (
                    <div
                      key={idx}
                      className="group relative flex-1 min-w-0 min-h-[110px] md:min-h-0 flex flex-row md:flex-col justify-between p-4 md:p-5 transition-all duration-200 md:hover:flex-[1.15]"
                      style={{ backgroundColor: color.hex }}
                    >
                      {/* Top Action Row: Role + Lock + Set Base */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-bold uppercase tracking-widest opacity-80 truncate"
                          style={{ color: ink }}
                        >
                          {color.role}
                        </span>

                        <div className="flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => updateFromHex(color.hex)}
                            title="Use as base seed color"
                            aria-label={`Use ${color.hex} as base color`}
                            className="w-7 h-7 rounded-lg flex items-center justify-center backdrop-blur-sm transition-colors"
                            style={{
                              backgroundColor:
                                ink === '#FFFFFF' ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.45)',
                              color: ink,
                            }}
                          >
                            <Crosshair size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleLock(idx, color)}
                            title={isLocked ? 'Unlock swatch' : 'Lock swatch when shuffling'}
                            aria-label={isLocked ? `Unlock ${color.hex}` : `Lock ${color.hex}`}
                            className="w-7 h-7 rounded-lg flex items-center justify-center backdrop-blur-sm transition-colors"
                            style={{
                              backgroundColor: isLocked
                                ? ink === '#FFFFFF'
                                  ? 'rgba(255,255,255,0.28)'
                                  : 'rgba(9,9,11,0.25)'
                                : ink === '#FFFFFF'
                                  ? 'rgba(0,0,0,0.28)'
                                  : 'rgba(255,255,255,0.45)',
                              color: ink,
                            }}
                          >
                            {isLocked ? (
                              <Lock size={13} aria-hidden="true" />
                            ) : (
                              <Unlock size={13} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Persistent Lock Indicator if locked when not hovering */}
                      {isLocked && (
                        <div className="hidden md:flex group-hover:hidden items-center gap-1 self-start mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/25 backdrop-blur-sm" style={{ color: ink }}>
                          <Lock size={10} /> Locked
                        </div>
                      )}

                      {/* Bottom Metadata & 1-Click Copy */}
                      <div className="flex flex-col items-end md:items-start justify-end gap-1.5 mt-auto">
                        <button
                          type="button"
                          onClick={() => triggerCopy(color.hex, `col-hex-${idx}`)}
                          className="text-left group/copy focus-visible:outline-none rounded"
                          title={`Click to copy ${color.hex}`}
                        >
                          <span
                            className="text-base md:text-lg font-mono font-bold tabular-nums tracking-tight flex items-center gap-1.5"
                            style={{ color: ink }}
                          >
                            {copiedKey === `col-hex-${idx}` ? 'COPIED' : color.hex}
                            {copiedKey === `col-hex-${idx}` ? (
                              <Check size={14} aria-hidden="true" />
                            ) : (
                              <Copy
                                size={13}
                                className="opacity-0 group-hover/copy:opacity-80 transition-opacity"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                        </button>

                        <div
                          className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono tabular-nums opacity-80"
                          style={{ color: ink }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              triggerCopy(
                                `rgb(${color.rgb.r}, ${color.rgb.g}, ${color.rgb.b})`,
                                `col-rgb-${idx}`
                              )
                            }
                            className="hover:underline"
                          >
                            {copiedKey === `col-rgb-${idx}`
                              ? 'Copied RGB'
                              : `${color.rgb.r},${color.rgb.g},${color.rgb.b}`}
                          </button>
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase"
                            style={{
                              backgroundColor:
                                ink === '#FFFFFF' ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.45)',
                            }}
                            title={`Best WCAG text contrast (${bestInkLabel === 'W' ? 'White ink' : 'Dark ink'})`}
                          >
                            {bestRatio}:1 {bestRatio >= 4.5 ? 'AA' : 'LG'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Realtime UI Component Preview Strip */}
              <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold"
                    style={{
                      backgroundColor: `${primarySwatch.hex}22`,
                      border: `1px solid ${primarySwatch.hex}55`,
                      color: primarySwatch.hex,
                    }}
                  >
                    <Sparkles size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">Realtime UI Preview</span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: `${accentSwatch.hex}24`,
                          color: accentSwatch.hex,
                        }}
                      >
                        {harmonyStrategy.replace('-', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Inspect how your primary &amp; accent tokens behave on dark product surfaces.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border"
                    style={{
                      borderColor: `${primarySwatch.hex}40`,
                      backgroundColor: `${primarySwatch.hex}12`,
                      color: '#e4e4e7',
                    }}
                  >
                    Active Badge
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('contrast')}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-white/10 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 transition-colors"
                  >
                    Test Contrast
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCopy(primarySwatch.hex, 'ui-primary')}
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: primarySwatch.hex,
                      color: primaryInk,
                    }}
                  >
                    Primary CTA
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCopy(accentSwatch.hex, 'ui-accent')}
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: accentSwatch.hex,
                      color: accentInk,
                    }}
                  >
                    Accent Action
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WCAG CONTRAST CHECKER */}
          {activeTab === 'contrast' && (
            <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h3 className="text-base font-semibold text-white tracking-tight">
                    WCAG 2.1 Contrast Checker
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Verify foreground/background legibility or snap to AA compliance in one click.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!passAA_Normal && (
                    <Button
                      onClick={autoFixContrastAA}
                      variant="primary"
                      size="sm"
                      className="h-9 px-3.5 rounded-xl text-xs"
                    >
                      <Wand2 size={13} className="mr-1.5" aria-hidden="true" />
                      Auto-Fix AA
                    </Button>
                  )}
                  <Button
                    onClick={() => {
                      setContrastFg(contrastBg);
                      setContrastBg(contrastFg);
                    }}
                    variant="secondary"
                    size="sm"
                    className="h-9 px-3.5 rounded-xl text-xs"
                  >
                    <ArrowUpDown size={13} className="mr-1.5" aria-hidden="true" />
                    Swap Colors
                  </Button>
                </div>
              </div>

              {/* Quick Pick from Palette */}
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-zinc-900/40 border border-white/[0.06]">
                <span className="text-[11px] font-semibold text-zinc-400 mr-1">
                  Apply Base or Palette to Background:
                </span>
                {[baseHex, ...harmonyColors.map((c) => c.hex)]
                  .filter((v, i, arr) => arr.indexOf(v) === i)
                  .slice(0, 6)
                  .map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setContrastBg(hex)}
                      className="h-7 px-2 rounded-lg border border-white/10 flex items-center gap-1.5 text-[11px] font-mono text-zinc-200 hover:border-white/30 transition-colors bg-zinc-950"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/15"
                        style={{ backgroundColor: hex }}
                      />
                      {hex}
                    </button>
                  ))}
              </div>

              {/* Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="contrast-fg-hex"
                    className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block"
                  >
                    Foreground (Text)
                  </label>
                  <div className="flex items-center gap-3 bg-zinc-900/50 border border-white/[0.08] rounded-xl p-2.5">
                    <input
                      type="color"
                      aria-label="Foreground color picker"
                      value={contrastFg}
                      onChange={(e) => setContrastFg(e.target.value)}
                      className="w-8 h-8 border-0 bg-transparent rounded-lg cursor-pointer shrink-0 outline-none"
                    />
                    <input
                      id="contrast-fg-hex"
                      type="text"
                      value={contrastFg}
                      onChange={(e) => setContrastFg(e.target.value)}
                      maxLength={7}
                      className="w-full bg-transparent border-0 p-0 text-sm font-mono tabular-nums font-bold text-white focus:ring-0 focus:outline-none uppercase"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="contrast-bg-hex"
                    className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block"
                  >
                    Background Surface
                  </label>
                  <div className="flex items-center gap-3 bg-zinc-900/50 border border-white/[0.08] rounded-xl p-2.5">
                    <input
                      type="color"
                      aria-label="Background color picker"
                      value={contrastBg}
                      onChange={(e) => setContrastBg(e.target.value)}
                      className="w-8 h-8 border-0 bg-transparent rounded-lg cursor-pointer shrink-0 outline-none"
                    />
                    <input
                      id="contrast-bg-hex"
                      type="text"
                      value={contrastBg}
                      onChange={(e) => setContrastBg(e.target.value)}
                      maxLength={7}
                      className="w-full bg-transparent border-0 p-0 text-sm font-mono tabular-nums font-bold text-white focus:ring-0 focus:outline-none uppercase"
                    />
                  </div>
                </div>
              </div>

              {/* Score Card */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center bg-zinc-900/35 border border-white/[0.08] p-6 rounded-2xl">
                <div className="flex flex-col items-center justify-center text-center p-3 border-b lg:border-b-0 lg:border-r border-white/[0.06] lg:pr-6">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                    Contrast Ratio
                  </span>
                  <span className="text-5xl font-bold font-mono tabular-nums text-white tracking-tight mt-2">
                    {contrastRatio}:1
                  </span>
                  <div
                    className={`mt-3 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      contrastRatio >= 4.5
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : contrastRatio >= 3.0
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}
                  >
                    {contrastRatio >= 7.0
                      ? 'AAA Superior'
                      : contrastRatio >= 4.5
                        ? 'AA Accessible'
                        : contrastRatio >= 3.0
                          ? 'Large Text Only'
                          : 'Fails AA'}
                  </div>
                </div>

                <div className="lg:col-span-2 grid grid-cols-2 gap-3">
                  {[
                    { title: 'Normal Text (AA)', req: '4.5:1', pass: passAA_Normal },
                    { title: 'Large Text (AA)', req: '3.0:1', pass: passAA_Large },
                    { title: 'Normal Text (AAA)', req: '7.0:1', pass: passAAA_Normal },
                    { title: 'Large Text (AAA)', req: '4.5:1', pass: passAAA_Large },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="bg-zinc-950/60 border border-white/[0.06] p-3.5 rounded-xl flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-semibold text-white">{item.title}</h4>
                        <span className="text-[10px] text-zinc-500 font-mono">Min {item.req}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {item.pass ? (
                          <CheckCircle2 className="text-emerald-400" size={15} />
                        ) : (
                          <AlertCircle className="text-red-400" size={15} />
                        )}
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            item.pass ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {item.pass ? 'Pass' : 'Fail'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Preview Card */}
              <div
                className="p-7 rounded-2xl border border-white/[0.08] text-left transition-colors space-y-3"
                style={{ backgroundColor: contrastBg, color: contrastFg }}
              >
                <span className="text-[11px] font-mono uppercase tracking-widest opacity-75 block">
                  18pt Bold / 14pt Body Specimen
                </span>
                <h4 className="text-2xl font-bold tracking-tight">
                  Design systems require crisp contrast under every theme.
                </h4>
                <p className="text-sm leading-relaxed opacity-90 max-w-2xl">
                  Readable hierarchy ensures critical actions, labels, and body copy remain
                  effortless to scan across high-glare displays and accessibility viewports.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <span
                    className="text-xs font-semibold px-3.5 py-1.5 rounded-lg border"
                    style={{ borderColor: contrastFg }}
                  >
                    Outlined Button
                  </span>
                  <span
                    className="text-xs font-semibold px-3 py-1 rounded-full"
                    style={{
                      backgroundColor: contrastFg,
                      color: contrastBg,
                    }}
                  >
                    Inverted Badge
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TAILWIND 50–950 SHADE SCALE */}
          {activeTab === 'tints-shades' && (
            <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-white tracking-tight">
                    Tailwind 50–950 Shade Scale
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Perceptual 11-stop ramp generated from {baseHex.toUpperCase()} with live contrast scores. Click any stop to copy.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    onClick={() => copyExport('scale-css', scaleCssVars)}
                    variant="secondary"
                    size="sm"
                    className="h-9 text-xs rounded-lg"
                  >
                    {copiedExport === 'scale-css' ? (
                      <Check size={13} className="mr-1.5 text-emerald-400" />
                    ) : (
                      <Copy size={13} className="mr-1.5" />
                    )}
                    Copy CSS Vars
                  </Button>
                  <Button
                    onClick={() => copyExport('scale-tw', scaleTailwindTheme)}
                    variant="primary"
                    size="sm"
                    className="h-9 text-xs rounded-lg"
                  >
                    {copiedExport === 'scale-tw' ? (
                      <Check size={13} className="mr-1.5" />
                    ) : (
                      <Copy size={13} className="mr-1.5" />
                    )}
                    Copy @theme
                  </Button>
                </div>
              </div>

              {/* Horizontal Swatch Strip Overview */}
              <div className="grid grid-cols-11 h-24 rounded-2xl overflow-hidden border border-white/[0.08]">
                {tailwindScale.map((step) => {
                  const ink = getReadableInk(step.rgb);
                  return (
                    <button
                      key={step.stop}
                      type="button"
                      onClick={() => triggerCopy(step.hex, `strip-${step.stop}`)}
                      title={`Copy ${step.stop}: ${step.hex}`}
                      className="flex flex-col items-center justify-end pb-2.5 transition-transform hover:scale-[1.03] focus-visible:outline-none"
                      style={{ backgroundColor: step.hex, color: ink }}
                    >
                      <span className="text-[11px] font-bold font-mono tabular-nums">
                        {copiedKey === `strip-${step.stop}` ? '✓' : step.stop}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Detailed Table Rows */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {tailwindScale.map((step) => {
                  const ink = getReadableInk(step.rgb);
                  const bestTextRatio = Math.max(step.contrastWhite, step.contrastDark);
                  const inkChoice = step.contrastWhite >= step.contrastDark ? 'White' : 'Dark';

                  return (
                    <div
                      key={step.stop}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-zinc-900/40 border border-white/[0.06] hover:border-white/15 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => triggerCopy(step.hex, `row-${step.stop}`)}
                          className="w-12 h-10 rounded-lg border border-white/10 flex items-center justify-center font-mono text-xs font-bold shrink-0"
                          style={{ backgroundColor: step.hex, color: ink }}
                          title={`Copy ${step.hex}`}
                        >
                          {step.stop}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-white tabular-nums">
                              {step.hex}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">
                              L:{step.hsl.l}%
                            </span>
                          </div>
                          <span className="text-[10px] text-zinc-400">
                            {inkChoice} text {bestTextRatio}:1 ({bestTextRatio >= 4.5 ? 'AA' : 'Large'})
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateFromHex(step.hex)}
                          className="px-2 py-1 rounded-md text-[10px] font-medium bg-zinc-950 border border-white/[0.08] text-zinc-300 hover:text-white transition-colors"
                        >
                          Set Seed
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerCopy(step.hex, `row-${step.stop}`)}
                          aria-label={`Copy ${step.hex}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center bg-zinc-950 border border-white/[0.08] text-zinc-300 hover:text-white transition-colors"
                        >
                          {copiedKey === `row-${step.stop}` ? (
                            <Check size={13} className="text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: COLOR FORMAT CONVERTER */}
          {activeTab === 'converter' && (
            <div className="space-y-6 animate-fade-in max-w-2xl mx-auto">
              <div>
                <h3 className="text-base font-semibold text-white tracking-tight">
                  Format Converter
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Bi-directional conversion across HEX, RGB, HSL, and print-ready CMYK models.
                </p>
              </div>

              <div className="space-y-5 bg-zinc-900/35 border border-white/[0.08] p-6 rounded-2xl">
                {/* HEX Input */}
                <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-3">
                  <label
                    htmlFor="converter-hex"
                    className="text-xs font-semibold text-zinc-300 uppercase tracking-wider"
                  >
                    HEX Code
                  </label>
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <input
                      id="converter-hex"
                      type="text"
                      value={baseHex}
                      onChange={(e) => updateFromHex(e.target.value)}
                      className="flex-1 bg-zinc-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm font-mono tabular-nums font-bold text-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none transition-colors uppercase"
                    />
                    <Button
                      onClick={() => triggerCopy(baseHex.toUpperCase(), 'conv-hex')}
                      variant="secondary"
                      size="sm"
                      className="h-10 px-3 rounded-xl"
                    >
                      {copiedKey === 'conv-hex' ? (
                        <Check size={14} className="text-emerald-400" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </Button>
                  </div>
                </div>

                {/* RGB Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-3">
                  <span className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    RGB Channels
                  </span>
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-3 gap-2">
                      {(
                        [
                          { label: 'R', color: 'text-red-400', val: baseRgb.r, max: 255, fn: (n: number) => updateFromRgb(n, baseRgb.g, baseRgb.b) },
                          { label: 'G', color: 'text-emerald-400', val: baseRgb.g, max: 255, fn: (n: number) => updateFromRgb(baseRgb.r, n, baseRgb.b) },
                          { label: 'B', color: 'text-blue-400', val: baseRgb.b, max: 255, fn: (n: number) => updateFromRgb(baseRgb.r, baseRgb.g, n) },
                        ] as const
                      ).map((ch) => (
                        <div key={ch.label} className="relative">
                          <input
                            type="number"
                            aria-label={`${ch.label} channel`}
                            min={0}
                            max={ch.max}
                            value={ch.val}
                            onChange={(e) =>
                              ch.fn(Math.min(ch.max, Math.max(0, parseInt(e.target.value, 10) || 0)))
                            }
                            className="w-full bg-zinc-950 border border-white/10 rounded-xl pl-7 pr-2 py-2.5 text-sm font-mono tabular-nums font-bold text-white focus:border-indigo-500 outline-none"
                          />
                          <span className={`absolute left-2.5 top-3 text-[11px] font-bold ${ch.color}`}>
                            {ch.label}
                          </span>
                        </div>
                      ))}
                    </div>
                    <Button
                      onClick={() =>
                        triggerCopy(
                          `rgb(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b})`,
                          'conv-rgb'
                        )
                      }
                      variant="secondary"
                      size="sm"
                      className="h-10 px-3 rounded-xl shrink-0"
                    >
                      {copiedKey === 'conv-rgb' ? (
                        <Check size={14} className="text-emerald-400" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </Button>
                  </div>
                </div>

                {/* HSL Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-3">
                  <span className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    HSL Channels
                  </span>
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-3 gap-2">
                      {(
                        [
                          { label: 'H', val: baseHsl.h, max: 360, fn: (n: number) => updateFromHsl(n, baseHsl.s, baseHsl.l) },
                          { label: 'S', val: baseHsl.s, max: 100, fn: (n: number) => updateFromHsl(baseHsl.h, n, baseHsl.l) },
                          { label: 'L', val: baseHsl.l, max: 100, fn: (n: number) => updateFromHsl(baseHsl.h, baseHsl.s, n) },
                        ] as const
                      ).map((ch) => (
                        <div key={ch.label} className="relative">
                          <input
                            type="number"
                            aria-label={`${ch.label} channel`}
                            min={0}
                            max={ch.max}
                            value={ch.val}
                            onChange={(e) =>
                              ch.fn(Math.min(ch.max, Math.max(0, parseInt(e.target.value, 10) || 0)))
                            }
                            className="w-full bg-zinc-950 border border-white/10 rounded-xl pl-7 pr-2 py-2.5 text-sm font-mono tabular-nums font-bold text-white focus:border-indigo-500 outline-none"
                          />
                          <span className="absolute left-2.5 top-3 text-[11px] font-bold text-zinc-400">
                            {ch.label}
                          </span>
                        </div>
                      ))}
                    </div>
                    <Button
                      onClick={() =>
                        triggerCopy(
                          `hsl(${baseHsl.h}, ${baseHsl.s}%, ${baseHsl.l}%)`,
                          'conv-hsl'
                        )
                      }
                      variant="secondary"
                      size="sm"
                      className="h-10 px-3 rounded-xl shrink-0"
                    >
                      {copiedKey === 'conv-hsl' ? (
                        <Check size={14} className="text-emerald-400" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </Button>
                  </div>
                </div>

                {/* CMYK Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-3">
                  <span className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    CMYK (Print)
                  </span>
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { label: 'C', color: 'text-cyan-400', val: cmykC, key: 'c' },
                          { label: 'M', color: 'text-pink-400', val: cmykM, key: 'm' },
                          { label: 'Y', color: 'text-yellow-400', val: cmykY, key: 'y' },
                          { label: 'K', color: 'text-zinc-400', val: cmykK, key: 'k' },
                        ] as const
                      ).map((ch) => (
                        <div key={ch.label} className="relative">
                          <input
                            type="number"
                            aria-label={`${ch.label} channel`}
                            min={0}
                            max={100}
                            value={ch.val}
                            onChange={(e) =>
                              handleCmykChange(ch.key, parseInt(e.target.value, 10) || 0)
                            }
                            className="w-full bg-zinc-950 border border-white/10 rounded-xl pl-6 pr-1.5 py-2.5 text-xs font-mono tabular-nums font-bold text-white focus:border-indigo-500 outline-none"
                          />
                          <span className={`absolute left-2 top-3 text-[11px] font-bold ${ch.color}`}>
                            {ch.label}
                          </span>
                        </div>
                      ))}
                    </div>
                    <Button
                      onClick={() =>
                        triggerCopy(
                          `cmyk(${cmykC}%, ${cmykM}%, ${cmykY}%, ${cmykK}%)`,
                          'conv-cmyk'
                        )
                      }
                      variant="secondary"
                      size="sm"
                      className="h-10 px-3 rounded-xl shrink-0"
                    >
                      {copiedKey === 'conv-cmyk' ? (
                        <Check size={14} className="text-emerald-400" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </ToolStage>
    </ToolWorkspace>
  );
};
