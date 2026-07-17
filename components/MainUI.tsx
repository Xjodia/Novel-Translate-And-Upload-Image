
import React, { useState, useMemo } from 'react';
import { 
    LayoutDashboard, BookOpen, PenTool,
    Plus, Clipboard, CheckSquare, ArrowRight, Check, Search, Sparkles, Loader2,
    Hammer, ListFilter, Eraser, RefreshCw, Trash2, FileDown, FileArchive,
    FileText, Play, Book, Zap, Wand2, Layers, Split,
    ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Save, Upload, RotateCcw, ImagePlus, ImageOff, X
} from 'lucide-react';
import { Header } from './Header';
import { DashboardPage } from './DashboardPage';
import { KnowledgePage } from './KnowledgePage';
import { WorkspacePage } from './WorkspacePage';
import { TitleNormalizationPage } from './TitleNormalizationPage';
import { CreativePage } from './CreativePage';
import { SinoVietnameseFixerPage } from './SinoVietnameseFixerPage';
import { GlobalReplaceModal } from './GlobalReplaceModal';
import { validateTranslationIntegrity } from '../src/utils/text';
import { alignParagraphBoundaries, isImageAlignmentLine } from '../utils/imagePositioning';
import { findEpubResourceEntry, resolveEpubResourcePath } from '../utils/epubImages';
import { DEFAULT_PROMPT, generateBasePrompt } from '../constants'; // Import DEFAULT_PROMPT for smart check

// Import Types and Interfaces used in props
import { FileItem, StoryInfo, ModelQuota, BatchLimits, TranslationTier, RatioLimits, FileStatus } from '../types';

interface MainUIProps {
    // ... (All existing props)
    files: FileItem[];
    stats: any;
    progressPercentage: number;
    storyInfo: StoryInfo;
    setStoryInfo: React.Dispatch<React.SetStateAction<StoryInfo>>;
    
    // UI State Props
    showSettings: boolean;
    setShowSettings: (v: boolean) => void;
    showLogs: boolean;
    setShowLogs: (v: boolean) => void;
    systemLogs: any[];
    hasLogErrors: boolean;
    isDragging: boolean;
    
    // Header & Sidebar Logic
    onShowChangelog: () => void;
    onShowIntro: () => void;
    isAutoSaving: boolean;
    lastSaved: Date | null;
    enabledModels: string[];
    modelConfigs: ModelQuota[];
    modelUsages: any;
    toggleModel: (id: string) => void;
    handleManualResetQuota: () => void;
    handleTestModel: (id: string) => void;
    testingModelId: string | null;
    startTime: number | null;
    endTime: number | null;
    setStartTime?: (v: number | null) => void;
    setEndTime?: (v: number | null) => void;
    addLog?: (msg: string, type?: 'success' | 'error' | 'info') => void;
    
    // Story Info
    setStoryInfoSafe: (info: StoryInfo) => void;
    
    // File Logic
    setFilesSafe: (files: FileItem[]) => void;
    
    // Batch Config Logic
    batchLimits: BatchLimits;
    setBatchLimits: React.Dispatch<React.SetStateAction<BatchLimits>>;
    
    // Concurrency Logic
    concurrency: number | 'auto';
    setConcurrency: React.Dispatch<React.SetStateAction<number | 'auto'>>;

    // Ratio Config Logic
    ratioLimits: RatioLimits;
    setRatioLimits: React.Dispatch<React.SetStateAction<RatioLimits>>;

    // Dark Mode Props
    isDarkMode: boolean;
    toggleDarkMode: () => void;

    // Dashboard Logic
    coverPreviewUrl: string | null;
    handleCoverUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleAutoAnalyze: () => void;
    isAutoAnalyzing: boolean;
    autoAnalyzeStatus: string;
    quickInput: string;
    setQuickInput: (v: string) => void;
    handleQuickParse: () => void;
    handleRegenerateCover: () => void;
    isGeneratingCover: boolean;
    handleBackup: () => void;
    handleRestore: (e: React.ChangeEvent<HTMLInputElement>) => Promise<boolean> | void;
    requestResetApp: () => void;
    handleRefineSummary: () => void;

    // Knowledge Logic
    handleContextDownload: () => void;
    handleContextFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    setShowContextBuilder: (v: boolean) => void;
    setShowNameAnalysisModal: (v: boolean) => void;
    isAnalyzingNames: boolean;
    handleRefineContext: () => void;
    isRefiningContext: boolean;
    setShowSmartStartModal: (v: boolean) => void;
    viewOriginalPrompt: boolean;
    setViewOriginalPrompt: (v: boolean) => void;
    handlePromptUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    resetPrompt: () => void;
    promptTemplate: string;
    setPromptTemplate: (v: string) => void;
    systemInstruction: string;
    setSystemInstruction: (v: string) => void;
    handleOptimizePrompt: () => void;
    isOptimizingPrompt: boolean;
    selectedTemplateKey: string;
    setSelectedTemplateKey: (v: string) => void;
    handleDictionaryDownload: () => void;
    handleDictionaryUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    dictTab: 'custom' | 'default';
    setDictTab: (v: 'custom' | 'default') => void;
    additionalDictionary: string;
    setAdditionalDictionary: (v: string) => void;
    setShowPromptDesigner: (v: boolean) => void;

