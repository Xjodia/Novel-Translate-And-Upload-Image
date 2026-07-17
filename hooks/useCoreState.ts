
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { StoryInfo, FileItem, ModelQuota, BatchLimits, RatioLimits, CreativeState, SinoVietnameseState, FixErrorState } from '../types';
import { DEFAULT_PROMPT, MODEL_CONFIGS } from '../constants';
import { loadFromStorage, saveToStorage, clearDatabase } from '../utils/storage';
import { quotaManager } from '../utils/quotaManager';
import { base64ToFile, fileToBase64 } from '../utils/fileHelpers';

const STORAGE_KEY = 'current_session_v1';

export const initialStoryInfo: StoryInfo = { 
    title: '', author: '', languages: ['Tiếng Trung'], genres: ['Tiên Hiệp'], 
    mcPersonality: [], worldSetting: [], sectFlow: [], contextNotes: '', summary: '', additionalRules: '',
    enableTitleFormatting: true, enableAutoFormat: true, tagFormat: 'auto'
};

export const initialCreativeState: CreativeState = {
    prompt: '',
    chapters: [],
    summary: '',
    suggestions: [],
    isGenerating: false,
    isSummarizing: false,
    targetChapters: 10,
    totalTargetChapters: 200,
    customNextPrompt: '',
};

export const initialSinoVietnameseState: SinoVietnameseState = {
    unfixedList: '',
    fixedList: ''
};

export const initialFixErrorState: FixErrorState = {
    prompt: '',
    imageBase64: null
};

