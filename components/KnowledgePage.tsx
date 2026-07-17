
import React, { useState, useMemo, useRef } from 'react';
import { 
    BookA, BookOpen, Download, Upload, Microscope, Loader2, 
    Zap, Eye, EyeOff, Wrench, RefreshCw, Search, ArrowDownAZ,
    Trash2, Plus, AlertTriangle, CheckSquare, Square, Copy
} from 'lucide-react';
import { DEFAULT_PROMPT, DEFAULT_DICTIONARY } from '../constants';
import { StoryInfo } from '../types';
import { readFileAsText } from '../utils/fileHelpers';

interface GlossaryEntry {
    id: string;
    key: string;
    value: string;
    isComment: boolean;
    conflict?: string;
}

interface KnowledgePageProps {
    // Context
    storyInfo: StoryInfo;
    setStoryInfo: React.Dispatch<React.SetStateAction<StoryInfo>>;
    handleContextDownload: () => void;
    handleContextFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    setShowContextBuilder: (v: boolean) => void;
    setShowNameAnalysisModal: (v: boolean) => void;
    isAnalyzingNames: boolean;
    handleRefineContext: () => void;
    isRefiningContext: boolean;
    setShowSmartStartModal: (v: boolean) => void;

    // Dictionary
    handleDictionaryDownload: () => void;
    handleDictionaryUpload: (e: React.ChangeEvent<HTMLInputElement>) => void; // Keep for backward compatibility if needed, but we'll override locally
    dictTab: 'custom' | 'default';
    setDictTab: (v: 'custom' | 'default') => void;
    additionalDictionary: string;
    setAdditionalDictionary: (v: string) => void;

    // Prompt
    viewOriginalPrompt: boolean;
    setViewOriginalPrompt: (v: boolean) => void;
    handlePromptUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    resetPrompt: () => void;
    promptTemplate: string;
    setPromptTemplate: (v: string) => void;
    systemInstruction: string;
    setSystemInstruction: (v: string) => void;
    setShowPromptDesigner: (v: boolean) => void;
    isOptimizingPrompt: boolean;
    handleDictionaryEnforce: () => void;
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
    setConfirmModal: (modal: { isOpen: boolean; title: string; message: string; onConfirm: () => void; isDanger: boolean; confirmText?: string }) => void;
    onOpenGlobalReplace?: () => void;
}

