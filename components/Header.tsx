
import React, { useState, useEffect } from 'react';
import { 
    Cpu, RefreshCw, Zap, Clock, Timer, CheckCircle, HelpCircle, 
    Terminal, FileText, Loader2, AlertCircle,
    Activity, Moon, Sun, ChevronUp, ChevronDown, 
    Scale, HardDrive, Maximize, Minimize,
    Ban, Hourglass
} from 'lucide-react';
import { APP_FULL_TITLE } from '../changelog';
import { ModelQuota, BatchLimits, RatioLimits } from '../types';
import { TIER_MODELS } from '../constants';

// --- LIVE TIMER COMPONENT (ISOLATED FOR PERFORMANCE) ---
const LiveTimer = ({ startTime, endTime }: { startTime: number, endTime: number | null }) => {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (endTime) return;
        
        // Update every second
        const intervalId = setInterval(() => {
            setNow(Date.now());
        }, 1000);
        return () => clearInterval(intervalId);
    }, [startTime, endTime]);

    const targetTime = endTime || now;
    const diff = Math.max(0, Math.floor((targetTime - startTime) / 1000));
    
    const h = Math.floor(diff / 3600).toString().padStart(2, '0');
    const m = Math.floor((diff % 3600) / 60).toString().padStart(2, '0');
    const s = (diff % 60).toString().padStart(2, '0');

    return (
        <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-bold min-w-[60px]">
            <Timer className={`w-3 h-3 ${!endTime ? 'animate-pulse' : ''}`} />
            <span>{h}:{m}:{s}</span>
        </div>
    );
};

const CustomNumberInput = ({ value, onChange, className = "", step = 1, min, max, widthClass = "w-14" }: any) => {
    const handleIncrement = () => {
        const val = parseFloat(value) || 0;
        let next = val + step;
        if (max !== undefined && next > max) next = max;
        onChange(next);
    };
    const handleDecrement = () => {
        const val = parseFloat(value) || 0;
        let next = val - step;
        if (min !== undefined && next < min) next = min;
        onChange(next);
    };
    
    const handleChange = (e: any) => {
        if (e.target.value === '') {
            onChange('');
            return;
        }
        let val = parseFloat(e.target.value);
        if (max !== undefined && val > max) val = max;
        if (min !== undefined && val < min) val = min;
        onChange(val);
    };
    
    return (
        <div className={`relative flex items-center ${widthClass}`}>
            <input 
                type="number" 
                className={`config-input w-full pr-3.5 ${className}`} 
                value={value} 
                onChange={handleChange} 
                step={step}
                min={min}
                max={max}
            />
            <div className="absolute right-0 top-0 bottom-0 flex flex-col border-l border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 rounded-r overflow-hidden w-3.5 opacity-80 hover:opacity-100">
                <button onClick={handleIncrement} className="flex-1 flex items-center justify-center text-[7px] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600 leading-none">▲</button>
                <div className="h-px w-full bg-slate-200 dark:bg-slate-700"></div>
                <button onClick={handleDecrement} className="flex-1 flex items-center justify-center text-[7px] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600 leading-none">▼</button>
            </div>
        </div>
    );
};

interface HeaderProps {
    stats: any;
    showLogs: boolean;
    setShowLogs: (v: boolean) => void;
    showSettings: boolean;
    setShowSettings: (v: boolean) => void;
    onShowChangelog: () => void;
    onShowIntro: () => void;
    enabledModels: string[];
    modelConfigs: ModelQuota[];
    modelUsages: any;
    toggleModel: (id: string) => void;
    handleManualResetQuota: () => void;
    handleTestModel: (id: string) => void;
    testingModelId: string | null;
    startTime: number | null;
    endTime: number | null;
    hasLogErrors: boolean;
    progressPercentage?: number; 
    batchLimits: BatchLimits;
    setBatchLimits: React.Dispatch<React.SetStateAction<BatchLimits>>;
    ratioLimits: RatioLimits; // Added Ratio Limits
    setRatioLimits: React.Dispatch<React.SetStateAction<RatioLimits>>; // Added Ratio Limits Setter
    concurrency: number | 'auto';
    setConcurrency: React.Dispatch<React.SetStateAction<number | 'auto'>>;
    isDarkMode?: boolean;
    toggleDarkMode?: () => void;
    onShowComicToNovel?: () => void;
}