    // Workspace Logic
    currentPage: number;
    setCurrentPage: (v: number) => void;
    totalPages: number;
    visibleFiles: FileItem[];
    selectedFiles: Set<string>;
    setSelectedFiles: (ids: Set<string>) => void;
    handleSelectFile: (id: string, shiftKey: boolean) => void;
    handleManualFixSingle: (e: React.MouseEvent, id: string) => void;
    handleRescueCopy: (e: React.MouseEvent, file: FileItem) => void; // Added prop definition
    requestRetranslateSingle: (e: React.MouseEvent, id: string) => void;
    openEditor: (file: FileItem) => void;
    handleRemoveFile: (id: string) => void;
    handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    setShowPasteModal: (v: boolean) => void;
    selectAll: () => void;
    rangeStart: string;
    setRangeStart: (v: string) => void;
    rangeEnd: string;
    setRangeEnd: (v: string) => void;
    handleRangeSelect: () => void;
    setShowFindReplace: (v: boolean) => void;
    isProcessing: boolean;
    isCustomFixing: boolean;
    handleSmartFix: () => void;
    showFilterPanel: boolean;
    setShowFilterPanel: (v: boolean) => void;
    filterModels: Set<string>;
    filterStatuses: Set<string>;
    toggleFilterModel: (key: string) => void;
    toggleFilterStatus: (key: string) => void;
    clearFilters: () => void;
    handleScanJunk: () => void;
    handleRemoveDuplicates: (scope: 'all' | 'selected') => void;
    handleRemoveImageTags: (scope: 'all' | 'selected') => void;
    handleFilterMismatchedRatio: () => void;
    handleManualCleanup: (scope: 'all' | 'selected') => void;
    handleRemoveJunk: (scope: 'all' | 'selected') => void;
    handleTitleNormalization: (scope: 'all' | 'selected') => void;
    stopTitleNormalization: () => void;
    isNormalizingTitles: boolean;
    handleAutoSplitChapters: (scope: 'all' | 'selected' | 'single', id?: string) => void;
    handleCustomErrorCorrection: (prompt: string, scope: 'all' | 'selected', imageBase64?: string) => void;
    handleAnalyzeCustomError: (prompt: string, scope: 'all' | 'selected', imageBase64?: string) => Promise<string>;
    stopCustomFixing: () => void;
    setShowRetranslateModal: (v: boolean) => void;
    handleSmartDelete: () => void;
    requestDeleteAll: () => void;
    handleDownloadRaw: (parts?: number) => void;
    handleDownloadTranslatedZip: () => void;
    handleDownloadMerged: () => void;
    handleExportDocx: () => void;
    handleDownloadSelected: () => void;
    handleSaveSelected: () => void;
    handleDownloadEpub: () => void;
    stopProcessing: () => void;
    handleStartButton: () => void;
    
    // AUTOMATION PROPS
    setShowAutomationModal: (v: boolean) => void;
    setShowRawDownloadModal: (v: boolean) => void;
    automationState: { isRunning: boolean, currentStep: number, countdown: number };
    setAutomationInitialConfig: (v: { steps: number[], rules: string, tier: TranslationTier }) => void; // New Prop
    
    handleRetranslateConfirm: (keepOld: boolean, tier: TranslationTier) => void;
    setShowGuide: (v: boolean) => void;
    handleTranslatedFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleMergeSelected: () => void;
    handleDictionaryEnforce: () => void;
    activeTab: 'dashboard' | 'knowledge' | 'workspace' | 'titles' | 'creative' | 'hanviet';
    setActiveTab: (v: 'dashboard' | 'knowledge' | 'workspace' | 'titles' | 'creative' | 'hanviet') => void;
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
    setConfirmModal: (modal: { isOpen: boolean; title: string; message: string; onConfirm: () => void; isDanger: boolean; confirmText?: string }) => void;
    
    // Creative
    creativeState: any;
    setCreativeState: any;
    setCoverImage?: (file: File | null) => void;
    
    // HanViet
    sinoVietnameseState: any;
    setSinoVietnameseState: any;

    // FixError
    fixErrorState: any;
    setFixErrorState: any;
}

