import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export interface TagInputProps { label: string; icon: React.ReactNode; options: string[]; selected: string[]; onChange: (selected: string[]) => void; placeholder?: string; }
export const TagInput: React.FC<TagInputProps> = ({ label, icon, options, selected = [], onChange, placeholder }) => { 
    const [inputValue, setInputValue] = useState(''); 
    const [showOptions, setShowOptions] = useState(false); 
    const containerRef = useRef<HTMLDivElement>(null); 
    const safeSelected = Array.isArray(selected) ? selected : [];
    const handleAdd = (val: string) => { 
        const values = val.split(/[,;]+/).map(v => v.trim()).filter(v => v);
        const newSelected = [...safeSelected];
        values.forEach(v => { if (v && !newSelected.includes(v)) newSelected.push(v); });
        if (newSelected.length !== safeSelected.length) onChange(newSelected);
        setInputValue(''); setShowOptions(false); 
    }; 
    const handleRemove = (val: string) => { onChange(safeSelected.filter(i => i !== val)); }; 
    const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(inputValue); } }; 
    useEffect(() => { const handleClickOutside = (event: MouseEvent) => { if (containerRef.current && !containerRef.current.contains(event.target as Node)) setShowOptions(false); }; document.addEventListener('mousedown', handleClickOutside); return () => document.removeEventListener('mousedown', handleClickOutside); }, []); 
    const filteredOptions = options.filter(opt => !safeSelected.includes(opt) && opt.toLowerCase().includes(inputValue.toLowerCase())); 
    return ( <div className="space-y-1.5 relative" ref={containerRef}> <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5"> {icon} {label} </label> <div className="min-h-[38px] px-2 py-1.5 bg-white border border-slate-200 rounded-xl focus-within:ring-2 focus-within:ring-sky-200 focus-within:border-sky-300 transition-all flex flex-wrap gap-1.5 shadow-sm"> {safeSelected.map(tag => ( <span key={tag} className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-bold border border-slate-200"> {tag} <button onClick={() => handleRemove(tag)} className="hover:text-rose-500"><X className="w-3 h-3" /></button> </span> ))} <input type="text" className="flex-1 min-w-[60px] bg-transparent outline-none text-xs py-0.5" placeholder={safeSelected.length === 0 ? placeholder : ""} value={inputValue} onChange={e => { setInputValue(e.target.value); setShowOptions(true); }} onFocus={() => setShowOptions(true)} onKeyDown={handleKeyDown} /> </div> {showOptions && (inputValue || filteredOptions.length > 0) && ( <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-48 overflow-y-auto custom-scrollbar p-1"> {filteredOptions.length > 0 ? ( filteredOptions.map(opt => ( <button key={opt} onClick={() => handleAdd(opt)} className="w-full text-left px-3 py-1.5 text-xs text-slate-600 hover:bg-sky-50 hover:text-sky-700 rounded-lg transition-colors" > {opt} </button> )) ) : ( inputValue && ( <button onClick={() => handleAdd(inputValue)} className="w-full text-left px-3 py-1.5 text-xs text-sky-600 hover:bg-sky-50 rounded-lg font-bold"> Thêm mới "{inputValue}" </button> ) )} </div> )} </div> ); 
};