export const Header: React.FC<HeaderProps> = (props) => {
    const [now, setNow] = useState(() => Date.now());
    const [isExpanded, setIsExpanded] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [estimatedTimeRemaining, setEstimatedTimeRemaining] = useState<string | null>(null);

    useEffect(() => {
        if (props.startTime && !props.endTime && props.progressPercentage && props.progressPercentage > 0 && props.progressPercentage < 100) {
            const interval = setInterval(() => {
                const elapsed = Date.now() - props.startTime!;
                const rate = props.progressPercentage! / elapsed; // percentage per ms
                const remainingPercentage = 100 - props.progressPercentage!;
                const remainingMs = remainingPercentage / rate;
                
                if (remainingMs > 0 && isFinite(remainingMs)) {
                    const seconds = Math.floor((remainingMs / 1000) % 60);
                    const minutes = Math.floor((remainingMs / (1000 * 60)) % 60);
                    const hours = Math.floor((remainingMs / (1000 * 60 * 60)));
                    setEstimatedTimeRemaining(`${hours > 0 ? hours + 'h ' : ''}${minutes}m ${seconds}s`);
                }
            }, 1000);
            return () => clearInterval(interval);
        } else {
            setTimeout(() => setEstimatedTimeRemaining(null), 0);
        }
    }, [props.startTime, props.endTime, props.progressPercentage]);

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 1000);
        const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => {
            clearInterval(interval);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, []);

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch((err) => console.error(err));
        } else {
            if (document.exitFullscreen) document.exitFullscreen();
        }
    };

    const formatNumber = (num: number) => new Intl.NumberFormat('vi-VN').format(num);
    const proModels = props.modelConfigs.filter(m => TIER_MODELS.PRO_POOL.includes(m.id));
    const flashModels = props.modelConfigs.filter(m => TIER_MODELS.FLASH_POOL.includes(m.id));
    
    const renderModelBadge = (config: ModelQuota) => {
        const isEnabled = props.enabledModels.includes(config.id);
        const usage = props.modelUsages[config.id] || { requestsToday: 0, recentRequests: [], isDepleted: false, cooldownUntil: 0 };
        const requestsToday = usage.requestsToday || 0;
        const recentReqs = usage.recentRequests || [];
        const currentRpmCount = recentReqs.filter((t: number) => now - t < 60000).length;
        const isRpmFull = currentRpmCount >= config.rpmLimit;
        const isDepleted = usage.isDepleted;
        
        // Calculate Wait Time
        const cooldownRemaining = Math.max(0, (usage.cooldownUntil || 0) - now);
        const isCoolingDown = cooldownRemaining > 0;

        return (
            <div key={config.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-md border transition-all whitespace-nowrap shadow-sm min-w-[140px]
                ${isDepleted ? 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900' : 
                  isCoolingDown ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900' :
                  isEnabled ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700' : 
                  'bg-slate-50 dark:bg-slate-900 border-transparent opacity-60 grayscale'}`}>
                
                {isDepleted ? <Ban className="w-3.5 h-3.5 text-rose-500 shrink-0" /> : <input type="checkbox" checked={isEnabled} onChange={() => props.toggleModel(config.id)} className="w-3.5 h-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer shrink-0"/>}

                <div className="flex flex-col w-full">
                    <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-bold ${isDepleted ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-200'}`} title={config.name}>
                            {config.name.replace('Gemini ', '')}
                        </span>
                        {isDepleted ? (
                            <span className="text-[8px] font-black text-rose-500 border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-1 rounded-sm leading-tight">HẾT</span>
                        ) : (
                            <button onClick={() => props.handleTestModel(config.id)} disabled={!!props.testingModelId} className="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-sky-600 transition-colors">
                                {props.testingModelId === config.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                            </button>
                        )}
                    </div>
                    
                    {/* Logic hiển thị Stats (Vẫn hiện khi Hết RPD) */}
                    {isCoolingDown && !isDepleted ? (
                        <div className="text-[10px] font-bold text-amber-600 dark:text-amber-500 flex items-center gap-1 animate-pulse mt-0.5">
                            <Hourglass className="w-2.5 h-2.5" /> Chờ {(cooldownRemaining/1000).toFixed(0)}s
                        </div>
                    ) : (
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                            <span className={isDepleted ? "text-rose-600 dark:text-rose-400 font-bold" : ""}>
                                {requestsToday}/{config.rpdLimit}
                            </span>
                            <span className={`font-bold ${isDepleted ? "text-rose-400" : isRpmFull ? "text-amber-600 animate-pulse" : "text-sky-600"}`}>
                                {currentRpmCount}/{config.rpmLimit} RPM
                            </span>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <header className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shrink-0 shadow-sm flex flex-col transition-colors duration-300 relative z-40">
            {/* Top Bar */}
            <div className="px-3 py-1.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                    <div className="bg-gradient-to-tr from-indigo-600 to-violet-600 p-1 rounded text-white shadow-sm"><Cpu className="w-3.5 h-3.5" /></div>
                    <div>
                        <h1 className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-none">{APP_FULL_TITLE}</h1>
                    </div>
                    <button onClick={props.onShowIntro} className="px-2 py-0.5 ml-2 text-[10px] font-bold bg-amber-100/50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-500 rounded border border-amber-200/50 dark:border-amber-800/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors">Về tác giả</button>
                    <button onClick={props.onShowChangelog} className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"><HelpCircle className="w-3.5 h-3.5" /></button>
                </div>
                
                <div className="flex items-center gap-1 relative z-50">
                    {props.startTime && (
                        <div className="hidden md:flex items-center gap-2 px-2 py-1 bg-slate-50 dark:bg-slate-800 rounded-full border border-slate-200 dark:border-slate-700 text-[10px] font-mono font-medium text-slate-600 dark:text-slate-300 shadow-sm">
                            <Clock className="w-3 h-3 text-sky-500" />
                            <LiveTimer startTime={props.startTime} endTime={props.endTime} />
                        </div>
                    )}
                    
                    <button onClick={props.toggleDarkMode} className="p-1.5 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-500">
                        {props.isDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    </button>

                    <button onClick={toggleFullScreen} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-500">
                        {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
                    </button>

                    <button onClick={() => props.setShowLogs(true)} className={`relative p-1.5 rounded ${props.showLogs ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600' : 'hover:bg-slate-100 text-slate-400'}`}>
                        <Terminal className="w-3.5 h-3.5" />
                        {props.hasLogErrors && <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-rose-500 rounded-full animate-ping" />}
                    </button>

                    <button onClick={() => setIsExpanded(!isExpanded)} className="p-1.5 rounded hover:bg-slate-100 text-slate-400">
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                </div>
            </div>

            {/* Expandable Area */}
            <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
                {/* Models & Stats */}
                <div className="px-3 py-2 overflow-x-auto no-scrollbar flex items-center gap-3">
                    <div className="flex items-center gap-2 shrink-0">
                        {proModels.map(renderModelBadge)}
                        <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 shrink-0 mx-1"></div>
                        {flashModels.map(renderModelBadge)}
                    </div>
                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 shrink-0 mx-1"></div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 shrink-0 text-[10px] bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded border border-slate-100 dark:border-slate-700">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                <FileText className="w-3 h-3" />
                                <span>Tổng:</span>
                            </div>
                            <span className="font-bold text-slate-700 dark:text-slate-200">{formatNumber(props.stats.total)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-sky-500 dark:text-sky-400">
                                <Activity className="w-3 h-3" />
                                <span>Xử lý:</span>
                            </div>
                            <span className="font-bold text-sky-700 dark:text-sky-300">{formatNumber(props.stats.processing)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-emerald-500 dark:text-emerald-400">
                                <CheckCircle className="w-3 h-3" />
                                <span>Xong:</span>
                            </div>
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">{formatNumber(props.stats.completed)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2" title="Tệp lỗi / Tệp đang chờ">
                            <div className="flex items-center gap-1.5 text-rose-500 dark:text-rose-400">
                                <AlertCircle className="w-3 h-3" />
                                <span>Lỗi/Chờ:</span>
                            </div>
                            <span className="font-bold text-rose-700 dark:text-rose-300">{props.stats.failed}/{props.stats.pending}</span>
                        </div>
                    </div>
                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 shrink-0 mx-1"></div>
                    <button onClick={props.handleManualResetQuota} className="px-2 py-1.5 text-[10px] font-bold text-slate-500 bg-white border border-slate-200 rounded hover:text-sky-600 flex items-center gap-1 whitespace-nowrap shadow-sm shrink-0">
                        <RefreshCw className="w-3 h-3" /> Reset Quota
                    </button>
                </div>

                {/* Config Bar */}
                <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 px-3 py-1.5 text-[10px]">
                    <div className="flex items-center gap-4 overflow-x-auto no-scrollbar whitespace-nowrap">
                        {/* Batch */}
                        <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1 font-bold text-slate-500 uppercase tracking-wider"><HardDrive className="w-3 h-3" /> Batch</div>
                            
                            {/* Concurrency Config */}
                            <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
                                <span className="font-bold text-teal-600 text-[10px]">Luồng</span>
                                <div className="flex items-center gap-1">
                                    <select 
                                        className="config-input text-teal-600 font-bold py-1 px-2 text-xs"
                                        value={props.concurrency === 'auto' ? 'auto' : 'manual'}
                                        onChange={(e) => props.setConcurrency(e.target.value === 'auto' ? 'auto' : 3)}
                                    >
                                        <option value="auto">Auto</option>
                                        <option value="manual">Tùy chỉnh</option>
                                    </select>
                                    {props.concurrency !== 'auto' && (
                                        <CustomNumberInput widthClass="w-14" className="text-teal-600 font-bold" value={props.concurrency ?? ''} onChange={(val: any) => props.setConcurrency(val === '' ? 1 : val)} />
                                    )}
                                </div>
                            </div>

                            {/* Latin Config */}
                            <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
                                <span className="font-bold text-indigo-600 text-[10px]">Latin</span>
                                <div className="flex flex-col gap-0.5">
                                    <div className="flex items-center justify-between gap-1"><span className="text-[8px] text-slate-400">V3.5</span><CustomNumberInput min={1} max={100} widthClass="w-14" className="text-indigo-600" value={props.batchLimits.latin.v35 ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, latin: {...prev.latin, v35: val === '' ? 0 : val}}))} /></div>
                                    <div className="flex items-center justify-between gap-1"><span className="text-[8px] text-slate-400">V3.1</span><CustomNumberInput min={1} max={100} widthClass="w-14" className="text-indigo-600" value={props.batchLimits.latin.v31 ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, latin: {...prev.latin, v31: val === '' ? 0 : val}}))} /></div>
                                    <div className="flex items-center justify-between gap-1"><span className="text-[8px] text-slate-400">V3</span><CustomNumberInput min={1} max={100} widthClass="w-14" className="text-indigo-600" value={props.batchLimits.latin.v3 ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, latin: {...prev.latin, v3: val === '' ? 0 : val}}))} /></div>

                                </div>
                                <div className="flex flex-col items-center gap-0.5 ml-1">
                                    <span className="text-[8px] text-slate-400 font-medium uppercase">Max Chars</span>
                                    <CustomNumberInput widthClass="w-20" value={props.batchLimits.latin.maxTotalChars ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, latin: {...prev.latin, maxTotalChars: val === '' ? 0 : val}}))} />
                                </div>
                            </div>

                            {/* Raw Config */}
                            <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
                                <span className="font-bold text-amber-600 text-[10px]">Raw</span>
                                <div className="flex flex-col gap-0.5">
                                    <div className="flex items-center justify-between gap-1"><span className="text-[8px] text-slate-400">V3.5</span><CustomNumberInput min={1} max={100} widthClass="w-14" className="text-amber-600" value={props.batchLimits.complex.v35 ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, complex: {...prev.complex, v35: val === '' ? 0 : val}}))} /></div>
                                    <div className="flex items-center justify-between gap-1"><span className="text-[8px] text-slate-400">V3.1</span><CustomNumberInput min={1} max={100} widthClass="w-14" className="text-amber-600" value={props.batchLimits.complex.v31 ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, complex: {...prev.complex, v31: val === '' ? 0 : val}}))} /></div>
                                    <div className="flex items-center justify-between gap-1"><span className="text-[8px] text-slate-400">V3</span><CustomNumberInput min={1} max={100} widthClass="w-14" className="text-amber-600" value={props.batchLimits.complex.v3 ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, complex: {...prev.complex, v3: val === '' ? 0 : val}}))} /></div>

                                </div>
                                <div className="flex flex-col items-center gap-0.5 ml-1">
                                    <span className="text-[8px] text-slate-400 font-medium uppercase">Max Chars</span>
                                    <CustomNumberInput widthClass="w-20" value={props.batchLimits.complex.maxTotalChars ?? ''} onChange={(val: any) => props.setBatchLimits(prev => ({...prev, complex: {...prev.complex, maxTotalChars: val === '' ? 0 : val}}))} />
                                </div>
                            </div>
                        </div>

                        <div className="w-px h-8 bg-slate-300 dark:bg-slate-700 shrink-0 mx-1"></div>

                        {/* Ratio Config */}
                        <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center gap-1 font-bold text-slate-500 uppercase tracking-wider"><Scale className="w-3 h-3" /> Ratio Control</div>
                            
                            <div className="flex items-center gap-3 pl-2 border-l border-slate-200 dark:border-slate-700">
                                <div className="flex flex-col items-center gap-0.5">
                                    <span className="text-[8px] font-bold text-sky-600">VN/Convert</span>
                                    <div className="flex items-center gap-0.5">
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-sky-600" value={props.ratioLimits.vn.min} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, vn: {...prev.vn, min: val}}))} />
                                        <span className="text-slate-300">-</span>
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-sky-600" value={props.ratioLimits.vn.max} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, vn: {...prev.vn, max: val}}))} />
                                    </div>
                                </div>
                                <div className="flex flex-col items-center gap-0.5">
                                    <span className="text-[8px] font-bold text-indigo-600">EN/Western</span>
                                    <div className="flex items-center gap-0.5">
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-indigo-600" value={props.ratioLimits.en.min} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, en: {...prev.en, min: val}}))} />
                                        <span className="text-slate-300">-</span>
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-indigo-600" value={props.ratioLimits.en.max} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, en: {...prev.en, max: val}}))} />
                                    </div>
                                </div>
                                <div className="flex flex-col items-center gap-0.5">
                                    <span className="text-[8px] font-bold text-fuchsia-600">KR/JP</span>
                                    <div className="flex items-center gap-0.5">
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-fuchsia-600" value={props.ratioLimits.krjp.min} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, krjp: {...prev.krjp, min: val}}))} />
                                        <span className="text-slate-300">-</span>
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-fuchsia-600" value={props.ratioLimits.krjp.max} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, krjp: {...prev.krjp, max: val}}))} />
                                    </div>
                                </div>
                                <div className="flex flex-col items-center gap-0.5">
                                    <span className="text-[8px] font-bold text-amber-600">Trung (CN)</span>
                                    <div className="flex items-center gap-0.5">
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-amber-600" value={props.ratioLimits.cn.min} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, cn: {...prev.cn, min: val}}))} />
                                        <span className="text-slate-300">-</span>
                                        <CustomNumberInput step={0.1} widthClass="w-14" className="text-amber-600" value={props.ratioLimits.cn.max} onChange={(val: any) => props.setRatioLimits(prev => ({...prev, cn: {...prev.cn, max: val}}))} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Global Progress Bar */}
             <div className="w-full h-0.5 bg-slate-100 dark:bg-slate-800 relative group">
                 <div className="h-full bg-gradient-to-r from-sky-400 via-indigo-500 to-purple-500 transition-all duration-300 ease-out" style={{ width: `${props.progressPercentage || 0}%` }} />
                 {estimatedTimeRemaining && (
                    <div className="absolute bottom-full right-0 mb-1 bg-slate-800 text-white text-[10px] px-2 py-1 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity font-mono whitespace-nowrap z-50 pointer-events-none">
                        ETA: {estimatedTimeRemaining}
                    </div>
                 )}
            </div>

            <style>{`
                .config-input {
                    @apply px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-mono font-bold text-slate-700 dark:text-slate-200 focus:ring-1 focus:ring-indigo-300 outline-none text-[10px];
                    -moz-appearance: textfield;
                }
                /* Hide native spinners completely */
                .config-input::-webkit-inner-spin-button, 
                .config-input::-webkit-outer-spin-button { 
                    -webkit-appearance: none !important;
                    margin: 0 !important;
                }
            `}</style>
        </header>
    );
};