const processDictionary = (content: string) => {
    const lines = content.split('\n');
    const seen = new Set();
    const uniqueLines = lines.filter(line => {
        const isComment = line.trim().startsWith('#') || line.trim().startsWith('//') || !line.includes('=');
        if (isComment) return true;
        const key = line.split('=')[0].trim().replace(/^\[|\]$/g, '').toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    
    const sortedLines = uniqueLines.sort((a, b) => {
        const isCommentA = a.trim().startsWith('#') || a.trim().startsWith('//') || !a.includes('=');
        const isCommentB = b.trim().startsWith('#') || b.trim().startsWith('//') || !b.includes('=');
        if (isCommentA && !isCommentB) return -1;
        if (!isCommentA && isCommentB) return 1;
        
        const keyA = isCommentA ? a : a.split('=')[0].trim().replace(/^\[|\]$/g, '');
        const keyB = isCommentB ? b : b.split('=')[0].trim().replace(/^\[|\]$/g, '');
        return keyA.localeCompare(keyB);
    });
    
    return sortedLines.join('\n');
};

const GlossaryTable = ({ content, onChange, setConfirmModal }: { content: string, onChange: (v: string) => void, setConfirmModal: any }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(0);
    const [isTesting, setIsTesting] = useState(false);
    const [conflicts, setConflicts] = useState<Record<string, string>>({});
    
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const ROWS_PER_PAGE = 20;
    const entries = useMemo(() => {
        const lines = (content || "").split('\n');
        return lines.map((line, idx) => {
            const isComment = line.trim().startsWith('#') || line.trim().startsWith('//') || !line.includes('=');
            let key = '', value = '';
            if (!isComment) {
                const parts = line.split('=');
                key = parts[0].trim().replace(/^\[|\]$/g, '');
                value = parts.slice(1).join('=').trim();
            }
            const id = `row-${idx}`;
            return {
                id,
                key: isComment ? line : key,
                value: isComment ? '' : value,
                isComment,
                conflict: conflicts[id]
            };
        });
    }, [content, conflicts]);

    const handleUpdate = (newEntries: GlossaryEntry[]) => {
        const str = newEntries.map(e => e.isComment ? e.key : `[${e.key}] = ${e.value}`).join('\n');
        onChange(str);
    };

    const handleEdit = (id: string, field: 'key' | 'value', text: string) => {
        const newEntries = entries.map(e => e.id === id ? { ...e, [field]: text } : e);
        handleUpdate(newEntries);
    };

    const handleAdd = () => {
        const newEntry = { id: crypto.randomUUID(), key: '', value: '', isComment: false };
        handleUpdate([newEntry, ...entries]);
    };

    const handleDelete = (id: string) => {
        handleUpdate(entries.filter(e => e.id !== id));
        const newSelected = new Set(selectedIds);
        newSelected.delete(id);
        setSelectedIds(newSelected);
    };

    const handleSort = () => {
        const sorted = [...entries].sort((a, b) => {
            if (a.isComment && !b.isComment) return -1;
            if (!a.isComment && b.isComment) return 1;
            return a.key.localeCompare(b.key);
        });
        handleUpdate(sorted);
    };

    const handleDeduplicate = () => {
        const seen = new Set();
        const unique = entries.filter(e => {
            if (e.isComment) return true;
            const k = e.key.toLowerCase();
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
        });
        handleUpdate(unique);
    };

    const handleTestConflict = () => {
        setIsTesting(true);
        setTimeout(() => {
            const keys = entries.filter(e => !e.isComment && e.key.trim()).map(e => e.key.trim());
            const newConflicts: Record<string, string> = {};
            entries.forEach(entry => {
                if (entry.isComment || !entry.key) return;
                const superKey = keys.find(k => k !== entry.key && k.includes(entry.key));
                if (superKey) {
                    newConflicts[entry.id] = `Xung đột: Là tập con của "${superKey}"`;
                }
            });
            setConflicts(newConflicts);
            setIsTesting(false);
        }, 100);
    };

    const filtered = useMemo(() => {
        if (!searchTerm) return entries;
        const low = searchTerm.toLowerCase();
        return entries.filter(e => e.key.toLowerCase().includes(low) || e.value.toLowerCase().includes(low));
    }, [entries, searchTerm]);

    const paginated = filtered.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE);
    const totalPages = Math.ceil(filtered.length / ROWS_PER_PAGE);

    // Selection Logic
    const handleSelectRow = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        const newSelected = new Set(selectedIds);
        
        if (e.shiftKey && lastSelectedId) {
            const visibleIds = paginated.map(r => r.id);
            const startIdx = visibleIds.indexOf(lastSelectedId);
            const endIdx = visibleIds.indexOf(id);
            
            if (startIdx !== -1 && endIdx !== -1) {
                const min = Math.min(startIdx, endIdx);
                const max = Math.max(startIdx, endIdx);
                for (let i = min; i <= max; i++) {
                    newSelected.add(visibleIds[i]);
                }
            } else {
                if (newSelected.has(id)) newSelected.delete(id);
                else newSelected.add(id);
            }
        } else {
            if (newSelected.has(id)) newSelected.delete(id);
            else newSelected.add(id);
        }
        
        setSelectedIds(newSelected);
        setLastSelectedId(id);
    };

    const handleSelectAll = () => {
        if (selectedIds.size === paginated.length && paginated.length > 0) {
            const newSelected = new Set(selectedIds);
            paginated.forEach(r => newSelected.delete(r.id));
            setSelectedIds(newSelected);
        } else {
            const newSelected = new Set(selectedIds);
            paginated.forEach(r => newSelected.add(r.id));
            setSelectedIds(newSelected);
        }
    };

    const handleDeleteSelected = () => {
        if (selectedIds.size === 0) return;
        handleUpdate(entries.filter(e => !selectedIds.has(e.id)));
        setSelectedIds(new Set());
    };

    const handleDeleteAll = () => {
        setConfirmModal({
            isOpen: true,
            title: "Xóa toàn bộ từ điển",
            message: "Bạn có chắc chắn muốn xóa TOÀN BỘ từ điển không? Hành động này không thể hoàn tác.",
            isDanger: true,
            confirmText: "Xóa tất cả",
            onConfirm: () => {
                handleUpdate([]);
                setSelectedIds(new Set());
            }
        });
    };

    const handleCopySelected = () => {
        if (selectedIds.size > 0) {
            const selectedEntries = entries.filter(r => selectedIds.has(r.id));
            const textToCopy = selectedEntries.map(e => e.isComment ? e.key : `[${e.key}] = ${e.value}`).join('\n');
            navigator.clipboard.writeText(textToCopy);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
            return;
        }
        
        if (e.ctrlKey || e.metaKey) {
            if (e.key === 'a' || e.key === 'A') {
                e.preventDefault();
                const newSelected = new Set(filtered.map(r => r.id));
                setSelectedIds(newSelected);
            } else if (e.key === 'c' || e.key === 'C') {
                e.preventDefault();
                handleCopySelected();
            }
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
            if (selectedIds.size > 0) {
                e.preventDefault();
                handleDeleteSelected();
            }
        }
    };

    const handlePaste = (e: React.ClipboardEvent) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
            return;
        }
        e.preventDefault();
        const pastedText = e.clipboardData.getData('text');
        if (pastedText) {
            const newContent = content + (content.endsWith('\n') || !content ? '' : '\n') + pastedText;
            onChange(newContent);
        }
    };

    return (
        <div 
            className="flex flex-col h-full bg-white dark:bg-slate-800 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 outline-none"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            ref={containerRef}
        >
            {/* Toolbar */}
            <div className="p-3 border-b border-slate-100 dark:border-slate-700 flex gap-2 items-center bg-slate-50 dark:bg-slate-900/50 flex-wrap">
                <div className="relative flex-1 min-w-[150px]">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input 
                        className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-200"
                        placeholder="Tìm kiếm..."
                        value={searchTerm}
                        onChange={e => { setSearchTerm(e.target.value); setPage(0); }}
                    />
                </div>
                <button onClick={handleAdd} className="p-2 bg-emerald-100 text-emerald-600 rounded-lg hover:bg-emerald-200" title="Thêm từ"><Plus className="w-4 h-4" /></button>
                <button onClick={handleSort} className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300" title="Sắp xếp A-Z"><ArrowDownAZ className="w-4 h-4" /></button>
                <button onClick={handleDeduplicate} className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300" title="Lọc trùng"><RefreshCw className="w-4 h-4" /></button>
                <button onClick={handleTestConflict} className={`p-2 rounded-lg hover:bg-amber-200 transition-colors ${isTesting ? 'bg-amber-200 text-amber-700' : 'bg-amber-100 text-amber-600'}`} title="Kiểm tra xung đột (Test)"><AlertTriangle className="w-4 h-4" /></button>
                
                <div className="w-px h-5 bg-slate-300 dark:bg-slate-600 mx-1"></div>
                
                {selectedIds.size > 0 ? (
                    <>
                        <button onClick={handleCopySelected} className="p-2 bg-indigo-100 text-indigo-600 rounded-lg hover:bg-indigo-200" title="Copy dòng đã chọn"><Copy className="w-4 h-4" /></button>
                        <button onClick={handleDeleteSelected} className="p-2 bg-rose-100 text-rose-600 rounded-lg hover:bg-rose-200" title="Xóa dòng đã chọn"><Trash2 className="w-4 h-4" /></button>
                    </>
                ) : (
                    <button onClick={handleDeleteAll} className="p-2 bg-rose-50 text-rose-500 rounded-lg hover:bg-rose-100" title="Xóa tất cả"><Trash2 className="w-4 h-4" /></button>
                )}
            </div>

            {/* Table */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
                <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-700/50 sticky top-0 z-10">
                        <tr>
                            <th className="px-3 py-2 rounded-l-lg w-10 text-center cursor-pointer" onClick={handleSelectAll}>
                                {paginated.length > 0 && selectedIds.size >= paginated.length ? <CheckSquare className="w-4 h-4 mx-auto text-emerald-500" /> : <Square className="w-4 h-4 mx-auto" />}
                            </th>
                            <th className="px-3 py-2 w-1/3">Từ Gốc (Key)</th>
                            <th className="px-3 py-2 w-1/3">Nghĩa (Value)</th>
                            <th className="px-3 py-2 rounded-r-lg w-10 text-center">Xóa</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginated.map(row => (
                            <tr key={row.id} onClick={(e) => handleSelectRow(e, row.id)} className={`border-b border-slate-50 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group cursor-pointer ${selectedIds.has(row.id) ? 'bg-emerald-50/50 dark:bg-emerald-900/20' : ''}`}>
                                <td className="px-3 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                                    <button onClick={(e) => handleSelectRow(e, row.id)} className="text-slate-400 hover:text-emerald-500">
                                        {selectedIds.has(row.id) ? <CheckSquare className="w-4 h-4 text-emerald-500" /> : <Square className="w-4 h-4" />}
                                    </button>
                                </td>
                                {row.isComment ? (
                                    <td colSpan={2} className="px-2 py-1">
                                        <input 
                                            className="w-full bg-transparent text-slate-400 italic outline-none py-1" 
                                            value={row.key} 
                                            onChange={e => handleEdit(row.id, 'key', e.target.value)}
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    </td>
                                ) : (
                                    <>
                                        <td className="px-2 py-1 relative">
                                            <input 
                                                className={`w-full bg-transparent font-bold outline-none py-1 focus:bg-white dark:focus:bg-slate-900 rounded px-1 ${row.conflict ? 'text-rose-600 dark:text-rose-400' : 'text-indigo-600 dark:text-indigo-400'}`}
                                                value={row.key}
                                                onChange={e => handleEdit(row.id, 'key', e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                placeholder="Key"
                                            />
                                            {row.conflict && (
                                                <span className="absolute right-2 top-2 text-rose-500" title={row.conflict}><AlertTriangle className="w-3 h-3" /></span>
                                            )}
                                        </td>
                                        <td className="px-2 py-1">
                                            <input 
                                                className="w-full bg-transparent text-slate-700 dark:text-slate-300 outline-none py-1 focus:bg-white dark:focus:bg-slate-900 rounded px-1"
                                                value={row.value}
                                                onChange={e => handleEdit(row.id, 'value', e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                placeholder="Value"
                                            />
                                        </td>
                                    </>
                                )}
                                <td className="px-2 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                                    <button onClick={() => handleDelete(row.id)} className="opacity-0 group-hover:opacity-100 text-rose-400 hover:text-rose-600 transition-opacity">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {paginated.length === 0 && (
                            <tr><td colSpan={4} className="text-center py-8 text-slate-400 italic">Không tìm thấy dữ liệu</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="p-2 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center text-xs text-slate-500">
                    <button disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))} className="px-3 py-1 bg-slate-100 dark:bg-slate-700 rounded disabled:opacity-50 hover:bg-slate-200">Trước</button>
                    <span>Trang {page + 1} / {totalPages}</span>
                    <button disabled={page >= totalPages - 1} onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} className="px-3 py-1 bg-slate-100 dark:bg-slate-700 rounded disabled:opacity-50 hover:bg-slate-200">Sau</button>
                </div>
            )}
        </div>
    );
};

