import React, { useState } from 'react';
import { FileItem } from '../types';
import { RefreshCw, Search, X, CheckCircle, AlertTriangle } from 'lucide-react';

interface GlobalReplaceModalProps {
    isOpen: boolean;
    onClose: () => void;
    files: FileItem[];
    setFilesSafe: (files: FileItem[] | ((prev: FileItem[]) => FileItem[])) => void;
    addToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const GlobalReplaceModal: React.FC<GlobalReplaceModalProps> = ({ isOpen, onClose, files, setFilesSafe, addToast }) => {
    const [replacePairs, setReplacePairs] = useState([{ wrong: '', right: '' }]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [results, setResults] = useState<{ totalFilesChanged: number; totalReplacements: number } | null>(null);

    if (!isOpen) return null;

    const handleAddPair = () => setReplacePairs([...replacePairs, { wrong: '', right: '' }]);
    const handleUpdatePair = (index: number, field: 'wrong' | 'right', value: string) => {
        const newPairs = [...replacePairs];
        newPairs[index][field] = value;
        setReplacePairs(newPairs);
    };
    const handleRemovePair = (index: number) => {
        setReplacePairs(replacePairs.filter((_, i) => i !== index));
    };

    const handleApply = () => {
        const validPairs = replacePairs.filter(p => p.wrong.trim() && p.wrong !== p.right);
        if (validPairs.length === 0) {
            addToast("Vui lòng nhập ít nhất một cụm từ cần thay thế hợp lệ.", 'error');
            return;
        }

        setIsProcessing(true);
        setResults(null);

        // Process in a slight delay to allow UI to update
        setTimeout(() => {
            let totalFilesChanged = 0;
            let totalReplacements = 0;
            const newFiles = [...files];

            for (let i = 0; i < newFiles.length; i++) {
                if (newFiles[i].translatedContent) {
                    let text = newFiles[i].translatedContent as string;
                    let fileChanged = false;
                    
                    // Sort descending by length so longer phrases get replaced first
                    const sortedPairs = [...validPairs].sort((a, b) => b.wrong.length - a.wrong.length);

                    sortedPairs.forEach(pair => {
                        const wrong = pair.wrong.trim();
                        const right = pair.right.trim();
                        const escaped = wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        
                        // Exact match with boundary: ensures we don't accidentally replace a substring
                        // e.g., 'ách' will not replace the 'ách' inside 'sách'
                        const regexExact = new RegExp(`(?<![A-Za-zÀ-ỹ0-9_])` + escaped + `(?![A-Za-zÀ-ỹ0-9_])`, 'g');
                        
                        const matches = text.match(regexExact);
                        if (matches && matches.length > 0) {
                            totalReplacements += matches.length;
                            text = text.replace(regexExact, () => right);
                            fileChanged = true;
                        }
                    });

                    if (fileChanged) {
                        newFiles[i] = { ...newFiles[i], translatedContent: text };
                        totalFilesChanged++;
                    }
                }
            }

            setFilesSafe(newFiles);
            setResults({ totalFilesChanged, totalReplacements });
            setIsProcessing(false);
            
            if (totalReplacements > 0) {
                addToast(`Đã thay thế ${totalReplacements} lần trong ${totalFilesChanged} file.`, "success");
            } else {
                addToast("Không tìm thấy cụm từ nào cần thay thế trong bản dịch.", "info");
            }
        }, 100);
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 pb-20 sm:pb-6">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-full">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-xl font-display font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                            <Search className="w-5 h-5 text-indigo-600 dark:text-indigo-400" /> Đồng Bộ Thay Thế
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Thay thế chính xác cụm từ trong toàn bộ các file đã dịch (không sửa dính từ, VD: thay "ách" sẽ không dính "sách")
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"><X className="w-5 h-5" /></button>
                </div>

                <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
                    <div className="p-4 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-xl text-sm mb-6 flex gap-3">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        <p>Các từ được nhập sẽ được thay thế <strong>chính xác</strong> theo ranh giới từ (word boundary). Chức năng này tiện dùng khi vừa đổi từ trong từ điển/ngữ cảnh và kết hợp cập nhật lại những chương cũ đã lỡ dịch sai.</p>
                    </div>

                    <div className="space-y-4">
                        {replacePairs.map((pair, idx) => (
                            <div key={idx} className="flex flex-col sm:flex-row gap-3 items-center">
                                <div className="flex-1 w-full relative">
                                    <input 
                                        type="text" 
                                        placeholder="Từ cũ (Bị sai)" 
                                        value={pair.wrong} 
                                        onChange={e => handleUpdatePair(idx, 'wrong', e.target.value)}
                                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-rose-500 dark:text-slate-200"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-rose-500">Sai</span>
                                </div>
                                <span className="text-slate-400 hidden sm:block">➔</span>
                                <div className="flex-1 w-full relative">
                                    <input 
                                        type="text" 
                                        placeholder="Từ mới (Đúng)" 
                                        value={pair.right} 
                                        onChange={e => handleUpdatePair(idx, 'right', e.target.value)}
                                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500 dark:text-slate-200"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-500">Đúng</span>
                                </div>
                                {replacePairs.length > 1 && (
                                    <button onClick={() => handleRemovePair(idx)} className="p-2 sm:p-2.5 w-full sm:w-auto text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30 dark:hover:text-rose-400 rounded-xl transition-all">
                                        <X className="w-5 h-5 mx-auto" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>

                    <button onClick={handleAddPair} className="mt-4 px-4 py-2 text-sm font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-all border border-dashed border-indigo-200 dark:border-indigo-800 w-full">
                        + Thêm từ cần thay thế
                    </button>

                    {results && (
                        <div className="mt-8 p-4 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 flex flex-col items-center justify-center gap-2 text-center animate-in fade-in slide-in-from-bottom-4">
                            <CheckCircle className="w-8 h-8" />
                            <h3 className="font-bold text-lg">Đồng bộ hoàn tất</h3>
                            <p className="text-sm font-medium opacity-90">Đã thay thế thành công <strong>{results.totalReplacements}</strong> vị trí trong <strong>{results.totalFilesChanged}</strong> file.</p>
                        </div>
                    )}
                </div>

                <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-wrap gap-4 justify-end">
                    <button onClick={onClose} className="px-6 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-bold transition-all shadow-sm">
                        Đóng
                    </button>
                    <button onClick={handleApply} disabled={isProcessing} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all shadow-md flex items-center gap-2">
                        {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Đồng Bộ Toàn Cục
                    </button>
                </div>
            </div>
        </div>
    );
};
