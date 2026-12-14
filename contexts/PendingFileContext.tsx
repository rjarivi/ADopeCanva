import React, { createContext, useContext, useRef, useCallback } from 'react';
import type { FileData } from '../types';

interface PendingFileContextValue {
    setPendingFile: (file: FileData | null) => void;
    consumePendingFile: () => FileData | null;
}

const PendingFileContext = createContext<PendingFileContextValue>({
    setPendingFile: () => {},
    consumePendingFile: () => null,
});

export const PendingFileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const pendingRef = useRef<FileData | null>(null);

    const setPendingFile = useCallback((file: FileData | null) => {
        pendingRef.current = file;
    }, []);

    const consumePendingFile = useCallback(() => {
        const file = pendingRef.current;
        pendingRef.current = null;
        return file;
    }, []);

    return (
        <PendingFileContext.Provider value={{ setPendingFile, consumePendingFile }}>
            {children}
        </PendingFileContext.Provider>
    );
};

export function usePendingFile() {
    return useContext(PendingFileContext);
}
