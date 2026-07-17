
import { useState, useRef, useEffect } from 'react';
import { AutomationConfig, FileStatus, FileItem } from '../types';
import { optimizePrompt, autoAnalyzeStory } from '../geminiService';
import { formatBookStyle, countForeignChars } from '../src/utils/text';
import { DEFAULT_PROMPT, TIER_MODELS } from '../constants';
import { quotaManager } from '../utils/quotaManager';

export const useAutomation = (core: any, ui: any, engine: any, fileHandler?: any) => {
    const [automationState, setAutomationState] = useState<{
        isRunning: boolean;
        currentStep: number;
        pendingSteps: number[];
        config: AutomationConfig | null;
        countdown: number;
        totalSteps: number;
        stepStatus: string;
    }>({
        isRunning: false,
        currentStep: 0,
        pendingSteps: [],
        config: null,
        countdown: 0,
        totalSteps: 0,
        stepStatus: ''
    });

    const isAutomationWaitingRef = useRef<boolean>(false);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    // Resume automation after background task completion
    useEffect(() => {
        if (automationState.isRunning && isAutomationWaitingRef.current && !engine.isProcessing && !engine.isNormalizingTitles) {
            isAutomationWaitingRef.current = false;
            // Background task finished (Step 4 or 5 or 6), state is stable here, so no override needed
            const skipCooldown = automationState.currentStep === 5 || automationState.currentStep === 6;
            resumeAutomationWithCooldown(undefined, skipCooldown);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [engine.isProcessing, engine.isNormalizingTitles, automationState.isRunning]);

    const handleAutomationStart = (config: AutomationConfig) => {
        if (timerRef.current) clearInterval(timerRef.current);
        ui.setSelectedFiles(new Set()); // Ensure all files are processed
        engine.setTranslationTier(config.tier);
        if (ui.setAutomationInitialConfig) {
            ui.setAutomationInitialConfig({ steps: config.steps, rules: config.additionalRules || "", tier: config.tier });
        }
        setAutomationState({
            isRunning: true,
            currentStep: 0,
            pendingSteps: config.steps,
            config,
            countdown: 0,
            totalSteps: config.steps.length,
            stepStatus: 'Khởi tạo...'
        });
        processNextAutomationStep(config.steps, config);
    };

    const stopAutomation = () => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        setAutomationState(prev => ({ ...prev, isRunning: false, countdown: 0 }));
        ui.addToast("🛑 Đã dừng quy trình tự động hóa", "info");
    };

    const handlePromptDesignerConfirm = async (config: { useSearch: boolean, useContext: boolean, useDictionary: boolean, additionalRules: string }) => {
        ui.setIsOptimizingPrompt(true);
        try {
            // Construct context and dictionary based on config
            const contextToUse = config.useContext ? (core.storyInfo.contextNotes || "") : "";
            const dictToUse = config.useDictionary ? (core.additionalDictionary || "") : "";
            
            // Call API
            const optimized = await optimizePrompt(DEFAULT_PROMPT, core.storyInfo, contextToUse, dictToUse, config.additionalRules, core.enabledModels);
            
            // Update State
            core.setPromptTemplate(optimized);
            core.setStoryInfo(prev => ({ ...prev, additionalRules: config.additionalRules }));
            ui.addToast("Đã tối ưu hóa Prompt thành công!", "success");
            
            // Close Modal
            ui.setShowPromptDesigner(false);
            
            // Resume Automation if active
            if (automationState.isRunning) {
                resumeAutomationWithCooldown();
            }
        } catch (e: any) {
            ui.addToast(`Lỗi tối ưu Prompt: ${e.message}`, "error");
        } finally {
            ui.setIsOptimizingPrompt(false);
        }
    };

    const handleAutoAnalyze = async () => {
        if (core.files.length === 0) { ui.addToast("Vui lòng tải lên ít nhất 1 file", "warning"); return; }
        ui.setAutoAnalyzeStatus('Đang chuẩn bị dữ liệu...');
        
        try {
            const result = await autoAnalyzeStory(core.files, core.storyInfo, (msg: string) => {
                setAutomationState(p => ({ ...p, stepStatus: msg }));
                ui.setAutoAnalyzeStatus(msg);
            }, !!core.coverImage, core.enabledModels);
            core.setStoryInfo(result.info);
            if (result.cover) core.setCoverImage(result.cover);
            ui.addToast("Phân tích tự động hoàn tất", "success");
        } catch (e: any) {
            ui.addToast("Lỗi phân tích tự động: " + e.message, "error");
            throw e;
        } finally {
            ui.setAutoAnalyzeStatus('');
        }
    };

    const processNextAutomationStep = async (remainingSteps: number[], currentConfig?: AutomationConfig) => {
        if (remainingSteps.length === 0) {
            setAutomationState(prev => ({ ...prev, isRunning: false, currentStep: 0, countdown: 0, stepStatus: 'Hoàn tất' }));
            ui.addToast("✅ Quy trình tự động hóa hoàn tất!", "success");
            return;
        }
        const nextStep = remainingSteps[0];
        const futureSteps = remainingSteps.slice(1);
        setAutomationState(prev => ({ ...prev, currentStep: nextStep, pendingSteps: futureSteps }));

        const activeConfig = currentConfig || automationState.config;

        try {
            switch (nextStep) {
                case 0:
                    setAutomationState(p => ({...p, stepStatus: 'Đang dọn dẹp file trùng lặp...'}));
                    if (fileHandler?.handleRemoveDuplicates) {
                        fileHandler.handleRemoveDuplicates('all');
                    }
                    processNextAutomationStep(futureSteps, activeConfig);
                    break;
                // ... (Steps 1, 2, 3 same as before) ...
                case 1: 
                    setAutomationState(p => ({...p, stepStatus: 'Đang chạy Auto Phân Tích...'})); 
                    await handleAutoAnalyze(); 
                    processNextAutomationStep(futureSteps, activeConfig); 
                    break;
                case 2: 
                    setAutomationState(p => ({...p, stepStatus: 'Chờ người dùng kiểm tra phân tích...'})); 
                    setTimeout(() => ui.setShowNameAnalysisModal(true), 100); 
                    break;
                case 3: 
                    if (!core.storyInfo.title && core.storyInfo.genres.length === 0) { 
                        ui.addToast("Bỏ qua bước 3 (Thiếu metadata)", "warning"); 
                        processNextAutomationStep(futureSteps, activeConfig); 
                    } else { 
                        setAutomationState(p => ({...p, stepStatus: 'Chờ người dùng kiểm tra Prompt...'})); 
                        setTimeout(() => ui.setShowPromptDesigner(true), 100); 
                    }
                    break;
                case 4: {
                    ui.setShowAutomationModal(false); 
                    ui.addToast("⚡ Auto: Bắt đầu quy trình Dịch thuật nền...", "info"); 
                    setAutomationState(p => ({...p, stepStatus: 'Đang dịch thuật...'})); 
                    isAutomationWaitingRef.current = true; 
                    
                    const startedTranslation = engine.executeProcessing(false, activeConfig?.tier || 'normal'); 
                    if (!startedTranslation) {
                        isAutomationWaitingRef.current = false;
                        ui.addToast("Dịch thuật: Đã hoàn tất (Skip).", "info");
                        resumeAutomationWithCooldown(futureSteps);
                    }
                    return;
                }
                case 5: { // Smart Fix
                    ui.setShowAutomationModal(false); 
                    
                    // CHECK PRO QUOTA BEFORE STARTING
                    const proModels = TIER_MODELS.PRO_POOL.filter(id => core.enabledModels.includes(id));
                    const hasQuota = proModels.some(id => !quotaManager.isModelDepleted(id));
                    const isQuotaExhausted = core.files.some((f: FileItem) => f.errorMessage === "Hết Quota tất cả model khả dụng");
                    
                    if (!hasQuota || isQuotaExhausted) {
                        ui.addToast("Smart Fix: Bỏ qua do hết Quota. Chuyển sang chuẩn hóa tiêu đề...", "warning");
                        // Skip Step 5, Jump to Step 6 (Title Gen) immediately without cooldown
                        processNextAutomationStep(futureSteps, activeConfig); 
                        return;
                    }

                    ui.addToast("🛠️ Auto: Bắt đầu quy trình Smart Fix nền...", "info"); 
                    setAutomationState(p => ({...p, stepStatus: 'Đang sửa lỗi...'})); 
                    isAutomationWaitingRef.current = true; 
                    
                    const startedFix = engine.handleSmartFix(); 
                    if (!startedFix) {
                        isAutomationWaitingRef.current = false;
                        ui.addToast("Smart Fix: Không có file lỗi (Skip).", "info");
                        // Skip cooldown for SmartFix -> TitleGen transition
                        processNextAutomationStep(futureSteps, activeConfig);
                    }
                    return;
                }
                case 6: { // NEW: Title Normalization (Flash)
                    if (core.storyInfo?.enableTitleFormatting === false) {
                        ui.addLog('⏭️ Bỏ qua Bước 6 (Chuẩn hóa tiêu đề bị tắt)', 'info');
                        resumeAutomationWithCooldown(futureSteps, true);
                        return;
                    }
                    ui.setShowAutomationModal(false);
                    setAutomationState(p => ({...p, stepStatus: 'Đang chuẩn hóa tiêu đề...'}));
                    
                    // Fix: handleTitleNormalization is awaited, so we don't need to wait for useEffect state change.
                    // We just await it and then proceed.
                    const scope = ui.selectedFiles && ui.selectedFiles.size > 0 ? 'selected' : 'all';
                    await engine.handleTitleNormalization(scope);
                    
                    // Proceed immediately (Fast transition logic in resumeAutomationWithCooldown will handle 6->7)
                    resumeAutomationWithCooldown(futureSteps, true);
                    return;
                }
                case 7: { // Final Cleanup (Old Step 6)
                    if (core.storyInfo?.enableAutoFormat === false && core.storyInfo?.enableTitleFormatting === false) {
                        ui.addLog('⏭️ Bỏ qua Bước 7 (Định dạng & Chuẩn hóa tiêu đề đều bị tắt)', 'info');
                        processNextAutomationStep(futureSteps, activeConfig);
                        return;
                    }
                    ui.setShowAutomationModal(false); 
                    setAutomationState(p => ({...p, stepStatus: 'Đang dọn dẹp định dạng...'})); 
                    
                    const hasSelection = ui.selectedFiles && ui.selectedFiles.size > 0;
                    let count = 0;
                    core.setFiles((prev: FileItem[]) => {
                        const newFiles = prev.map((f: FileItem) => {
                            if (hasSelection && !ui.selectedFiles.has(f.id)) return f;
                            if (f.translatedContent && f.status === FileStatus.COMPLETED) {
                                const cleaned = formatBookStyle(f.translatedContent, f.content, core.storyInfo?.enableTitleFormatting !== false, core.storyInfo?.titleFormat, core.storyInfo?.enableAutoFormat !== false);
                                if (cleaned !== f.translatedContent) {
                                    count++;
                                    const newRawCount = countForeignChars(cleaned);
                                    return { ...f, translatedContent: cleaned, remainingRawCharCount: newRawCount };
                                }
                            }
                            return f;
                        });
                        return newFiles;
                    });
                    
                    if (count > 0) {
                        ui.addToast(`Trợ lý Local: Đã xử lý định dạng cho ${count} file.`, "success");
                    } else {
                        ui.addToast("Trợ lý Local: Các file đã được định dạng.", "success");
                    }
                    
                    // No cooldown needed for final step
                    processNextAutomationStep(futureSteps, activeConfig); 
                    break;
                }
            }
        } catch (e: any) {
            ui.addToast(`Lỗi Auto Step ${nextStep}: ${e.message}`, "error");
            setAutomationState(p => ({...p, isRunning: false}));
        }
    };

    // Override resume to handle specific transitions without cooldown
    const resumeAutomationWithCooldown = (stepsOverride?: number[], skipCooldown: boolean = false) => {
        const remainingSteps = stepsOverride !== undefined ? stepsOverride : automationState.pendingSteps;
        
        if (remainingSteps.length === 0) { 
            processNextAutomationStep([]); 
            return; 
        }

        const nextStep = remainingSteps[0];
        
        // NO COOLDOWN LOGIC
        // If coming from Step 5 (SmartFix) -> No Cooldown
        // If coming from Step 6 (TitleGen) -> No Cooldown
        const prevStep = automationState.currentStep;
        
        let isFastTransition = skipCooldown || (prevStep === 5) || (prevStep === 6);

        // Check if previous step failed due to quota
        const isQuotaExhausted = core.files.some((f: FileItem) => f.errorMessage === "Hết Quota tất cả model khả dụng");

        // Skip cooldown before Smart Fix if we already know there's no Pro quota OR if translation exhausted all quota
        if (nextStep === 5) {
            const proModels = TIER_MODELS.PRO_POOL.filter(id => core.enabledModels.includes(id));
            const hasQuota = proModels.some(id => !quotaManager.isModelDepleted(id));
            if (!hasQuota || isQuotaExhausted) {
                isFastTransition = true;
            }
        }

        if (isFastTransition) {
             processNextAutomationStep(remainingSteps);
             return;
        }
        
        // Standard Cooldown
        let seconds = 60;
        setAutomationState(prev => ({ ...prev, countdown: seconds }));
        
        if (!ui.showAutomationModal) { 
            ui.addToast(`Auto: Hoàn thành bước hiện tại. Nghỉ ${seconds}s hồi phục API...`, "warning"); 
        }
        
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            seconds--;
            setAutomationState(prev => ({ ...prev, countdown: seconds }));
            if (seconds <= 0) {
                if (timerRef.current) clearInterval(timerRef.current);
                timerRef.current = null;
                processNextAutomationStep(remainingSteps);
            }
        }, 1000);
    };

    return {
        automationState,
        handleAutomationStart,
        processNextAutomationStep,
        handlePromptDesignerConfirm,
        handleAutoAnalyze,
        stopAutomation,
        resumeAutomationWithCooldown
    };
};
