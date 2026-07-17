import React, { useState, useRef } from 'react';
import { FileItem } from '../types';
import { Upload, Sparkles, Wand2, FileArchive, Download, FileText, Book, Image as ImageIcon, X } from 'lucide-react';
import { PromptFixPage } from './PromptFixPage';

interface TitleNormalizationPageProps {
    files: FileItem[];
    setFilesSafe?: (files: FileItem[] | ((prev: FileItem[]) => FileItem[])) => void;
    handleTranslatedFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleTitleNormalization: (scope: 'all' | 'selected') => void;
    handleManualCleanup: (scope: 'all' | 'selected') => void;
    handleRemoveJunk: (scope: 'all' | 'selected') => void;
    handleCustomErrorCorrection?: (prompt: string, scope: 'all' | 'selected', imageBase64?: string) => void;
    handleAnalyzeCustomError?: (prompt: string, scope: 'all' | 'selected', imageBase64?: string) => Promise<string>;
    handleDownloadMerged: () => void;
    handleDownloadEpub: () => void;
    handleDownloadTranslatedZip: () => void;
    selectedFiles: Set<string>;
    handleSelectFile: (id: string, shiftKey: boolean) => void;
    handleRemoveFile: (id: string) => void;
    isProcessing: boolean;
    isCustomFixing?: boolean;
    isNormalizingTitles?: boolean;
    stopTitleNormalization: () => void;
    stopCustomFixing: () => void;
    autoAnalyzeStatus?: string;
    selectAll: () => void;
    addToast: (message: string, type: 'success' | 'error' | 'info') => void;
    fixErrorState?: any;
    setFixErrorState?: any;
    storyInfo?: any;
    addLog?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const TitleNormalizationPage: React.FC<TitleNormalizationPageProps> = (props) => {
    const hasSelection = props.selectedFiles.size > 0;
    const [subTab, setSubTab] = useState<'hauto' | 'fix'>('hauto');

    return (
        <div className="flex flex-col h-full p-4 md:p-8 max-w-5xl mx-auto w-full gap-6 overflow-y-auto custom-scrollbar pb-24">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800 shrink-0">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent flex items-center gap-3">
                        <Wand2 className="w-8 h-8 text-purple-600" />
                        Sửa Lỗi & Hậu Kỳ
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm md:text-base max-w-2xl">
                        Xử lý hàng loạt các file đã dịch: Sửa lỗi theo yêu cầu, chuẩn hóa tiêu đề chương, định dạng sách in, lọc rác và xuất bản. Các file đang xử lý có thể xem tại tab Biên Tập.
                    </p>
                </div>
                
                <label className="flex items-center justify-center gap-2 px-6 py-3 md:py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-lg shadow-indigo-200/50 transition-all active:scale-95 cursor-pointer text-sm md:text-base whitespace-nowrap w-full md:w-auto">
                    <Upload className="w-5 h-5" />
                    <span>Tải File Đã Dịch</span>
                    <input 
                        type="file" 
                        multiple 
                        accept=".txt,.zip,.epub,.docx,.doc,.pdf" 
                        className="hidden" 
                        onChange={props.handleTranslatedFileUpload} 
                    />
                </label>
            </div>

            {/* Sub-tabs switch */}
            <div className="flex gap-2">
                <button 
                    onClick={() => setSubTab('hauto')} 
                    className={`px-4 py-2 rounded-xl font-medium text-sm transition-colors ${subTab === 'hauto' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'}`}
                >
                    Đóng Gói & Chuẩn Hóa
                </button>
                <button 
                    onClick={() => setSubTab('fix')} 
                    className={`px-4 py-2 rounded-xl font-medium text-sm transition-colors ${subTab === 'fix' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'}`}
                >
                    Sửa Lỗi & Dò Lỗi Từ Bản Dịch
                </button>
            </div>

            {/* Main Content Area */}
            {subTab === 'hauto' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Processing Tools */}
                    <div className="bg-white dark:bg-slate-900 p-6 md:p-8 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col gap-6">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                    <Wand2 className="w-5 h-5 text-emerald-500" /> Xử Lý Nội Dung
                                </h3>
                                {hasSelection && (
                                    <span className="text-xs font-medium px-3 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-full">
                                        Áp dụng cho {props.selectedFiles.size} file chọn
                                    </span>
                                )}
                            </div>
                            
                            <div className="grid grid-cols-1 gap-4">
                                <button 
                                    onClick={() => props.handleManualCleanup(hasSelection ? 'selected' : 'all')}
                                    disabled={props.isProcessing || props.isCustomFixing}
                                    className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 border border-slate-200 dark:border-slate-700 hover:border-emerald-200 dark:hover:border-emerald-800 transition-all group text-left"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform shrink-0">
                                        <Wand2 className="w-6 h-6 text-emerald-500" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-base">Định Dạng Chuẩn (Sách In)</div>
                                        <div className="text-xs opacity-70 mt-1">Sửa lỗi chính tả, khoảng trắng thừa, dấu câu theo chuẩn.</div>
                                    </div>
                                </button>

                                {props.isNormalizingTitles ? (
                                    <button 
                                        onClick={() => props.stopTitleNormalization()}
                                        className="flex items-center gap-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 transition-all group text-left w-full"
                                    >
                                        <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform shrink-0">
                                            <div className="w-6 h-6 border-2 border-rose-500/30 border-t-rose-500 rounded-full animate-spin"></div>
                                        </div>
                                        <div>
                                            <div className="font-bold text-base">Đang Chuẩn Hóa Tiêu Đề...</div>
                                            <div className="text-xs opacity-70 mt-1">Nhấn để dừng quá trình này.</div>
                                        </div>
                                    </button>
                                ) : (
                                    <button 
                                        onClick={() => props.handleTitleNormalization(hasSelection ? 'selected' : 'all')}
                                        disabled={props.isProcessing || props.isCustomFixing}
                                        className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-900/20 text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 border border-slate-200 dark:border-slate-700 hover:border-purple-200 dark:hover:border-purple-800 transition-all group text-left"
                                    >
                                        <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform shrink-0">
                                            <Sparkles className="w-6 h-6 text-purple-500" />
                                        </div>
                                        <div>
                                            <div className="font-bold text-base">Chuẩn Hóa Tiêu Đề</div>
                                            <div className="text-xs opacity-70 mt-1">Dùng AI sửa lại tiêu đề lộn xộn thành "Chương X: Tên Chương".</div>
                                        </div>
                                    </button>
                                )}

                                <button 
                                    onClick={() => props.handleRemoveJunk(hasSelection ? 'selected' : 'all')}
                                    disabled={props.isProcessing || props.isCustomFixing}
                                    className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-900/20 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 hover:border-rose-200 dark:hover:border-rose-800 transition-all group text-left"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform shrink-0">
                                        <FileArchive className="w-6 h-6 text-rose-500" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-base">Lọc Rác & Quảng Cáo</div>
                                        <div className="text-xs opacity-70 mt-1">Xóa các đoạn text rác, quảng cáo web, "convert by...".</div>
                                    </div>
                                </button>
                            </div>
                        </div>

                    {/* Export Tools */}
                    <div className="bg-white dark:bg-slate-900 p-6 md:p-8 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col gap-6">
                        <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                            <Download className="w-5 h-5 text-sky-500" /> Xuất Bản
                        </h3>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-full">
                            <button 
                                onClick={props.handleDownloadMerged}
                                className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-900/20 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 border border-slate-200 dark:border-slate-700 hover:border-sky-200 dark:hover:border-sky-800 transition-all active:scale-95"
                            >
                                <div className="w-14 h-14 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm">
                                    <FileText className="w-7 h-7" />
                                </div>
                                <div className="text-center">
                                    <span className="block font-bold text-base">Gộp TXT</span>
                                    <span className="text-xs opacity-70 mt-1">1 file duy nhất</span>
                                </div>
                            </button>

                            <button 
                                onClick={props.handleDownloadEpub}
                                className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-900/20 text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 border border-slate-200 dark:border-slate-700 hover:border-amber-200 dark:hover:border-amber-800 transition-all active:scale-95"
                            >
                                <div className="w-14 h-14 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm">
                                    <Book className="w-7 h-7" />
                                </div>
                                <div className="text-center">
                                    <span className="block font-bold text-base">Sách EPUB</span>
                                    <span className="text-xs opacity-70 mt-1">Đọc trên điện thoại</span>
                                </div>
                            </button>

                            <button 
                                onClick={props.handleDownloadTranslatedZip}
                                className="col-span-1 sm:col-span-2 flex flex-row items-center justify-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-800 transition-all active:scale-95"
                            >
                                <div className="w-12 h-12 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm">
                                    <FileArchive className="w-6 h-6" />
                                </div>
                                <div className="text-left">
                                    <span className="block font-bold text-base">Tải ZIP</span>
                                    <span className="text-xs opacity-70 mt-0.5">Giữ nguyên từng chương rời</span>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="h-full min-h-[600px] flex flex-col">
                     <PromptFixPage 
                         files={props.files}
                         setFilesSafe={props.setFilesSafe || (() => {})}
                         handleTranslatedFileUpload={props.handleTranslatedFileUpload}
                         addToast={props.addToast}
                         state={props.fixErrorState || {}}
                         setState={props.setFixErrorState || (() => {})}
                         storyInfo={props.storyInfo}
                         addLog={props.addLog}
                     />
                </div>
            )}
        </div>
    );
};