export const MainUI: React.FC<MainUIProps> = (props) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isBottomBarOpen, setIsBottomBarOpen] = useState(true);
    const [isGlobalReplaceOpen, setIsGlobalReplaceOpen] = useState(false);

    const { files, setCurrentPage, activeTab, setActiveTab } = props;
    const prevFilesLength = React.useRef(files.length);
    React.useEffect(() => {
        if (files.length > prevFilesLength.current) {
            setActiveTab('workspace');
            setCurrentPage(1);
        }
        prevFilesLength.current = files.length;
    }, [files.length, setCurrentPage, setActiveTab]);

    const fixableCount = useMemo(() => {
        const raw = props.files.filter(f => f.status === FileStatus.COMPLETED && f.remainingRawCharCount > 0).length;
        const error = props.files.filter(f => f.status === FileStatus.ERROR && !f.errorMessage?.includes("English")).length;
        const english = props.files.filter(f => f.status === FileStatus.ERROR && f.errorMessage?.includes("English")).length;
        const processing = props.files.filter(f => f.status === FileStatus.PROCESSING || f.status === FileStatus.REPAIRING).length;
        
        // Suspicious Ratio / Unchanged
        const suspicious = props.files.filter(f => {
            if (f.status !== FileStatus.COMPLETED || !f.translatedContent) return false;
            // Check 1: Unchanged content (Did not translate)
            if (f.translatedContent.trim() === f.content.trim()) return true;
            // Check 2: Ratio check (Precise with limits)
            const integrity = validateTranslationIntegrity(f.content, f.translatedContent, props.ratioLimits, props.storyInfo.languages[0]);
            return !integrity.isValid && (integrity.reason?.includes('Nội dung quá') || false);
        }).length;

        return raw + error + english + processing + suspicious;
    }, [props.files, props.ratioLimits, props.storyInfo.languages]);

    // SMART AUTOMATION LOGIC (UPDATED WITH LOWER THRESHOLDS)
    const handleSmartAutomationClick = () => {
        const currentRules = props.storyInfo.additionalRules || "DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC: Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.";
        
        // 1. Check Metadata: STRICT CHECK
        // Must have Title, Author, Genres AND Summary to be considered "Complete".
        const hasMetadata = !!(
            props.storyInfo.title && props.storyInfo.title.trim().length > 0 &&
            props.storyInfo.author && props.storyInfo.author.trim().length > 0 &&
            props.storyInfo.genres.length > 0 &&
            props.storyInfo.summary && props.storyInfo.summary.trim().length > 0
        );
        
        // 2. Check Context: Relaxed check (> 10 chars is enough to assume user input).
        const hasDict = props.additionalDictionary && props.additionalDictionary.trim().length > 10;
        const hasCtx = props.storyInfo.contextNotes && props.storyInfo.contextNotes.trim().length > 10;
        const hasContextData = hasDict || hasCtx;
        
        // 3. Check Prompt: Relaxed check.
        const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();
        const basePrompt = generateBasePrompt(props.storyInfo.genres, props.storyInfo.worldSetting || []);
        const isNotDefaultPrompt = normalize(props.promptTemplate) !== normalize(basePrompt) && normalize(props.promptTemplate) !== normalize(DEFAULT_PROMPT);
        // Only skip if user has customized prompt (different from default)
        const hasPromptConfig = isNotDefaultPrompt;

        let stepsToRun = [1, 2, 3, 4, 5, 6, 7];

        if (hasMetadata) {
            stepsToRun = stepsToRun.filter(s => s !== 1);
        }
        if (hasContextData) {
            stepsToRun = stepsToRun.filter(s => s !== 2);
        }
        if (hasPromptConfig) {
            stepsToRun = stepsToRun.filter(s => s !== 3);
        }

        // Default to translation steps if all prep work is done (or weird state)
        if (stepsToRun.length === 0) stepsToRun = [4, 5, 6, 7];

        // Update Config & Open Modal
        props.setAutomationInitialConfig({
            steps: stepsToRun,
            rules: currentRules,
            tier: 'pro'
        });
        props.setShowAutomationModal(true);
    };

    const [isProcessingEpub, setIsProcessingEpub] = useState(false);
    const [showImageInsertModal, setShowImageInsertModal] = useState(false);
    const [imageInsertType, setImageInsertType] = useState<'tag' | 'real'>('tag');

    const handleBulkEpubImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const fileObj = e.target.files?.[0];
        if (!fileObj) return;
        setIsProcessingEpub(true);
        props.addToast("Đang đọc file EPUB gốc...", "info");
        
        try {
            const JSZip = (await import('jszip')).default;
            const zip = await JSZip.loadAsync(fileObj);
            
            const parser = new DOMParser();
            let totalInserted = 0;
            let modifiedFilesCount = 0;

            const targetFiles = props.files.filter(f => f.status === FileStatus.COMPLETED && f.translatedContent && f.content && f.translatedContent.trim() !== "");
            
            if (targetFiles.length === 0) {
                props.addToast("Không có chương nào đã dịch thành công để chèn ảnh.", "error");
                setIsProcessingEpub(false);
                return;
            }

            const newFiles = [...props.files];
            props.addToast(`Đang phân tích ${targetFiles.length} chương...`, "info");

            const epubDocs: { filename: string, content: string, normalizedText: string }[] = [];
            for (const [filename, zipEntry] of Object.entries(zip.files)) {
                if (filename.match(/\.(html|xhtml)$/i) && !zipEntry.dir) {
                    const content = await zipEntry.async('string');
                    const normalizedText = content.replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}]/gu, '');
                    epubDocs.push({ filename, content, normalizedText });
                }
            }

            for (let fi = 0; fi < newFiles.length; fi++) {
                const f = newFiles[fi];
                if (f.status !== FileStatus.COMPLETED || !f.translatedContent || !f.content) continue;

                const rawLines = f.content.split('\n');
                
                const validRawTokens = rawLines
                    .filter(l => l.trim().length > 0)
                    .map(l => l.replace(/^\s*(?:[C|c]hương|Chương|Chapter|chuong|chap)?\s*\d+[\s\-._:]*/i, '').replace(/[^\p{L}\p{N}]/gu, ''))
                    .filter(l => l.length >= 2) 
                    .slice(0, 3);
                
                if (validRawTokens.length === 0) continue;

                let matchHtmlDoc: { filename: string, content: string } | null = null;
                for (const item of epubDocs) {
                    let matchCount = 0;
                    for (const token of validRawTokens) {
                        if (item.normalizedText.includes(token)) {
                            matchCount++;
                        }
                    }
                    if (matchCount >= Math.min(2, validRawTokens.length) || (validRawTokens.length === 1 && matchCount === 1)) {
                        matchHtmlDoc = item;
                        break;
                    }
                }

                if (!matchHtmlDoc) continue;

                const processedContent = matchHtmlDoc.content
                    .replace(/<br\s*\/?>/gi, '\n')
                    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n</$1>')
                    .replace(/<(p|div|h[1-6]|li|tr)[^>]*>/gi, '\n<$1>');
                
                const doc = parser.parseFromString(processedContent, 'text/html');
                let currentText = "";
                const imagePositions: {src: string, charIndex: number}[] = [];

                function traverse(node: Node) {
                    if (node.nodeName.toLowerCase() === 'script' || node.nodeName.toLowerCase() === 'style') return;
                    if (node.nodeType === Node.TEXT_NODE) {
                        currentText += node.textContent || "";
                    } else if (node.nodeName.toLowerCase() === 'img' || node.nodeName.toLowerCase() === 'image') {
                        const src = (node as Element).getAttribute('src') || (node as Element).getAttribute('xlink:href');
                        if (src) {
                            imagePositions.push({ src, charIndex: currentText.length });
                        }
                    } else {
                        for (let i = 0; i < node.childNodes.length; i++) {
                            traverse(node.childNodes[i]);
                        }
                    }
                }

                traverse(doc.body || doc.documentElement);

                const rawText = currentText.replace(/\n\s*\n/g, '\n\n').trim();
                const startIdx = rawText.indexOf(f.content);
                const imgInserts: { insertAfterIndex: number, src: string }[] = [];

                const isLineEmpty = (l: string) => l.replace(/[\u200B-\u200D\uFEFF]/g, '').trim() === '';

                if (startIdx !== -1) {
                    for (const img of imagePositions) {
                        const textBeforeImage = currentText.substring(0, img.charIndex);
                        const cleanedTextBeforeImage = textBeforeImage.replace(/\n\s*\n/g, '\n\n').trim();
                        const charIndexInRawText = cleanedTextBeforeImage.length;
                        
                        if (charIndexInRawText >= startIdx && charIndexInRawText <= startIdx + f.content.length) {
                            const textBeforeImageInChunk = f.content.substring(0, charIndexInRawText - startIdx);
                            const lines = textBeforeImageInChunk.split('\n');
                            let nonEmpty = 0;
                            for (const l of lines) {
                                if (!isLineEmpty(l)) nonEmpty++;
                            }
                            imgInserts.push({ insertAfterIndex: nonEmpty - 1, src: img.src });
                        }
                    }
                }

                if (imgInserts.length === 0) continue;

                const fileImages: Record<string, string> = { ...(f.images || {}) };
                
                const editLines = f.translatedContent.split('\n');
                
                const paragraphBoundaries = alignParagraphBoundaries(f.content, f.translatedContent);

                const insertsGrouped: Record<number, string[]> = {};

                for (const ins of imgInserts) {
                    const rawParagraphBoundary = Math.max(0, ins.insertAfterIndex + 1);
                    const safeRawBoundary = Math.min(
                        rawParagraphBoundary,
                        paragraphBoundaries.length - 1
                    );
                    const targetEditBoundary = paragraphBoundaries[safeRawBoundary] ?? 0;

                    // A slot is between lines: slot 0 is before the first line,
                    // and slot editLines.length is after the final line.
                    let insertionSlot = targetEditBoundary <= 0 ? 0 : editLines.length;
                    let editParagraphCount = 0;
                    for (let i = 0; i < editLines.length; i++) {
                        if (isImageAlignmentLine(editLines[i])) editParagraphCount++;
                        if (editParagraphCount === targetEditBoundary) {
                            insertionSlot = i + 1;
                            break;
                        }
                    }

                    if (!insertsGrouped[insertionSlot]) insertsGrouped[insertionSlot] = [];
                    
                    const resolvedImagePath = resolveEpubResourcePath(
                        matchHtmlDoc.filename,
                        ins.src
                    );
                    const filename = resolvedImagePath.split('/').pop() || ins.src;
                    
                    const imgEntry = imageInsertType === 'real'
                        ? findEpubResourceEntry(
                            zip.files,
                            matchHtmlDoc.filename,
                            ins.src
                        )
                        : undefined;
                    if (imgEntry && imageInsertType === 'real') {
                        const [, entry] = imgEntry;
                        const base64 = await entry.async('base64');
                        let mimeType = 'image/jpeg';
                        if (filename.toLowerCase().endsWith('.png')) mimeType = 'image/png';
                        else if (filename.toLowerCase().endsWith('.gif')) mimeType = 'image/gif';
                        else if (filename.toLowerCase().endsWith('.webp')) mimeType = 'image/webp';
                        
                        const dataUri = `data:${mimeType};base64,${base64}`;
                        fileImages[filename] = dataUri;
                        
                        insertsGrouped[insertionSlot].push(`[IMG src="${filename}"]`);
                    } else {
                        insertsGrouped[insertionSlot].push(`[IMG src="${filename}"]`);
                    }
                }

                const finalLines: string[] = [];
                for (let slot = 0; slot <= editLines.length; slot++) {
                    if (insertsGrouped[slot]) {
                        if (finalLines.length > 0 && finalLines[finalLines.length - 1].trim() !== '') {
                            finalLines.push("");
                        }
                        insertsGrouped[slot].forEach(tag => finalLines.push(tag));
                        finalLines.push("");
                    }
                    if (slot < editLines.length) finalLines.push(editLines[slot]);
                }

                newFiles[fi] = {
                    ...f,
                    translatedContent: finalLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
                    images: fileImages
                };
                totalInserted += imgInserts.length;
                modifiedFilesCount++;
            }
            
            props.setFilesSafe(newFiles);
            if (totalInserted > 0) {
                props.addToast(`Đã tự động chèn ${totalInserted} ảnh vào ${modifiedFilesCount} chương.`, "success");
            } else {
                props.addToast("Không tìm thấy vị trí nào cần chèn ảnh.", "warning");
            }

        } catch (err) {
            console.error("Bulk image upload error:", err);
            props.addToast("Lỗi khi xử lý file EPUB.", "error");
        } finally {
            setIsProcessingEpub(false);
            if (e.target) e.target.value = '';
        }
    };

    return (
        <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-200 transition-colors duration-300 overflow-hidden">
            {/* 1. Universal Header */}
            <div className="flex-none z-50">
                <Header 
                    stats={props.stats}
                    showLogs={props.showLogs}
                    setShowLogs={props.setShowLogs}
                    showSettings={props.showSettings}
                    setShowSettings={props.setShowSettings}
                    onShowChangelog={props.onShowChangelog}
                    onShowIntro={props.onShowIntro}
                    enabledModels={props.enabledModels}
                    modelConfigs={props.modelConfigs}
                    modelUsages={props.modelUsages}
                    toggleModel={props.toggleModel}
                    handleManualResetQuota={props.handleManualResetQuota}
                    handleTestModel={props.handleTestModel}
                    testingModelId={props.testingModelId}
                    startTime={props.startTime}
                    endTime={props.endTime}
                    hasLogErrors={props.hasLogErrors}
                    progressPercentage={props.progressPercentage}
                    batchLimits={props.batchLimits}
                    setBatchLimits={props.setBatchLimits}
                    ratioLimits={props.ratioLimits}
                    setRatioLimits={props.setRatioLimits}
                    concurrency={props.concurrency}
                    setConcurrency={props.setConcurrency}
                    isDarkMode={props.isDarkMode}
                    toggleDarkMode={props.toggleDarkMode}
                />
            </div>

            <div className="flex-1 flex overflow-hidden relative">
                {/* 2. DESKTOP SIDEBAR (Tabs) */}
                <aside className={`hidden md:flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-40 shrink-0 transition-all duration-300 relative ${isSidebarOpen ? 'w-64' : 'w-20'}`}>
                    <button 
                        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                        className="absolute -right-3 top-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full p-1 shadow-md z-50 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-500 transition-transform hover:scale-110"
                    >
                        {isSidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    <div className="p-4 flex-1 overflow-y-auto custom-scrollbar overflow-x-hidden">
                        {isSidebarOpen && <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 px-2 whitespace-nowrap">Navigation</h2>}
                        <div className="space-y-2">
                            <button onClick={() => setActiveTab('dashboard')} className={`w-full flex items-center gap-3 ${isSidebarOpen ? 'px-4' : 'justify-center'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'dashboard' ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 shadow-sm ring-1 ring-indigo-200 dark:ring-indigo-800' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'}`} title="Thông Tin">
                                <LayoutDashboard className="w-5 h-5 shrink-0" />
                                {isSidebarOpen && <span className="whitespace-nowrap">Thông Tin</span>}
                            </button>
                            <button onClick={() => setActiveTab('knowledge')} className={`w-full flex items-center gap-3 ${isSidebarOpen ? 'px-4' : 'justify-center'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'knowledge' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 shadow-sm ring-1 ring-amber-200 dark:ring-amber-800' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'}`} title="Tri Thức">
                                <BookOpen className="w-5 h-5 shrink-0" />
                                {isSidebarOpen && <span className="whitespace-nowrap">Tri Thức</span>}
                            </button>
                            <button onClick={() => { setActiveTab('workspace'); props.setCurrentPage(1); }} className={`w-full flex items-center gap-3 ${isSidebarOpen ? 'px-4' : 'justify-center'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'workspace' ? 'bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 shadow-sm ring-1 ring-sky-200 dark:ring-sky-800' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'}`} title="Biên Tập">
                                <PenTool className="w-5 h-5 shrink-0" />
                                {isSidebarOpen && <span className="flex-1 text-left whitespace-nowrap">Biên Tập</span>}
                                {isSidebarOpen && <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeTab === 'workspace' ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-500'}`}>{props.files.length}</span>}
                            </button>
                            <button onClick={() => setActiveTab('titles')} className={`w-full flex items-center gap-3 ${isSidebarOpen ? 'px-4' : 'justify-center'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'titles' ? 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 shadow-sm ring-1 ring-purple-200 dark:ring-purple-800' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'}`} title="Sửa Lỗi">
                                <Wand2 className="w-5 h-5 shrink-0" />
                                {isSidebarOpen && <span className="whitespace-nowrap">Sửa Lỗi</span>}
                            </button>
                            <button onClick={() => setActiveTab('creative')} className={`w-full flex items-center gap-3 ${isSidebarOpen ? 'px-4' : 'justify-center'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'creative' ? 'bg-pink-50 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400 shadow-sm ring-1 ring-pink-200 dark:ring-pink-800' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'}`} title="Sáng Tác">
                                <Sparkles className="w-5 h-5 shrink-0" />
                                {isSidebarOpen && <span className="whitespace-nowrap">Sáng Tác</span>}
                            </button>
                            <button onClick={() => setActiveTab('hanviet')} className={`w-full flex items-center gap-3 ${isSidebarOpen ? 'px-4' : 'justify-center'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'hanviet' ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 shadow-sm ring-1 ring-teal-200 dark:ring-teal-800' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'}`} title="Tìm Hán Việt">
                                <Search className="w-5 h-5 shrink-0" />
                                {isSidebarOpen && <span className="whitespace-nowrap">Tìm Hán Việt</span>}
                            </button>
                        </div>
                    </div>
                </aside>

                {/* 3. Page Content */}
                <main className="flex-1 min-h-0 bg-slate-50 dark:bg-slate-950 relative overflow-hidden flex flex-col min-w-0">
                    {activeTab === 'dashboard' && <div className="flex-1 overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-bottom-2 duration-300"><DashboardPage {...props} handleRestore={async (e) => { const success = await props.handleRestore(e); if (success) { setActiveTab('workspace'); props.setCurrentPage(1); } return success || false; }} handleResetQuota={props.handleManualResetQuota} /></div>}
                    {activeTab === 'knowledge' && <div className="flex-1 overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-bottom-2 duration-300"><KnowledgePage {...props} handleDictionaryEnforce={props.handleDictionaryEnforce} onOpenGlobalReplace={() => setIsGlobalReplaceOpen(true)} /></div>}
                    {activeTab === 'workspace' && <WorkspacePage {...props} />}
                    {activeTab === 'titles' && <TitleNormalizationPage {...props} />}
                    {activeTab === 'creative' && <CreativePage addToast={props.addToast} state={props.creativeState} setState={props.setCreativeState} setStoryInfoSafe={props.setStoryInfoSafe} storyInfo={props.storyInfo} files={props.files} setFilesSafe={props.setFilesSafe} setCoverImage={props.setCoverImage} setStartTime={props.setStartTime} setEndTime={props.setEndTime} addLog={props.addLog} />}
                    {activeTab === 'hanviet' && <SinoVietnameseFixerPage {...props} setAdditionalDictionary={props.setAdditionalDictionary} state={props.sinoVietnameseState} setState={props.setSinoVietnameseState} storyInfo={props.storyInfo} promptTemplate={props.promptTemplate} dictionary={props.additionalDictionary} setStartTime={props.setStartTime} setEndTime={props.setEndTime} addLog={props.addLog} />}
                    
                    <GlobalReplaceModal isOpen={isGlobalReplaceOpen} onClose={() => setIsGlobalReplaceOpen(false)} files={props.files} setFilesSafe={props.setFilesSafe} addToast={props.addToast} />

                    {/* 4. GLOBAL BOTTOM ACTION BAR (Responsive) */}
                    <div className="relative shrink-0 z-30">
                        {/* Toggle Button */}
                        <button 
                            onClick={() => setIsBottomBarOpen(!isBottomBarOpen)}
                            className="absolute -top-6 left-1/2 -translate-x-1/2 bg-white dark:bg-slate-900 border border-b-0 border-slate-200 dark:border-slate-800 rounded-t-xl px-4 py-1 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center justify-center transition-colors"
                        >
                            {isBottomBarOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                        </button>
                        
                        <div className={`bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] transition-all duration-300 overflow-x-auto custom-scrollbar ${isBottomBarOpen ? 'max-h-[40vh] opacity-100 p-1.5 md:p-3' : 'max-h-0 opacity-0 p-0'}`}>
                            <div className="min-w-max mx-auto flex items-center gap-1.5 px-2 pb-1">
                            
                            {/* MOBILE TABS (Hidden on Desktop) */}
                            <div className="md:hidden flex items-center gap-1 shrink-0 border-r border-slate-200 dark:border-slate-800 pr-1.5">
                                <button onClick={() => setActiveTab('dashboard')} className={`p-2.5 rounded-xl transition-all ${activeTab === 'dashboard' ? 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}><LayoutDashboard className="w-4 h-4" /></button>
                                <button onClick={() => setActiveTab('knowledge')} className={`p-2.5 rounded-xl transition-all ${activeTab === 'knowledge' ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}><BookOpen className="w-4 h-4" /></button>
                                <button onClick={() => { setActiveTab('workspace'); props.setCurrentPage(1); }} className={`p-2.5 rounded-xl transition-all relative ${activeTab === 'workspace' ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                                    <PenTool className="w-4 h-4" />
                                    {props.files.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-sky-500 rounded-full"></span>}
                                </button>
                                <button onClick={() => setActiveTab('titles')} className={`p-2.5 rounded-xl transition-all ${activeTab === 'titles' ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}><Wand2 className="w-4 h-4" /></button>
                                <button onClick={() => setActiveTab('creative')} className={`p-2.5 rounded-xl transition-all ${activeTab === 'creative' ? 'bg-pink-100 dark:bg-pink-900/50 text-pink-600 dark:text-pink-400' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}><Sparkles className="w-4 h-4" /></button>
                                <button onClick={() => setActiveTab('hanviet')} className={`p-2.5 rounded-xl transition-all ${activeTab === 'hanviet' ? 'bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-400' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}><Search className="w-4 h-4" /></button>
                            </div>

                            {/* ... (Existing buttons) */}
                            <div className="flex items-center gap-1 shrink-0">
                                <label className="flex flex-col items-center justify-center min-w-[40px] h-[40px] px-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-all cursor-pointer group active:scale-95 border border-transparent hover:border-slate-200 dark:hover:border-slate-700"> <Plus className="w-3.5 h-3.5 group-hover:scale-110 transition-transform mb-0.5" /> <span className="text-[9px] font-bold uppercase tracking-tight">Thêm</span> <input type="file" multiple accept=".txt,.zip,.epub,.docx,.doc,.pdf" className="hidden" onChange={props.handleFileUpload} /> </label>
                                <button onClick={() => props.setShowPasteModal(true)} className="flex flex-col items-center justify-center min-w-[40px] h-[40px] px-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-400 transition-all group active:scale-95 border border-transparent hover:border-slate-200 dark:hover:border-slate-700"> <Clipboard className="w-3.5 h-3.5 group-hover:scale-110 transition-transform mb-0.5" /> <span className="text-[9px] font-bold uppercase tracking-tight">Paste</span> </button>
                            </div>
                            
                            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 shrink-0 mx-0.5"></div>

                    {/* System Tools */}
                    <div className="flex items-center gap-1 shrink-0">
                        <button onClick={props.handleSaveSelected} className="action-btn text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400"><Save className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Lưu DB</span></button>
                        <button onClick={props.handleBackup} className="action-btn text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"><Save className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Backup</span></button>
                        <label className="flex flex-col items-center justify-center min-w-[40px] h-[40px] px-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-all cursor-pointer group active:scale-95 border border-transparent hover:border-slate-200 dark:hover:border-slate-700" title="Khôi phục"> <Upload className="w-3.5 h-3.5 group-hover:scale-110 transition-transform mb-0.5" /> <span className="text-[9px] font-bold uppercase tracking-tight">Restore</span> <input type="file" accept=".json" className="hidden" onChange={async (e) => { const success = await props.handleRestore(e); if (success) { setActiveTab('workspace'); props.setCurrentPage(1); } }} /> </label>
                        <button onClick={props.requestResetApp} className="action-btn text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"><RotateCcw className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Reset</span></button>
                    </div>
                    
                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 shrink-0 mx-0.5"></div>
                    
                    {/* Selection Tools */}
                    <div className="flex items-center gap-1 shrink-0">
                         <button onClick={props.selectAll} className="flex flex-col items-center justify-center min-w-[40px] h-[40px] px-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all cursor-pointer group active:scale-95 border border-transparent hover:border-slate-200 dark:hover:border-slate-700" title="Chọn tất cả"> <CheckSquare className="w-3.5 h-3.5 mb-0.5 group-hover:scale-110 transition-transform" /> <span className="text-[9px] font-bold uppercase tracking-tight">All</span> </button>
                         <div className="flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1 h-[40px]">
                              <div className="flex flex-col items-center justify-center px-1"> <span className="text-[7px] font-bold text-slate-400 uppercase mb-0.5">Start</span> <input type="number" placeholder="1" className="w-10 text-center text-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded py-0.5 outline-none font-bold focus:border-indigo-400 focus:ring-1 focus:ring-indigo-200 dark:focus:ring-indigo-800 text-slate-800 dark:text-slate-200 transition-all" value={props.rangeStart} onChange={(e) => props.setRangeStart(e.target.value)} /> </div>
                              <div className="px-0.5 text-slate-300 dark:text-slate-600"> <ArrowRight className="w-3 h-3" /> </div>
                              <div className="flex flex-col items-center justify-center px-1"> <span className="text-[7px] font-bold text-slate-400 uppercase mb-0.5">End</span> <input type="number" placeholder="50" className="w-10 text-center text-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded py-0.5 outline-none font-bold focus:border-indigo-400 focus:ring-1 focus:ring-indigo-200 dark:focus:ring-indigo-800 text-slate-800 dark:text-slate-200 transition-all" value={props.rangeEnd} onChange={(e) => props.setRangeEnd(e.target.value)} /> </div>
                              <button onClick={props.handleRangeSelect} className="ml-1 w-6 h-6 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded flex items-center justify-center transition-colors shadow-sm active:scale-95" title="Chọn theo dải"> <Check className="w-3 h-3" /> </button>
                         </div>
                    </div>

                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 shrink-0 mx-0.5"></div>

                    {/* Processing Tools */}
                    <div className="flex items-center gap-1 shrink-0">
                         {/* --- UPDATED AUTO BUTTON --- */}
                         <button 
                            onClick={handleSmartAutomationClick} 
                            disabled={(props.isProcessing || props.isCustomFixing) && !props.automationState.isRunning} 
                            className={`action-btn relative ${props.automationState.isRunning ? 'bg-yellow-400 text-red-600 animate-pulse ring-2 ring-red-500' : 'bg-yellow-400 hover:bg-yellow-500 text-red-600'}`}
                         >
                            {props.automationState.isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin mb-0.5" /> : <Zap className="w-3.5 h-3.5 mb-0.5 fill-current" />}
                            <span className="text-[9px] font-black uppercase tracking-tight">AUTO</span>
                         </button>
                         {/* ----------------------- */}

                         <button onClick={() => props.setShowFindReplace(true)} className="action-btn text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400"><Search className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Tìm/Thay</span></button>
                         <button onClick={() => props.handleManualCleanup(props.selectedFiles.size > 0 ? 'selected' : 'all')} className="action-btn text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400"><Wand2 className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Định Dạng</span></button>
                         <button onClick={() => props.handleTitleNormalization(props.selectedFiles.size > 0 ? 'selected' : 'all')} disabled={props.isProcessing || props.isCustomFixing} className="action-btn text-slate-500 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400"><Sparkles className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Tiêu Đề</span></button>
                         <button onClick={props.handleSmartFix} disabled={props.isProcessing || props.isCustomFixing} className={`action-btn transition-colors relative ${fixableCount > 0 ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/40 hover:scale-105' : 'text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400'}`}> <Hammer className="w-3.5 h-3.5 mb-0.5" /> <span className="text-[9px] font-bold uppercase tracking-tight">Smart Fix</span> {fixableCount > 0 && ( <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[9px] flex items-center justify-center rounded-full font-bold shadow-sm animate-bounce"> {fixableCount} </span> )} </button>
                         <button onClick={() => props.setShowFilterPanel(!props.showFilterPanel)} className={`action-btn ${props.showFilterPanel || props.filterModels.size > 0 || props.filterStatuses.size > 0 ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'}`}> <ListFilter className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Filter</span> </button>
                    <button onClick={props.handleScanJunk} className="action-btn text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400"><FileArchive className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Lọc Rác</span></button>
                    <button onClick={() => props.handleRemoveDuplicates(props.selectedFiles.size > 0 ? 'selected' : 'all')} className="action-btn text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"><Eraser className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Xóa Trùng</span></button>
                    <button onClick={() => props.handleAutoSplitChapters(props.selectedFiles.size > 0 ? 'selected' : 'all')} className="action-btn text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"><Split className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Tách Chương</span></button>
                    
                    <button onClick={() => setShowImageInsertModal(true)} disabled={isProcessingEpub} className={`action-btn ${isProcessingEpub ? 'opacity-50 pointer-events-none' : 'text-slate-500 dark:text-slate-400 hover:text-pink-600 dark:hover:text-pink-400'}`} title="Chèn toàn bộ thẻ ảnh từ EPUB gốc">
                        {isProcessingEpub ? <Loader2 className="w-3.5 h-3.5 mb-0.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5 mb-0.5" />}
                        <span className="text-[9px] font-bold uppercase tracking-tight">Chèn Ảnh</span>
                    </button>
                    
                    <button onClick={() => props.handleRemoveImageTags(props.selectedFiles.size > 0 ? 'selected' : 'all')} disabled={isProcessingEpub} className="action-btn text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400" title="Xóa toàn bộ thẻ ảnh [IMG src=...] khỏi bản dịch">
                        <ImageOff className="w-3.5 h-3.5 mb-0.5" />
                        <span className="text-[9px] font-bold uppercase tracking-tight">Xóa Ảnh</span>
                    </button>

                         <button onClick={() => props.selectedFiles.size > 0 ? props.setShowRetranslateModal(true) : props.addToast("Chọn file để dịch lại", "error")} className="action-btn text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"><RefreshCw className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Dịch Lại</span></button>
                         <button onClick={() => props.selectedFiles.size > 0 ? props.handleSmartDelete() : props.requestDeleteAll()} className="action-btn text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"><Trash2 className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Xóa</span></button>
                    </div>

                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 shrink-0 mx-0.5"></div>

                    {/* Export & Start */}
                    <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => props.setShowRawDownloadModal(true)} className="action-btn text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400"><FileDown className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Raw</span></button>
                        <button onClick={props.handleDownloadTranslatedZip} className="action-btn text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"><FileArchive className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Zip</span></button>
                        <button onClick={props.handleMergeSelected} className="action-btn text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400"><Layers className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Gộp File</span></button>
                        <button onClick={props.handleDownloadMerged} className="action-btn text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400"><FileText className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">Tải Gộp</span></button>
                        <button onClick={props.handleExportDocx} className="action-btn text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"><FileText className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">DOCX</span></button>
                        <button onClick={props.handleDownloadEpub} className="action-btn text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/40"><Book className="w-3.5 h-3.5 mb-0.5" /><span className="text-[9px] font-bold uppercase tracking-tight">EPUB</span></button>
                        
                        <button 
                          onClick={(props.isProcessing || props.isCustomFixing) ? props.stopProcessing : props.handleStartButton} 
                          className={`flex items-center gap-1.5 px-3 h-10 ml-1 rounded-lg shadow-md transition-all active:scale-95 font-bold text-white ${(props.isProcessing || props.isCustomFixing) ? 'bg-rose-500 hover:bg-rose-600 shadow-rose-200/50' : 'bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 shadow-indigo-200/50'}`}
                      >
                          {(props.isProcessing || props.isCustomFixing) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                          <span className="text-[10px] sm:text-xs">{(props.isProcessing || props.isCustomFixing) ? "DỪNG LẠI" : "BẮT ĐẦU"}</span>
                      </button>
                    </div>
                    </div>
                    </div>
                    </div>
                </main>
            </div>
            
            {/* Image Insert Options Modal */}
            {showImageInsertModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-xl w-full max-w-sm flex flex-col gap-4 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center">
                            <h3 className="font-bold text-slate-800 dark:text-slate-200 text-lg flex items-center gap-2">
                                <ImagePlus className="w-5 h-5 text-indigo-500" />
                                Tùy Chọn Chèn Ảnh
                            </h3>
                            <button onClick={() => setShowImageInsertModal(false)} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><X className="w-4 h-4" /></button>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Chọn chế độ chèn ảnh từ file EPUB gốc:</p>
                        
                        <div className="flex flex-col gap-3 mt-1">
                            <label className={`flex gap-3 items-start p-3 rounded-xl border-2 cursor-pointer transition-all ${imageInsertType === 'tag' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'}`}>
                                <input type="radio" value="tag" checked={imageInsertType === 'tag'} onChange={() => setImageInsertType('tag')} className="mt-1 accent-indigo-500" />
                                <div>
                                    <div className={`font-bold ${imageInsertType === 'tag' ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'}`}>Chèn Thẻ Ảnh (Nhẹ)</div>
                                    <div className="text-xs text-slate-500 mt-1 dark:text-slate-400">Chỉ tự động chèn chữ dạng thẻ [IMG src="..."] vào văn bản. Bạn cần chèn tay hình ảnh bằng phần mềm đọc/biên tập khác.</div>
                                </div>
                            </label>
                            
                            <label className={`flex gap-3 items-start p-3 rounded-xl border-2 cursor-pointer transition-all ${imageInsertType === 'real' ? 'border-pink-500 bg-pink-50 dark:bg-pink-900/20' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'}`}>
                                <input type="radio" value="real" checked={imageInsertType === 'real'} onChange={() => setImageInsertType('real')} className="mt-1 accent-pink-500" />
                                <div>
                                    <div className={`font-bold ${imageInsertType === 'real' ? 'text-pink-700 dark:text-pink-400' : 'text-slate-700 dark:text-slate-300'}`}>Chèn Hình Ảnh Thật (Nặng)</div>
                                    <div className="text-xs text-slate-500 mt-1 dark:text-slate-400">Trực tiếp giải nén ảnh thật từ file EPUB gốc và đóng gói xuất luôn vào file EPUB dịch của bạn. File Backup JSON sẽ tạm thời bỏ qua hình ảnh để tiết kiệm dung lượng.</div>
                                </div>
                            </label>
                        </div>
                        
                        <div className="flex justify-end gap-2 mt-2">
                            <button onClick={() => setShowImageInsertModal(false)} className="px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 rounded-lg transition-colors">Hủy</button>
                            <label className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-md cursor-pointer transition-colors active:scale-95 flex items-center gap-2">
                                <Upload className="w-4 h-4" />
                                Chọn File EPUB Gốc
                                <input type="file" accept=".epub" className="hidden" disabled={isProcessingEpub} onChange={(e) => { setShowImageInsertModal(false); handleBulkEpubImageUpload(e); }} />
                            </label>
                        </div>
                    </div>
                </div>
            )}
            
            <style>{`
                .action-btn {
                    @apply flex flex-col items-center justify-center min-w-[40px] h-[40px] px-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-all group active:scale-95 border border-transparent hover:border-slate-200 dark:border-slate-700;
                }
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                    height: 6px;
                }
                @media (min-width: 768px) {
                    .custom-scrollbar::-webkit-scrollbar {
                        width: 10px;
                        height: 10px;
                    }
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 10px;
                }
                .dark .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #334155;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #94a3b8;
                }
                .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #475569;
                }
            `}</style>
        </div>
    );
};
