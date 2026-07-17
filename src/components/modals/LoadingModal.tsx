import React from 'react';
import { FileText } from 'lucide-react';

export interface LoadingModalProps {
    isOpen: boolean;
    progress: { current: number; total: number; message: string };
}

export const LoadingModal: React.FC<LoadingModalProps> = ({ isOpen, progress }) => {
    if (!isOpen) return null;
    const percent = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;
    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl shadow-2xl p-8 flex flex-col items-center max-w-sm w-full animate-in zoom-in-95 duration-300">
                <div className="relative mb-6">
                    <div className="w-20 h-20 rounded-full border-4 border-indigo-100 border-t-indigo-500 animate-spin"></div>
                    <FileText className="absolute inset-0 m-auto w-8 h-8 text-indigo-500 animate-pulse" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-2">Đang Xử Lý...</h3>
                <p className="text-sm text-slate-500 mb-6 text-center animate-pulse">{progress.message}</p>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                    <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300" style={{ width: `${percent}%` }}></div>
                </div>
                <div className="flex justify-between w-full text-xs font-bold text-slate-400">
                    {progress.total === 100 ? (
                        <span>{Math.round(progress.current)}%</span> 
                    ) : (
                        <span>{progress.current} / {progress.total}</span> 
                    )}
                    <span>{percent}%</span>
                </div>
            </div>
        </div>
    );
};
