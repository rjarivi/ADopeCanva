const RECENT_TOOLS_KEY = 'adopecanva_recent_tools';
const MAX_RECENT = 6;

export function getRecentToolIds(): string[] {
    try {
        const raw = localStorage.getItem(RECENT_TOOLS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
        return [];
    }
}

export function recordRecentTool(toolId: string): string[] {
    const current = getRecentToolIds().filter(id => id !== toolId);
    const updated = [toolId, ...current].slice(0, MAX_RECENT);
    try {
        localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(updated));
    } catch {
        // Ignore storage quota or private-mode restrictions
    }
    return updated;
}