export const useCoreState = (addToast: (msg: string, type: 'success'|'error'|'info' | 'warning') => void) => {
    const [files, setFiles] = useState<FileItem[]>([]);
    const [storyInfo, setStoryInfo] = useState<StoryInfo>(initialStoryInfo);
    const [creativeState, setCreativeState] = useState<CreativeState>(initialCreativeState);
    const [sinoVietnameseState, setSinoVietnameseState] = useState<SinoVietnameseState>(initialSinoVietnameseState);
    const [fixErrorState, setFixErrorState] = useState<FixErrorState>(initialFixErrorState);
    const [promptTemplate, setPromptTemplate] = useState<string>(DEFAULT_PROMPT);
    const [systemInstruction, setSystemInstruction] = useState<string>('');
    const [additionalDictionary, setAdditionalDictionary] = useState<string>('');
    const [coverImage, setCoverImage] = useState<File | null>(null);
    const [autoSaveInterval, setAutoSaveInterval] = useState<number>(2);
    const [enabledModels, setEnabledModels] = useState<string[]>(MODEL_CONFIGS.map(m => m.id));
    const [modelConfigs, setModelConfigs] = useState<ModelQuota[]>(MODEL_CONFIGS);
    
    // NEW: Real-time Usage Stats
    const [modelUsages, setModelUsages] = useState(quotaManager.getUsageSnapshot());

    // Limits - AGGRESSIVE BATCHING DEFAULTS (Tuned for Stability)
    const [batchLimits, setBatchLimits] = useState<BatchLimits>({
        // Latin (Vietnamese/Convert): Safer limit to avoid timeouts/output cuts
        latin: { v35: 5, v3: 15, v31: 15, v25: 6, maxTotalChars: 100000 },
        // Raw/Complex: Conservative due to token density
        complex: { v35: 5, v3: 15, v31: 15, v25: 6, maxTotalChars: 50000 }
    });
    
    // UPDATED RATIO LIMITS
    const [ratioLimits, setRatioLimits] = useState<RatioLimits>({
        vn: { min: 0.7, max: 1.4 },   // Việt/Convert
        en: { min: 0.7, max: 1.4 },   // Anh/Phương Tây
        krjp: { min: 0.7, max: 3.5 }, // Korea/Japan
        cn: { min: 2.7, max: 4.4 }    // China (Raw)
    });

    const [concurrency, setConcurrency] = useState<number | 'auto'>('auto');
    const [isResetting, setIsResetting] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const lastSavedRef = useRef<Date | null>(null);
    const [isAutoSaving, setIsAutoSaving] = useState(false);
    const [loadError, setLoadError] = useState(false); // NEW: Track load failure
    const isResettingRef = useRef(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const isLoadedRef = useRef(false); // NEW: Prevent saving before load
    const isStateSyncedRef = useRef(false); // NEW: Prevent saving stale state before React commits
    const isSyncFailedRef = useRef(false); // NEW: Prevent overwriting state if save failed
    const hasUnsavedChangesRef = useRef(false);
    
    // Subscribe to QuotaManager updates
    useEffect(() => {
        const unsubscribe = quotaManager.subscribe(() => {
            setModelUsages(quotaManager.getUsageSnapshot());
        });
        return unsubscribe;
    }, []);

    // Custom setters to update stateRef immediately
    const setFilesSafe = useCallback((action: React.SetStateAction<FileItem[]>) => {
        const next = typeof action === 'function' ? (action as (prevState: FileItem[]) => FileItem[])(stateRef.current.files) : action;
        stateRef.current.files = next;
        setFiles(next);
    }, []);

    const setStoryInfoSafe = useCallback((action: React.SetStateAction<StoryInfo>) => {
        const next = typeof action === 'function' ? (action as (prevState: StoryInfo) => StoryInfo)(stateRef.current.storyInfo) : action;
        stateRef.current.storyInfo = next;
        setStoryInfo(next);
    }, []);

    const setPromptTemplateSafe = useCallback((action: React.SetStateAction<string>) => {
        const next = typeof action === 'function' ? (action as (prevState: string) => string)(stateRef.current.promptTemplate) : action;
        stateRef.current.promptTemplate = next;
        setPromptTemplate(next);
    }, []);

    const setSystemInstructionSafe = useCallback((action: React.SetStateAction<string>) => {
        const next = typeof action === 'function' ? (action as (prevState: string) => string)(stateRef.current.systemInstruction) : action;
        stateRef.current.systemInstruction = next;
        setSystemInstruction(next);
    }, []);

    const setAdditionalDictionarySafe = useCallback((action: React.SetStateAction<string>) => {
        const next = typeof action === 'function' ? (action as (prevState: string) => string)(stateRef.current.additionalDictionary) : action;
        stateRef.current.additionalDictionary = next;
        setAdditionalDictionary(next);
    }, []);

    const setCoverImageSafe = useCallback((action: React.SetStateAction<File | null>) => {
        const next = typeof action === 'function' ? (action as (prevState: File | null) => File | null)(stateRef.current.coverImage) : action;
        stateRef.current.coverImage = next;
        setCoverImage(next);
    }, []);

    const setEnabledModelsSafe = useCallback((action: React.SetStateAction<string[]>) => {
        const next = typeof action === 'function' ? (action as (prevState: string[]) => string[])(stateRef.current.enabledModels) : action;
        stateRef.current.enabledModels = next;
        setEnabledModels(next);
    }, []);

    const setBatchLimitsSafe = useCallback((action: React.SetStateAction<BatchLimits>) => {
        const next = typeof action === 'function' ? (action as (prevState: BatchLimits) => BatchLimits)(stateRef.current.batchLimits) : action;
        stateRef.current.batchLimits = next;
        setBatchLimits(next);
    }, []);

    const setRatioLimitsSafe = useCallback((action: React.SetStateAction<RatioLimits>) => {
        const next = typeof action === 'function' ? (action as (prevState: RatioLimits) => RatioLimits)(stateRef.current.ratioLimits) : action;
        stateRef.current.ratioLimits = next;
        setRatioLimits(next);
    }, []);

    const setConcurrencySafe = useCallback((action: React.SetStateAction<number | 'auto'>) => {
        const next = typeof action === 'function' ? (action as (prevState: number | 'auto') => number | 'auto')(stateRef.current.concurrency) : action;
        stateRef.current.concurrency = next;
        setConcurrency(next);
    }, []);

    const setAutoSaveIntervalSafe = useCallback((action: React.SetStateAction<number>) => {
        const next = typeof action === 'function' ? (action as (prevState: number) => number)(stateRef.current.autoSaveInterval) : action;
        stateRef.current.autoSaveInterval = next;
        setAutoSaveInterval(next);
    }, []);

    const setCreativeStateSafe = useCallback((action: React.SetStateAction<CreativeState>) => {
        const next = typeof action === 'function' ? (action as (prevState: CreativeState) => CreativeState)(stateRef.current.creativeState) : action;
        stateRef.current.creativeState = next;
        setCreativeState(next);
    }, []);

    const setSinoVietnameseStateSafe = useCallback((action: React.SetStateAction<SinoVietnameseState>) => {
        const next = typeof action === 'function' ? (action as (prevState: SinoVietnameseState) => SinoVietnameseState)(stateRef.current.sinoVietnameseState) : action;
        stateRef.current.sinoVietnameseState = next;
        setSinoVietnameseState(next);
    }, []);

    const setFixErrorStateSafe = useCallback((action: React.SetStateAction<FixErrorState>) => {
        const next = typeof action === 'function' ? (action as (prevState: FixErrorState) => FixErrorState)(stateRef.current.fixErrorState) : action;
        stateRef.current.fixErrorState = next;
        setFixErrorState(next);
    }, []);

    const setModelConfigsSafe = useCallback((action: React.SetStateAction<ModelQuota[]>) => {
        const next = typeof action === 'function' ? (action as (prevState: ModelQuota[]) => ModelQuota[])(stateRef.current.modelConfigs) : action;
        stateRef.current.modelConfigs = next;
        setModelConfigs(next);
    }, []);

    // Ref for saving to avoid stale closures in timeouts
    const stateRef = useRef({ files, promptTemplate, systemInstruction, storyInfo, creativeState, sinoVietnameseState, fixErrorState, additionalDictionary, autoSaveInterval, enabledModels, modelConfigs, batchLimits, ratioLimits, coverImage, concurrency });
    
    // We no longer use a useEffect to sync stateRef.current.
    // The safe setters update stateRef.current immediately, preventing race conditions
    // where useEffect from an older render overwrites newer state.

    const loadData = useCallback(async () => {
        if (isSyncFailedRef.current) {
            console.warn("Skipping loadData because local state has unsaved changes (sync failed).");
            return;
        }
        try {
            const data = await loadFromStorage(STORAGE_KEY);
            if (data) {
                if (data.files) setFilesSafe(data.files);
                if (data.promptTemplate) setPromptTemplateSafe(data.promptTemplate);
                if (data.systemInstruction) setSystemInstructionSafe(data.systemInstruction);
                if (data.storyInfo) setStoryInfoSafe({ ...initialStoryInfo, ...data.storyInfo });
                if (data.creativeState) setCreativeStateSafe({ ...initialCreativeState, ...data.creativeState });
                if (data.sinoVietnameseState) setSinoVietnameseStateSafe({ ...initialSinoVietnameseState, ...data.sinoVietnameseState });
                if (data.fixErrorState) setFixErrorStateSafe({ ...initialFixErrorState, ...data.fixErrorState });
                if (data.additionalDictionary) setAdditionalDictionarySafe(data.additionalDictionary);
                if (data.autoSaveInterval) setAutoSaveIntervalSafe(data.autoSaveInterval);
                if (data.concurrency) setConcurrencySafe(data.concurrency);
                
                if (data.enabledModels) {
                    const validModels = data.enabledModels.filter((id: string) => MODEL_CONFIGS.some(m => m.id === id));
                    if (!validModels.includes('gemini-3.1-flash-lite')) validModels.push('gemini-3.1-flash-lite');
                    if (!validModels.includes('gemini-3.5-flash')) validModels.push('gemini-3.5-flash');
                    setEnabledModelsSafe(validModels);
                    quotaManager.setEnabledModels(validModels);
                } else {
                    quotaManager.setEnabledModels(MODEL_CONFIGS.map(m => m.id));
                }

                if (data.batchLimits) {
                    const bl = { ...data.batchLimits };
                    if (bl.latin) {
                        if (bl.latin.v31 === undefined) bl.latin.v31 = 15;
                        if (bl.latin.v35 === undefined || bl.latin.v35 === 10) bl.latin.v35 = 5;
                    }
                    if (bl.complex) {
                        if (bl.complex.v31 === undefined) bl.complex.v31 = 15;
                        if (bl.complex.v35 === undefined || bl.complex.v35 === 10) bl.complex.v35 = 5;
                    }
                    
                    // We removed the forced overwrite logic so custom values (1-100) are preserved
                    
                    setBatchLimitsSafe(bl);
                }
                if (data.ratioLimits) setRatioLimitsSafe(data.ratioLimits);
                if (data.coverImageBase64) {
                     try { setCoverImageSafe(base64ToFile(data.coverImageBase64, "restored_cover.png")); } catch { /* ignore */ }
                } else if (data.coverImage && data.coverImage instanceof Blob) {
                     setCoverImageSafe(data.coverImage as File);
                }
                if (data.lastSaved) {
                    const savedDate = new Date(data.lastSaved);
                    setLastSaved(savedDate);
                    lastSavedRef.current = savedDate;
                    try { localStorage.setItem('app_global_last_saved', savedDate.getTime().toString()); } catch {}
                } else {
                    try { localStorage.removeItem('app_global_last_saved'); } catch {}
                }
                
                // Sync quota manager
                quotaManager.updateConfigs(MODEL_CONFIGS);
                
                // Update initial usages
                setModelUsages(quotaManager.getUsageSnapshot());
            } else {
                // DB is empty. Clear localStorage to prevent stale tab detection from blocking the first save.
                try { localStorage.removeItem('app_global_last_saved'); } catch {}
            }
            // Mark as loaded ONLY if we successfully finished the load process
            isStateSyncedRef.current = true; // State is synced immediately because we use Safe setters
            isLoadedRef.current = true;
            setIsLoaded(true);
        } catch (err) { 
            console.error("Restore failed (Database Locked or Error):", err); 
            setLoadError(true);
            setIsLoaded(true); // Still mark as loaded so UI can show error
            addToast("Lỗi kết nối bộ nhớ! Dữ liệu cũ có thể bị tạm khóa. Vui lòng tải lại trang hoặc đổi trình duyệt.", "error");
        }
    }, [addToast, setAdditionalDictionarySafe, setAutoSaveIntervalSafe, setBatchLimitsSafe, setCoverImageSafe, setEnabledModelsSafe, setFilesSafe, setPromptTemplateSafe, setRatioLimitsSafe, setStoryInfoSafe, setCreativeStateSafe, setSinoVietnameseStateSafe, setFixErrorStateSafe, setConcurrencySafe]);

    // Load from storage
    useEffect(() => {
        if (navigator.storage && navigator.storage.persist) { 
            navigator.storage.persist().then(granted => {
                if (!granted) console.warn("Storage persistence denied. Data may be cleared by browser.");
            }); 
        }
        loadData();
    }, [loadData]);  

    // Real-time Sync (BroadcastChannel)
    const tabIdRef = useRef(Math.random().toString(36).substring(2, 15));
    
    useEffect(() => {
        const channel = new BroadcastChannel('app_sync_channel');
        channel.onmessage = (event) => {
            if (event.data && event.data.type === 'RELOAD_DATA' && event.data.tabId !== tabIdRef.current) {
                console.log("Received sync event from another tab. Reloading data...");
                loadData();
            }
        };
        return () => channel.close();
    }, [loadData]);

    // Sync enabled models to QuotaManager whenever changed
    useEffect(() => { quotaManager.setEnabledModels(enabledModels); }, [enabledModels]);

    const isSavingRef = useRef(false);
    const pendingSaveRef = useRef(false);
    const pendingForceRef = useRef(false);

    const saveSession = useCallback(async (force: boolean = false, overrideStale: boolean = false): Promise<boolean> => {
        if (isResettingRef.current || !isLoadedRef.current || loadError || !isStateSyncedRef.current) {
            console.warn("saveSession aborted:", { isResetting: isResettingRef.current, isLoaded: isLoadedRef.current, loadError, isStateSynced: isStateSyncedRef.current });
            return false;
        }
        
        if (isSavingRef.current) {
            pendingSaveRef.current = true;
            if (force) pendingForceRef.current = true;
            return true; // Consider it a success if it's successfully queued
        }
        
        isSavingRef.current = true;
        hasUnsavedChangesRef.current = false;
        const isForced = force || pendingForceRef.current;
        pendingForceRef.current = false;
        
        try {
            // Synchronous stale check using localStorage
            const localLastSaved = lastSavedRef.current ? lastSavedRef.current.getTime() : 0;
            let globalLastSavedStr = null;
            try { globalLastSavedStr = localStorage.getItem('app_global_last_saved'); } catch {}
            const globalLastSaved = globalLastSavedStr ? parseInt(globalLastSavedStr, 10) : 0;
            
            // CRITICAL: Never overwrite newer data with stale data, even if forced (e.g., on tab close)
            if (!overrideStale && globalLastSaved > localLastSaved) {
                console.warn("Stale tab detected via localStorage. Aborting save to prevent data loss.");
                if (!isForced) await loadData(); // Auto-reload only if not forcing (like page hide)
                return false;
            }
            
            setIsAutoSaving(true);
            
            if (!isForced && !overrideStale) {
                // Safe Save: Double check with DB just in case localStorage was cleared
                const currentDbData = await loadFromStorage(STORAGE_KEY);
                if (currentDbData && currentDbData.lastSaved) {
                    const dbLastSaved = new Date(currentDbData.lastSaved).getTime();
                    if (dbLastSaved > localLastSaved) {
                        console.warn("Found newer data in DB. Aborting save and reloading...");
                        await loadData();
                        return false;
                    }
                }
            }

            const newLastSaved = new Date();
            const dataToSave: any = { ...stateRef.current, lastSaved: newLastSaved.toISOString() };
            
            // Convert coverImage to base64 for safe storage (prevents DataCloneError in some browsers)
            if (dataToSave.coverImage instanceof File) {
                try {
                    dataToSave.coverImageBase64 = await fileToBase64(dataToSave.coverImage);
                    delete dataToSave.coverImage;
                } catch (e) {
                    console.error("Failed to convert coverImage to base64", e);
                }
            }
            
            await saveToStorage(STORAGE_KEY, dataToSave);
            
            isSyncFailedRef.current = false;
            setLastSaved(newLastSaved);
            lastSavedRef.current = newLastSaved;
            
            try {
                localStorage.setItem('app_global_last_saved', newLastSaved.getTime().toString());
            } catch (e) {
                console.warn("Failed to save to localStorage, stale tab detection might be degraded:", e);
            }
            
            // Broadcast to other tabs
            const channel = new BroadcastChannel('app_sync_channel');
            channel.postMessage({ type: 'RELOAD_DATA', tabId: tabIdRef.current });
            channel.close();
            return true;
        } catch (e: any) { 
            console.error("Auto-save failed:", e); 
            isSyncFailedRef.current = true;
            hasUnsavedChangesRef.current = true;
            if (e.name === 'QuotaExceededError') {
                addToast("Bộ nhớ trình duyệt đã đầy! Hãy xóa bớt file hoặc backup.", "error");
            } else {
                // Show a generic error for other failures if forced (like during restore)
                if (isForced) addToast(`Lỗi lưu dữ liệu: ${e.message || 'Không xác định'}`, "error");
            }
            return false;
        } 
        finally { 
            setIsAutoSaving(false); 
            isSavingRef.current = false;
            if (pendingSaveRef.current) {
                pendingSaveRef.current = false;
                // Use setTimeout to avoid deep recursion
                setTimeout(() => saveSession(pendingForceRef.current), 0);
            }
        }
    }, [addToast, loadError, loadData]);

    // Track changes
    useEffect(() => {
        if (isLoadedRef.current) {
            hasUnsavedChangesRef.current = true;
        }
    }, [files, storyInfo, creativeState, sinoVietnameseState, fixErrorState, promptTemplate, systemInstruction, additionalDictionary, enabledModels, batchLimits, ratioLimits, concurrency, autoSaveInterval, modelConfigs, coverImage]);

    // --- PERIODIC AUTO SAVE ---
    useEffect(() => {
        const intervalMs = (autoSaveInterval || 2) * 60 * 1000; // Default 2 minutes
        const handler = setInterval(() => {
            if (hasUnsavedChangesRef.current) {
                saveSession();
            }
        }, Math.max(10000, intervalMs)); // Minimum 10 seconds
        return () => clearInterval(handler);
    }, [autoSaveInterval, saveSession]);

    // --- AGGRESSIVE SAVE LISTENERS (Fix Cốc Cốc/Background Tabs) ---
    useEffect(() => {
        const handleVisibilityChange = () => {
            // When user switches tabs or minimizes, save IMMEDIATELY
            if (document.visibilityState === 'hidden') {
                console.log("App hidden: Triggering forced save...");
                saveSession(true);
            }
        };

        const handlePageHide = () => {
            // Last chance to save before page unload/freeze
            saveSession(true);
        };

        // Listen for visibility change (Tab switch) and Page Hide (Close/Refresh)
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('pagehide', handlePageHide);
        window.addEventListener('blur', handleVisibilityChange); // Also trigger on window blur

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('pagehide', handlePageHide);
            window.removeEventListener('blur', handleVisibilityChange);
        };
    }, [saveSession]);

    const performSoftReset = async () => {
        setIsResetting(true);
        isResettingRef.current = true;
        await new Promise(r => setTimeout(r, 50));
        try {
            await clearDatabase();
            try { localStorage.clear(); } catch {}
            quotaManager.reset();
            setFilesSafe([]);
            setStoryInfoSafe(initialStoryInfo);
            setCreativeStateSafe(initialCreativeState);
            setSinoVietnameseStateSafe(initialSinoVietnameseState);
            setFixErrorStateSafe(initialFixErrorState);
            setPromptTemplateSafe(DEFAULT_PROMPT);
            setAdditionalDictionarySafe('');
            setCoverImageSafe(null);
            setEnabledModelsSafe(MODEL_CONFIGS.map(m => m.id));
            setModelUsages(quotaManager.getUsageSnapshot()); // Reset usage UI
            setBatchLimitsSafe({
                latin: { v35: 5, v3: 15, v31: 15, v25: 6, maxTotalChars: 100000 },
                complex: { v35: 5, v3: 15, v31: 15, v25: 6, maxTotalChars: 50000 }
            });
            // Reset ratio limits to new defaults
            setRatioLimitsSafe({
                vn: { min: 0.7, max: 1.4 },
                en: { min: 0.7, max: 1.4 },
                krjp: { min: 0.7, max: 3.5 },
                cn: { min: 2.7, max: 4.4 }
            });
            setConcurrencySafe('auto');
            addToast("Đã Reset toàn bộ dữ liệu!", "success");
        } catch {
            addToast("Lỗi khi reset, vui lòng tải lại trang.", "error");
        } finally {
            isResettingRef.current = false;
            setIsResetting(false);
        }
    };

    return {
        files, setFiles: setFilesSafe,
        storyInfo, setStoryInfo: setStoryInfoSafe,
        creativeState, setCreativeState: setCreativeStateSafe,
        sinoVietnameseState, setSinoVietnameseState: setSinoVietnameseStateSafe,
        fixErrorState, setFixErrorState: setFixErrorStateSafe,
        promptTemplate, setPromptTemplate: setPromptTemplateSafe,
        systemInstruction, setSystemInstruction: setSystemInstructionSafe,
        additionalDictionary, setAdditionalDictionary: setAdditionalDictionarySafe,
        coverImage, setCoverImage: setCoverImageSafe,
        autoSaveInterval, setAutoSaveInterval: setAutoSaveIntervalSafe,
        enabledModels, setEnabledModels: setEnabledModelsSafe,
        modelConfigs, setModelConfigs: setModelConfigsSafe,
        batchLimits, setBatchLimits: setBatchLimitsSafe,
        ratioLimits, setRatioLimits: setRatioLimitsSafe,
        concurrency, setConcurrency: setConcurrencySafe,
        isResetting, performSoftReset,
        isAutoSaving, lastSaved, saveSession,
        isLoaded, // EXPORTED HERE
        loadError, // EXPORTED HERE
        modelUsages, // EXPORTED HERE
        stateRef
    };
};
