const FAVORITES_KEY = 'adopecanva_favorites';
const RECENTS_KEY = 'adopecanva_recents';
const TRACK_RECENTS_KEY = 'adopecanva_track_recents';
const WIDE_TOOLS_KEY = 'adopecanva_wide_tools';
const MAX_RECENTS = 6;
export const PREFS_EVENT = 'adopecanva:prefs-changed';

function readList(key: string): string[] {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
        return [];
    }
}

function writeList(key: string, items: string[]): void {
    try {
        localStorage.setItem(key, JSON.stringify(items));
        window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    } catch {
        /* ignore storage quota / private mode errors */
    }
}

export function getFavorites(): string[] {
    return readList(FAVORITES_KEY);
}

export function isFavorite(toolId: string): boolean {
    return readList(FAVORITES_KEY).includes(toolId);
}

export function toggleFavorite(toolId: string): string[] {
    const current = readList(FAVORITES_KEY);
    const next = current.includes(toolId)
        ? current.filter((id) => id !== toolId)
        : [toolId, ...current];
    writeList(FAVORITES_KEY, next);
    return next;
}

export function clearFavorites(): void {
    try {
        localStorage.removeItem(FAVORITES_KEY);
        window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    } catch {
        /* ignore */
    }
}

export function getTrackRecents(): boolean {
    try {
        return localStorage.getItem(TRACK_RECENTS_KEY) !== '0';
    } catch {
        return true;
    }
}

export function setTrackRecents(enabled: boolean): void {
    try {
        localStorage.setItem(TRACK_RECENTS_KEY, enabled ? '1' : '0');
        if (!enabled) localStorage.removeItem(RECENTS_KEY);
        window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    } catch {
        /* ignore */
    }
}

export function getRecentTools(): string[] {
    if (!getTrackRecents()) return [];
    return readList(RECENTS_KEY);
}

export function recordRecentTool(toolId: string): void {
    if (!getTrackRecents()) return;
    const current = readList(RECENTS_KEY).filter((id) => id !== toolId);
    const next = [toolId, ...current].slice(0, MAX_RECENTS);
    writeList(RECENTS_KEY, next);
}

export function clearRecents(): void {
    try {
        localStorage.removeItem(RECENTS_KEY);
        window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    } catch {
        /* ignore */
    }
}

export function getWideTools(): boolean {
    try {
        return localStorage.getItem(WIDE_TOOLS_KEY) !== '0';
    } catch {
        return true;
    }
}

export function setWideTools(enabled: boolean): void {
    try {
        localStorage.setItem(WIDE_TOOLS_KEY, enabled ? '1' : '0');
        window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    } catch {
        /* ignore */
    }
}

export function getLocalStorageBytes(): number {
    try {
        let total = 0;
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k) continue;
            const v = localStorage.getItem(k) ?? '';
            total += (k.length + v.length) * 2;
        }
        return total;
    } catch {
        return 0;
    }
}

export function clearLocalPrefs(): void {
    try {
        localStorage.removeItem(FAVORITES_KEY);
        localStorage.removeItem(RECENTS_KEY);
        window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    } catch {
        /* ignore */
    }
}

export function eraseAllLocalData(): void {
    try {
        localStorage.clear();
        window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    } catch {
        /* ignore */
    }
}