export const KnowledgePage: React.FC<KnowledgePageProps> = (props) => {
    const [viewMode, setViewMode] = useState<'table' | 'text'>('table');
    const [uploadFiles, setUploadFiles] = useState<File[] | null>(null);
    const [showUploadModal, setShowUploadModal] = useState(false);

    const handleLocalDictionaryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        setUploadFiles(Array.from(files));
        setShowUploadModal(true);
        e.target.value = '';
    };

    const processUpload = async (mode: 'append' | 'overwrite') => {
        if (!uploadFiles) return;
        
        let combinedContent = mode === 'append' ? (props.additionalDictionary || "") : "";
        
        try {
            for (let i = 0; i < uploadFiles.length; i++) {
                const content = await readFileAsText(uploadFiles[i]);
                combinedContent += (combinedContent ? "\n" : "") + content;
            }
            
            // Auto deduplicate and sort
            const processedContent = processDictionary(combinedContent);
            
            props.setAdditionalDictionary(processedContent);
            props.setDictTab('custom');
            setShowUploadModal(false);
            setUploadFiles(null);
        } catch(e: any) { 
            console.error(e);
            props.addToast(`Lỗi đọc file: ${e.message}`, 'error'); 
        }
    };

    return (
        <div className="p-4 md:p-6 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 h-full animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Left Column: Context & Dictionary */}
            <div className="flex flex-col gap-4">
                
                {/* 1. Context Section */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 flex-1 flex flex-col min-h-[350px]">
                    <div className="flex justify-between items-center mb-3">
                        <h3 className="text-base font-display font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-amber-500" /> Ngữ Cảnh (Context)
                        </h3>
                        <div className="flex gap-1">
                            <button onClick={props.handleContextDownload} className="p-1.5 hover:bg-amber-50 dark:hover:bg-amber-900/30 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg transition-colors" title="Tải về"><Download className="w-3.5 h-3.5" /></button>
                            <label className="p-1.5 hover:bg-amber-50 dark:hover:bg-amber-900/30 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg transition-colors cursor-pointer" title="Tải lên">
                                <Upload className="w-3.5 h-3.5" />
                                <input type="file" accept=".txt,.docx,.doc,.pdf" className="hidden" onChange={props.handleContextFileUpload} />
                            </label>
                        </div>
                    </div>
                    
                    <textarea 
                        className="flex-1 w-full bg-amber-50/30 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/30 rounded-xl p-3 text-xs font-mono text-slate-700 dark:text-slate-300 resize-none outline-none focus:ring-2 focus:ring-amber-200 dark:focus:ring-amber-800 transition-all custom-scrollbar leading-relaxed" 
                        placeholder="Nhập thông tin bối cảnh, tóm tắt cốt truyện, quan hệ nhân vật..." 
                        value={props.storyInfo.contextNotes || ''} 
                        onChange={e => props.setStoryInfo({...props.storyInfo, contextNotes: e.target.value})}
                    />

                    <div className="grid grid-cols-2 gap-2 mt-3">
                        <button onClick={() => props.setShowNameAnalysisModal(true)} disabled={props.isAnalyzingNames} className="py-2.5 bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded-xl text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-all">
                             {props.isAnalyzingNames ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Microscope className="w-3.5 h-3.5" />} Phân Tích Sâu
                        </button>

                    </div>
                    {props.storyInfo.contextNotes?.includes("[HỆ THỐNG: CHẾ ĐỘ TỔNG HỢP THÔ (LOCAL MERGE)]") && (
                        <button onClick={props.handleRefineContext} disabled={props.isRefiningContext} className="mt-2 py-2 w-full bg-amber-100 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/60 rounded-xl text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-all">
                            {props.isRefiningContext ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Hợp Nhất Ngữ Cảnh Thô
                        </button>
                    )}
                </div>

                {/* 2. Dictionary Section */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 flex-1 flex flex-col min-h-[450px]">
                    <div className="flex justify-between items-center mb-3">
                        <h3 className="text-base font-display font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                            <BookA className="w-4 h-4 text-emerald-500" /> Từ Điển (Glossary)
                        </h3>
                        <div className="flex gap-2 items-center">
                            <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
                                <button onClick={() => setViewMode('table')} className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${viewMode === 'table' ? 'bg-white dark:bg-slate-700 shadow text-emerald-600' : 'text-slate-400'}`}>Table</button>
                                <button onClick={() => setViewMode('text')} className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${viewMode === 'text' ? 'bg-white dark:bg-slate-700 shadow text-emerald-600' : 'text-slate-400'}`}>Raw</button>
                            </div>
                            <div className="w-px h-3 bg-slate-200 dark:bg-slate-700"></div>
                            <button onClick={() => props.setDictTab(props.dictTab === 'custom' ? 'default' : 'custom')} className="text-[10px] font-bold px-2 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-lg border border-emerald-100 dark:border-emerald-900/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50">
                                {props.dictTab === 'custom' ? "Mặc định" : "Tùy chỉnh"}
                            </button>
                            <button onClick={props.onOpenGlobalReplace} className="text-[10px] font-bold px-2 py-1 bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 rounded-lg border border-sky-100 dark:border-sky-900/50 hover:bg-sky-100 dark:hover:bg-sky-900/50 flex items-center gap-1" title="Tìm và thay thế chính xác trong bản dịch">
                                <Search className="w-3 h-3" /> Tìm & Thay
                            </button>
                            <button onClick={props.handleDictionaryEnforce} className="text-[10px] font-bold px-2 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg border border-indigo-100 dark:border-indigo-900/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50" title="Áp dụng từ điển lên các file đã chọn">
                                Áp dụng
                            </button>
                            <label className="p-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg transition-colors cursor-pointer">
                                <Upload className="w-3.5 h-3.5" />
                                <input type="file" multiple accept=".txt,.docx,.doc,.pdf" className="hidden" onChange={handleLocalDictionaryUpload} />
                            </label>
                        </div>
                    </div>

                    <div className="flex-1 min-h-0">
                        {props.dictTab === 'custom' ? (
                            viewMode === 'table' ? (
                                <GlossaryTable content={props.additionalDictionary} onChange={props.setAdditionalDictionary} setConfirmModal={props.setConfirmModal} />
                            ) : (
                                <textarea 
                                    className="w-full h-full bg-emerald-50/30 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-900/30 rounded-xl p-3 text-xs font-mono text-slate-700 dark:text-slate-300 resize-none outline-none focus:ring-2 focus:ring-emerald-200 dark:focus:ring-emerald-800 transition-all custom-scrollbar whitespace-pre leading-relaxed" 
                                    placeholder="Mỗi dòng một từ: Trung=Việt" 
                                    value={props.additionalDictionary} 
                                    onChange={e => props.setAdditionalDictionary(e.target.value)} 
                                />
                            )
                        ) : (
                            <textarea 
                                className="w-full h-full bg-slate-50 dark:bg-slate-800 border-0 rounded-xl p-3 text-xs font-mono text-slate-500 dark:text-slate-400 resize-none outline-none custom-scrollbar leading-relaxed" 
                                value={DEFAULT_DICTIONARY} 
                                readOnly 
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Right Column: Prompt Engineering */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col h-full min-h-[600px]">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-base font-display font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-indigo-500" /> Prompt Engineering
                    </h3>
                    <div className="flex gap-2">
                         <button onClick={() => props.setViewOriginalPrompt(!props.viewOriginalPrompt)} className="p-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition-colors" title={props.viewOriginalPrompt ? "Quay lại" : "Xem gốc"}>
                             {props.viewOriginalPrompt ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                         </button>
                         <label className="p-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition-colors cursor-pointer" title="Load Prompt">
                             <Upload className="w-4 h-4" />
                             <input type="file" accept=".txt,.docx,.doc" className="hidden" onChange={props.handlePromptUpload} />
                         </label>
                         {!props.viewOriginalPrompt && <button onClick={props.resetPrompt} className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-900/30 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors" title="Reset"><RefreshCw className="w-4 h-4" /></button>}
                    </div>
                </div>

                {/* Improved Editor Area */}
                <div className="flex-1 relative mb-3 min-h-[400px] rounded-xl border-2 border-slate-200 dark:border-slate-700 overflow-hidden bg-[#f8fafc] dark:bg-slate-950 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100 dark:focus-within:ring-indigo-900 transition-all group">
                     <textarea 
                        className="absolute inset-0 w-full h-full bg-transparent p-4 text-xs font-mono text-slate-800 dark:text-slate-200 resize-none outline-none custom-scrollbar whitespace-pre-wrap leading-6" 
                        placeholder="Nội dung Prompt..." 
                        value={props.viewOriginalPrompt ? DEFAULT_PROMPT : props.promptTemplate} 
                        onChange={e => !props.viewOriginalPrompt && props.setPromptTemplate(e.target.value)}
                        readOnly={props.viewOriginalPrompt}
                        spellCheck={false}
                    />
                </div>
                
                <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                        <Zap className="w-4 h-4 text-indigo-500" />
                        <label className="text-sm font-bold text-slate-700 dark:text-slate-300">System Instruction</label>
                    </div>
                    <textarea 
                        className="w-full h-24 p-3 rounded-xl bg-[#f8fafc] dark:bg-slate-950 border-2 border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none resize-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900 transition-all custom-scrollbar whitespace-pre-wrap leading-6"
                        placeholder="Nội dung System Instruction (Không bắt buộc)..." 
                        value={props.systemInstruction} 
                        onChange={e => props.setSystemInstruction(e.target.value)}
                        spellCheck={false}
                    />
                </div>

                <button onClick={() => props.setShowPromptDesigner(true)} disabled={props.isOptimizingPrompt} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-200/50 transition-all flex items-center justify-center gap-2">
                    {props.isOptimizingPrompt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />} 
                    {props.isOptimizingPrompt ? "Đang Tối Ưu..." : "Tối Ưu Hóa Prompt (AI Architect)"}
                </button>
            </div>

            {/* Upload Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-700">
                            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                <Upload className="w-5 h-5 text-emerald-500" />
                                Tải lên từ điển
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                Bạn muốn xử lý {uploadFiles?.length} file từ điển này như thế nào?
                            </p>
                        </div>
                        <div className="p-5 flex flex-col gap-3">
                            <button 
                                onClick={() => processUpload('append')}
                                className="w-full text-left p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
                            >
                                <div className="font-bold text-emerald-700 dark:text-emerald-400">Thêm nối tiếp (Append)</div>
                                <div className="text-xs text-emerald-600/80 dark:text-emerald-500 mt-1">Giữ nguyên từ điển cũ, thêm các từ mới vào và tự động lọc trùng.</div>
                            </button>
                            <button 
                                onClick={() => processUpload('overwrite')}
                                className="w-full text-left p-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
                            >
                                <div className="font-bold text-rose-700 dark:text-rose-400">Ghi đè (Overwrite)</div>
                                <div className="text-xs text-rose-600/80 dark:text-rose-500 mt-1">Xóa toàn bộ từ điển cũ và thay thế bằng nội dung từ file mới.</div>
                            </button>
                        </div>
                        <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex justify-end">
                            <button 
                                onClick={() => { setShowUploadModal(false); setUploadFiles(null); }}
                                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                            >
                                Hủy bỏ
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
