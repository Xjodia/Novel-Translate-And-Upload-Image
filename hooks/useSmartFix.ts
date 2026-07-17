import React, { useState, useRef, useEffect } from 'react';
import { FileItem, FileStatus, GlobalRepairEntry } from '../types';
import { smartFixChunk, performAggregatedRepair, repairTranslations, getEffectiveModelsForTier } from '../geminiService';
import { findLinesWithForeignChars, mergeFixedLines, formatBookStyle, countForeignChars, validateTranslationIntegrity, BATCH_MISSING_TAG_WARNING, attemptFormatMergedParagraphs } from '../src/utils/text';
import { quotaManager } from '../utils/quotaManager';

export const useSmartFix = (
    core: any, 
    ui: any,
    sharedState: any
) => {
    const {
        setIsProcessing,
        setProcessingQueue,
        setStartTime, setEndTime,
        translationTier,
        isFixPhaseRef, scheduledBatchesRef, runIdRef,
        setIsSmartAutoMode,
        setAutoFixEnabled,
        effectiveDictionary, filesRef
    } = sharedState;

    const [isCustomFixing, setIsCustomFixing] = useState<boolean>(false);
    const [customFixProgress, setCustomFixProgress] = useState<{ completed: number, total: number } | null>(null);
    const isCustomFixingRef = useRef<boolean>(false);

    useEffect(() => {
        isCustomFixingRef.current = isCustomFixing;
    }, [isCustomFixing]);

    const handleAnalyzeCustomError = async (userPrompt: string, scope: 'all' | 'selected' = 'all', imageBase64?: string): Promise<string> => {
        const candidates = core.files.filter((f: FileItem) => {
            if (scope === 'selected' && !ui.selectedFiles.has(f.id)) return false;
            return !!f.translatedContent;
        });

        if (candidates.length === 0) {
            ui.addToast("Không tìm thấy chương nào đã dịch để phân tích lỗi.", "info");
            return "";
        }

        ui.setAutoAnalyzeStatus("Đang tải dữ liệu mẫu và phân tích lỗi...");
        try {
            // Get sample text (first 80,000 chars)
            let sampleText = "";
            let currentLen = 0;
            for (const f of candidates) {
                const text = f.translatedContent || "";
                if (currentLen + text.length > 80000) {
                    sampleText += text.substring(0, 80000 - currentLen);
                    break;
                } else {
                    sampleText += text + "\n";
                    currentLen += text.length;
                }
            }

            const analyzer = await import('../services/workflows/analyzer');
            const analysis = await analyzer.analyzeCustomError(sampleText, userPrompt, core.enabledModels, imageBase64);
            return analysis;
        } catch (e: any) {
             ui.addToast("Lỗi phân tích: " + e.message, "error");
             return "";
        } finally {
             ui.setAutoAnalyzeStatus("");
        }
    };

    const handleCustomErrorCorrection = async (userPrompt: string, scope: 'all' | 'selected' = 'all', imageBase64?: string) => {
        const candidates = core.files.filter((f: FileItem) => {
            if (scope === 'selected' && !ui.selectedFiles.has(f.id)) return false;
            return !!f.translatedContent;
        });

        if (candidates.length === 0) {
            ui.addToast("Không tìm thấy chương nào đã dịch để sửa lỗi.", "info");
            return false;
        }

        setIsCustomFixing(true);
        isCustomFixingRef.current = true;
        setStartTime(Date.now());
        setEndTime(null);
        ui.addToast(`Bắt đầu sửa lỗi thông minh cho ${candidates.length} chương...`, "info");

        const MAX_CHUNK_SIZE = 800000;
        const chunks: FileItem[][] = [];
        let currentChunk: FileItem[] = [];
        let currentLength = 0;

        for (const file of candidates) {
            const fileLen = file.translatedContent?.length || 0;
            if (currentLength + fileLen > MAX_CHUNK_SIZE && currentChunk.length > 0) {
                chunks.push(currentChunk);
                currentChunk = [file];
                currentLength = fileLen;
            } else {
                currentChunk.push(file);
                currentLength += fileLen;
            }
        }
        if (currentChunk.length > 0) {
            chunks.push(currentChunk);
        }

        let completed = 0;
        let successCount = 0;
        const total = chunks.length;
        setCustomFixProgress({ completed, total });
        ui.setAutoAnalyzeStatus(`Đang phân tích và sửa lỗi... (0/${total} phần)`);

        const CONCURRENCY = 2;

        const processChunk = async (chunk: FileItem[]) => {
            if (!isCustomFixingRef.current) return;
            
            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => {
                if (chunk.some(cf => cf.id === f.id)) {
                    return { ...f, status: FileStatus.PROCESSING };
                }
                return f;
            }));

            const textToFix = chunk.map(f => f.translatedContent).join('\n\n');
            
            try {
                const rules = await smartFixChunk(
                    textToFix, 
                    userPrompt, 
                    (msg) => console.log(msg), 
                    core.enabledModels,
                    () => !isCustomFixingRef.current,
                    imageBase64
                );
                
                if (!rules || rules.length === 0) {
                    console.log("Smart Fix: No rules generated by AI for this chunk.");
                    core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => {
                        if (chunk.some(cf => cf.id === f.id)) {
                            return { ...f, status: FileStatus.COMPLETED };
                        }
                        return f;
                    }));
                } else {
                    let hasChanges = false;
                    core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => {
                        const isFileInChunk = chunk.some(cf => cf.id === f.id);
                        if (!isFileInChunk || !f.translatedContent) return f;

                        let newContent = f.translatedContent;
                        for (const rule of rules) {
                            if (rule.find && rule.replace && rule.find.trim() !== "") {
                                const cleanFind = rule.find.replace(/^\*\*|\*\*$/g, '').replace(/^\*|\*$/g, '').trim();
                                const cleanReplace = rule.replace.replace(/^\*\*|\*\*$/g, '').replace(/^\*|\*$/g, '').trim();
                                if (!cleanFind) continue;
                                const escapedFind = cleanFind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                const regex = new RegExp(escapedFind, 'g');
                                newContent = newContent.replace(regex, cleanReplace);
                            }
                        }

                        if (f.translatedContent !== newContent) {
                            hasChanges = true;
                            return { ...f, translatedContent: newContent, status: FileStatus.COMPLETED };
                        }
                        return { ...f, status: FileStatus.COMPLETED };
                    }));
                    
                    if (hasChanges) {
                        successCount++;
                    }
                }
            } catch (error: any) {
                if (error.message === 'ABORTED') {
                    console.log("Smart Fix: Aborted by user.");
                    return;
                }
                console.error("Smart Fix Error:", error);
                ui.addToast(`Lỗi khi sửa chunk: ${error.message}`, "error");
                core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => {
                    if (chunk.some(cf => cf.id === f.id)) {
                        return { ...f, status: FileStatus.COMPLETED };
                    }
                    return f;
                }));
            }

            completed++;
            setCustomFixProgress({ completed, total });
            ui.setAutoAnalyzeStatus(`Đang phân tích và sửa lỗi... (${completed}/${total} phần)`);
        };

        const activePromises = new Set<Promise<void>>();
        for (const chunk of chunks) {
            if (!isCustomFixingRef.current) break;
            
            const promise = processChunk(chunk);
            activePromises.add(promise);
            promise.finally(() => activePromises.delete(promise));
            
            if (activePromises.size >= CONCURRENCY) {
                await Promise.race(activePromises);
            }
        }
        await Promise.all(activePromises);

        setIsCustomFixing(false);
        setCustomFixProgress(null);
        setEndTime(Date.now());
        if (successCount > 0) {
            ui.addToast(`Đã hoàn thành sửa lỗi thông minh (${successCount}/${total} phần)!`, "success");
            core.saveSession(true);
        } else {
            ui.addToast("Sửa lỗi thất bại. Vui lòng thử lại với yêu cầu rõ ràng hơn.", "error");
        }
        return true;
    };

    const handleFixRemainingRaw = async () => {
        const myRunId = runIdRef.current;
        const rawTargets = filesRef.current.filter((f: FileItem) => f.status === FileStatus.COMPLETED && f.remainingRawCharCount > 0);
        const targets = [...rawTargets];
        if (targets.length === 0) { ui.addToast("Không có file nào cần sửa", 'info'); return; }
        
        setEndTime(null);
        setIsProcessing(true);
        setStartTime(Date.now());
        
        const allBadLines: GlobalRepairEntry[] = [];
        core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => targets.some(t => t.id === f.id) ? { ...f, status: FileStatus.REPAIRING } : f));
        
        targets.forEach(f => {
            if (f.translatedContent) {
                const rawLines = findLinesWithForeignChars(f.translatedContent);
                rawLines.forEach(l => { allBadLines.push({ fileId: f.id, lineIndex: l.index, originalLine: l.originalLine }); });
            }
        });

        const effectiveModels = getEffectiveModelsForTier(translationTier, 'auto_fix', core.enabledModels);
        const bestModel = quotaManager.getBestModelForTask(effectiveModels) || effectiveModels[0];
        const bestModelName = core.modelConfigs?.find((m: any) => m.id === bestModel)?.name || bestModel;

        ui.addToast(`Bắt đầu dò và dịch lại ${allBadLines.length} dòng sót raw`, 'info');
        ui.addLog(`🔍 Tiến trình Autofix sót raw: Tiến hành kiểm tra ở ${targets.length} tệp. Tổng cộng ${allBadLines.length} dòng lỗi... (Sử dụng model: ${bestModelName})`, "info");

        if (allBadLines.length === 0) {
            ui.addToast("Không tìm thấy dòng lỗi cụ thể (có thể do ký tự ẩn).", "warning");
            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => f.status === FileStatus.REPAIRING ? { ...f, status: FileStatus.COMPLETED } : f));
            setIsProcessing(false);
            isFixPhaseRef.current = false;
            return;
        }

        try {
            const fixesMap = await performAggregatedRepair(
                allBadLines, effectiveDictionary, translationTier, core.storyInfo.contextNotes, 
                core.storyInfo, core.promptTemplate, (msg) => ui.addLog(msg, 'info'), core.enabledModels,
                undefined,
                () => myRunId !== runIdRef.current,
                'auto_fix'
            );
            
            if (myRunId !== runIdRef.current) return;

            core.setFiles((prev: FileItem[]) => {
                const newFiles = [...prev];
                fixesMap.forEach((fileFixes, id) => {
                    const fIndex = newFiles.findIndex(f => f.id === id);
                    if (fIndex !== -1 && newFiles[fIndex].translatedContent) {
                        const f = newFiles[fIndex];
                        const fixArray = Array.from(fileFixes.entries()).map(([idx, txt]) => ({ index: idx, text: txt }));
                        const fixedContent = mergeFixedLines(f.translatedContent!, fixArray);
                        const cleanContent = formatBookStyle(fixedContent, f.content, core.storyInfo?.enableTitleFormatting !== false, core.storyInfo?.titleFormat, core.storyInfo?.enableAutoFormat !== false);
                        const remainingRaw = countForeignChars(cleanContent);
                        newFiles[fIndex] = { ...f, translatedContent: cleanContent, remainingRawCharCount: remainingRaw };
                    }
                });
                return newFiles;
            });
        } catch (e: any) {
            if (myRunId !== runIdRef.current) return;
            ui.addLog(`❌ Lỗi sửa hàng loạt: ${e.message}`, "error");
        }
        
        if (myRunId !== runIdRef.current) return;
        core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => {
            if (f.status === FileStatus.REPAIRING) return { ...f, status: FileStatus.COMPLETED };
            if (f.status === FileStatus.PROCESSING) return { ...f, status: FileStatus.IDLE, errorMessage: "Bị treo (Hệ thống tự động reset)" };
            return f;
        }));
        setIsProcessing(false);
        setEndTime(Date.now());
        isFixPhaseRef.current = false;
        ui.addToast("Hoàn tất quy trình Sửa & Định dạng (Aggregated Repair)", 'success');
        
        core.saveSession(true);
    };

    const handleSmartFix = (): boolean => {
        runIdRef.current += 1;
        const hasSelection = ui.selectedFiles && ui.selectedFiles.size > 0;
        
        const targetFiles = core.files.filter((f: FileItem) => {
            if (hasSelection && !ui.selectedFiles.has(f.id)) return false;
            return true;
        });

        const heavyRawFiles = targetFiles.filter((f: FileItem) => f.status === FileStatus.COMPLETED && f.remainingRawCharCount > 100);
        
        const suspiciousFiles = targetFiles.filter((f: FileItem) => {
            if (f.status !== FileStatus.COMPLETED || !f.translatedContent) return false;
            if (f.translatedContent.trim() === f.content.trim()) return true;

            if (f.integrityOverrideAccepted) return false;

            const integrity = validateTranslationIntegrity(
                f.content,
                f.translatedContent,
                core.ratioLimits,
                core.storyInfo.languages[0]
            );

            return !integrity.isValid;
        });

        const stuckFiles = targetFiles.filter((f: FileItem) => f.status === FileStatus.PROCESSING || f.status === FileStatus.REPAIRING);
        // Gom hết file lỗi đi dịch lại
        const errorFiles = targetFiles.filter((f: FileItem) => f.status === FileStatus.ERROR);
        const lightRawFiles = targetFiles.filter((f: FileItem) => f.status === FileStatus.COMPLETED && f.remainingRawCharCount > 0 && f.remainingRawCharCount <= 100);

        const mergedWarningFiles = targetFiles.filter((f: FileItem) => 
            f.status === FileStatus.COMPLETED && f.translatedContent && (
                f.translatedContent.includes(BATCH_MISSING_TAG_WARNING) ||
                (f.content.split('\n').length > 5 && f.translatedContent.split('\n').length <= 2 && f.translatedContent.length > 300)
            )
        );

        if (heavyRawFiles.length === 0 && suspiciousFiles.length === 0 && stuckFiles.length === 0 && errorFiles.length === 0 && lightRawFiles.length === 0 && mergedWarningFiles.length === 0) {
            ui.addToast("Không tìm thấy file lỗi cần sửa/File lỗi đã quá số lần thử lại.", "info");
            return false;
        }

        const queueIds: string[] = [];
        
        // Try to format merged files locally first
        const unformattableMergedFiles: FileItem[] = [];
        let formattedCount = 0;
        
        if (mergedWarningFiles.length > 0) {
            core.setFiles((prev: FileItem[]) => {
                const newFiles = [...prev];
                for (const f of mergedWarningFiles) {
                    const formatted = attemptFormatMergedParagraphs(f.content, f.translatedContent!);
                    if (formatted) {
                        const fIndex = newFiles.findIndex(nf => nf.id === f.id);
                        if (fIndex !== -1) {
                            newFiles[fIndex] = { ...newFiles[fIndex], translatedContent: formatted, status: FileStatus.COMPLETED };
                            formattedCount++;
                        }
                    } else {
                        // Only add to retranslate if it hasn't exhausted strict retries
                        if ((f.retryCount || 0) < 3) unformattableMergedFiles.push(f);
                    }
                }
                return newFiles;
            });
        }
        
        if (formattedCount > 0) {
            ui.addToast(`Đã tự động định dạng lại ${formattedCount} file bị gộp chương.`, "success");
            ui.addLog(`✨ Tiến trình Smart Fix (Pro Mode): Tự động tách đoạn thành công ${formattedCount} file bị gộp.`, "success");
        }

        // Only queue targets that haven't been retried infinitely in SmartFix loops
        const validRetranslateTargets = [...heavyRawFiles, ...suspiciousFiles, ...unformattableMergedFiles].filter(f => (f.retryCount || 0) < 3);

        const uniqueRetranslateIds = new Set(validRetranslateTargets.map(f => f.id));
        
        if (uniqueRetranslateIds.size > 0) {
            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => uniqueRetranslateIds.has(f.id) ? { ...f, status: FileStatus.IDLE, translatedContent: null, remainingRawCharCount: 0, retryCount: (f.retryCount || 0) + 1, usedModel: undefined, errorMessage: "Smart Fix: Auto Re-queue (Raw/Ratio/Merged)" } : f));
            queueIds.push(...Array.from(uniqueRetranslateIds));
        }

        const resetTargets = [...stuckFiles, ...errorFiles];
        const uniqueResetIds = new Set(resetTargets.map(f => f.id));
        if (uniqueResetIds.size > 0) {
            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => uniqueResetIds.has(f.id) ? { ...f, status: FileStatus.IDLE, usedModel: undefined, retryCount: (f.retryCount || 0) + 1, errorMessage: "Đã tự động reset để dịch lại", translatedContent: null, remainingRawCharCount: 0 } : f));
            queueIds.push(...Array.from(uniqueResetIds));
        }

        ui.addToast(`Tiến trình Smart Fix (Pro Mode): Bắt đầu xử lý ${queueIds.length} file lỗi/nghi vấn...`, 'warning');
        ui.addLog(`🔍 Tiến trình Smart Fix (Pro Mode): Đã gom và nối tiếp ${queueIds.length} file bị lỗi/nghi vấn vào hàng đợi.`, 'info');
        
        if (queueIds.length > 0) {
            const uniqueQueue = Array.from(new Set(queueIds));
            scheduledBatchesRef.current.clear();
            setProcessingQueue(uniqueQueue);
            setStartTime(Date.now());
            setEndTime(null);
            setIsProcessing(true);
            setIsSmartAutoMode(true);
            setAutoFixEnabled(true);
            isFixPhaseRef.current = true;
            return true;
        } else if (lightRawFiles.length > 0) {
            setIsSmartAutoMode(true);
            setAutoFixEnabled(true);
            isFixPhaseRef.current = true;
            handleFixRemainingRaw();
            return true;
        } else if (formattedCount > 0) {
            core.saveSession(true);
            return false;
        }
        return false;
    };

    const handleManualFixSingle = async (e: React.MouseEvent, fileId: string) => {
        e.stopPropagation();
        const file = core.files.find((f: FileItem) => f.id === fileId);
        if (!file) return;
        if (file.remainingRawCharCount > 100) {
            scheduledBatchesRef.current.delete(fileId);
            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => f.id === fileId ? { ...f, status: FileStatus.IDLE, retryCount: 0, translatedContent: null, remainingRawCharCount: 0 } : f));
            setProcessingQueue((prev: string[]) => [...prev, fileId]);
            setIsProcessing(true);
            isFixPhaseRef.current = true;
            if (!sharedState.startTime) setStartTime(Date.now());
            ui.addToast(`Phát hiện lỗi nặng: Đã thêm vào hàng đợi dịch lại (Pro Mode).`, 'info');
        } else {
            if (file.status === FileStatus.REPAIRING || file.status === FileStatus.PROCESSING) return;
            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => f.id === fileId ? { ...f, status: FileStatus.REPAIRING } : f));
            ui.addToast("Đang sửa lỗi nhỏ bằng Model Pro (Assistant Mode)...", "info");
            try {
                if (file.translatedContent) {
                    const badLines = findLinesWithForeignChars(file.translatedContent);
                    if (badLines.length > 0) {
                        const fixTier = translationTier === 'lite' ? 'lite' : 'pro';
                        const fixes = await repairTranslations(badLines, effectiveDictionary, fixTier, core.storyInfo.contextNotes, core.storyInfo, core.promptTemplate, (msg) => ui.addLog(msg, 'info'), core.enabledModels);
                        if (fixes.length > 0) {
                            const fixedContent = mergeFixedLines(file.translatedContent, fixes);
                            const cleanContent = formatBookStyle(fixedContent, file.content, core.storyInfo?.enableTitleFormatting !== false, core.storyInfo?.titleFormat, core.storyInfo?.enableAutoFormat !== false);
                            const remainingRaw = countForeignChars(cleanContent);
                            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => f.id === file.id ? { ...f, status: FileStatus.COMPLETED, translatedContent: cleanContent, remainingRawCharCount: remainingRaw } : f));
                            ui.addToast("Đã sửa xong!", "success");
                        } else {
                            ui.addToast("Không thể sửa tự động.", "error");
                            core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => f.id === file.id ? { ...f, status: FileStatus.COMPLETED } : f));
                        }
                    } else {
                        core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => f.id === file.id ? { ...f, status: FileStatus.COMPLETED, remainingRawCharCount: 0 } : f));
                        ui.addToast("File đã sạch, không cần sửa.", "success");
                    }
                }
            } catch (err: any) {
                ui.addToast(`Lỗi sửa: ${err.message}`, "error");
                core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => f.id === file.id ? { ...f, status: FileStatus.COMPLETED } : f));
            }
        }
    };

    const stopCustomFixing = () => {
        setIsCustomFixing(false);
        isCustomFixingRef.current = false;
        setCustomFixProgress(null);
        ui.setAutoAnalyzeStatus("");
        ui.addToast("Đã dừng sửa lỗi theo yêu cầu.", "info");
    };

    return {
        isCustomFixing,
        customFixProgress,
        setIsCustomFixing,
        isCustomFixingRef,
        handleCustomErrorCorrection,
        handleAnalyzeCustomError,
        handleFixRemainingRaw,
        handleSmartFix,
        handleManualFixSingle,
        stopCustomFixing
    };
};
