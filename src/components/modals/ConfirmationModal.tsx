import React from 'react';

export interface ConfirmationModalProps { isOpen: boolean; title: string; message: string; onConfirm: () => void; onCancel: () => void; isDanger?: boolean; confirmText?: string; }
export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({ isOpen, title, message, onConfirm, onCancel, isDanger, confirmText }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[170] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 p-6 text-center">
                <h3 className="font-bold text-xl text-slate-800 mb-2">{title}</h3>
                <p className="text-sm text-slate-600 mb-6">{message}</p>
                <div className="flex gap-3">
                    <button onClick={onCancel} className="flex-1 py-3 text-slate-500 font-bold bg-slate-100 rounded-xl">Hủy</button>
                    <button onClick={onConfirm} className={`flex-1 py-3 text-white font-bold rounded-xl ${isDanger ? 'bg-rose-500' : 'bg-sky-500'}`}>{confirmText || 'Xác Nhận'}</button>
                </div>
            </div>
        </div>
    );
}
