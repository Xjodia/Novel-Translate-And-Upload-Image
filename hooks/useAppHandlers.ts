import React from 'react';
import { FileItem, FileStatus, StoryInfo } from '../types';
import { DEFAULT_PROMPT, generateBasePrompt } from '../constants';
import { analyzeStoryContext, analyzeNameBatch, analyzeContextBatch, mergeContexts, optimizePrompt, testModelConnection, refineRawContext, refineAdditionalRules, refineSummary, createCoverPrompt, generateCoverImage, addTextToCover } from '../geminiService';
import { deduplicateDictionary, extractGlossaryBlocks, formatBookStyle, countForeignChars, validateTranslationIntegrity, removeJunkContent, fixMergedTitle } from '../src/utils/text';
import { downloadTextFile, sortFiles, readFileAsText, downloadTranslatedAsZip, generateExportFileName, getSmartSampledFiles } from '../utils/fileHelpers';

export const useAppHandlers = (
    core: any,
    ui: any,
    fileHandler: any,
    engine: any,
    automation: any
) => {
    // Manual Cleanup (needs UI + Core)
    const handleManualCleanup = (scope: 'all' | 'selected') => {
        let count = 0;
        core.setFiles((prevFiles: FileItem[]) => {
            const newFiles = prevFiles.map((f: FileItem) => {
                if (scope === 'selected' && !ui.selectedFiles.has(f.id)) return f;
                if (f.translatedContent) {
                    const fixed = fixMergedTitle(f.translatedContent);
                    const cleaned = formatBookStyle(fixed, f.content, core.storyInfo?.enableTitleFormatting !== false, core.storyInfo?.titleFormat, core.storyInfo?.enableAutoFormat !== false);
                    if (cleaned !== f.translatedContent) {
                        count++;
                        const newRawCount = countForeignChars(cleaned);
                        return { ...f, translatedContent: cleaned, remainingRawCharCount: newRawCount };
                    }
                }
                return f;
            });
            if (count > 0) {
                ui.addToast(`Trợ Lý Local đã lọc rác & định dạng chuẩn cho ${count} file.`, 'success');
                return newFiles;
            } else {
                ui.addToast(`Trợ Lý Local: Các file đã sạch và chuẩn form sách in.`, 'info');
                return prevFiles;
            }
        });
    };

    const handleRemoveJunk = (scope: 'all' | 'selected') => {
        let count = 0;
        core.setFiles((prevFiles: FileItem[]) => {
            const newFiles = prevFiles.map((f: FileItem) => {
                if (scope === 'selected' && !ui.selectedFiles.has(f.id)) return f;
                if (f.translatedContent) {
                    const cleaned = removeJunkContent(f.translatedContent);
                    if (cleaned !== f.translatedContent) {
                        count++;
                        const newRawCount = countForeignChars(cleaned);
                        return { ...f, translatedContent: cleaned, remainingRawCharCount: newRawCount };
                    }
                }
                return f;
            });
            if (count > 0) {
                ui.addToast(`Đã lọc rác cho ${count} file.`, 'success');
                return newFiles;
            } else {
                ui.addToast(`Không tìm thấy nội dung rác.`, 'info');
                return prevFiles;
            }
        });
    };

    // SAVE SELECTED FILES TO DB
    const handleSaveSelected = async () => {
        if (ui.selectedFiles.size === 0) {
            ui.addToast("Vui lòng chọn ít nhất 1 file để lưu.", "warning");
            return;
        }
        
        // Mark selected files as COMPLETED so they don't get re-translated (only if they have content)
        core.setFiles((prev: FileItem[]) => prev.map((f: FileItem) => {
            if (ui.selectedFiles.has(f.id)) {
                if (f.translatedContent && f.translatedContent.trim() !== '') {
                    return { ...f, status: FileStatus.COMPLETED, errorMessage: undefined, retryCount: 0 };
                } else {
                    return { ...f, status: FileStatus.IDLE, errorMessage: undefined, retryCount: 0 };
                }
            }
            return f;
        }));

        // Wait a tick for state to update before saving
        setTimeout(async () => {
            const success = await core.saveSession(true);
            if (success) {
                ui.addToast(`Đã lưu và cập nhật trạng thái ${ui.selectedFiles.size} file.`, "success");
                ui.setSelectedFiles(new Set()); // Clear selection after save
            } else {
                ui.addToast("Lỗi khi lưu dữ liệu.", "error");
            }
        }, 0);
    };

    // MERGE SELECTED FILES
    const handleMergeSelected = () => {
        if (ui.selectedFiles.size < 2) {
            ui.addToast("Chọn ít nhất 2 file để gộp", 'warning');
            return;
        }
        
        const selected = core.files.filter((f: FileItem) => ui.selectedFiles.has(f.id));
        // Sort by name naturally
        selected.sort((a: FileItem, b: FileItem) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
        
        const firstFile = selected[0];
        const extension = firstFile.name.split('.').pop();
        const baseName = firstFile.name.replace(/\.[^/.]+$/, "");
        const newName = `${baseName}_Merged.${extension || 'txt'}`;
        
        const mergedContent = selected.map((f: FileItem) => f.content).join('\n\n' + '='.repeat(20) + '\n\n');
        // Only merge translated content if ALL selected files have it
        const allTranslated = selected.every((f: FileItem) => f.translatedContent);
        const mergedTranslated = allTranslated ? selected.map((f: FileItem) => f.translatedContent).join('\n\n' + '='.repeat(20) + '\n\n') : undefined;
        
        const newFile: FileItem = {
            id: crypto.randomUUID(),
            name: newName,
            content: mergedContent,
            originalCharCount: mergedContent.length,
            translatedContent: mergedTranslated,
            status: allTranslated ? FileStatus.COMPLETED : FileStatus.IDLE,
            remainingRawCharCount: allTranslated ? countForeignChars(mergedTranslated!) : countForeignChars(mergedContent),
            errorMessage: null,
            usedModel: null,
            retryCount: 0,
            processingDuration: 0
        };
        
        core.setFiles((prev: FileItem[]) => [...prev, newFile]);
        ui.addToast(`Đã gộp ${selected.length} file thành "${newName}"`, 'success');
        
        // Optional: Select the new file
        ui.setSelectedFiles(new Set([newFile.id]));
    };

    // ENFORCE DICTIONARY
    const handleDictionaryEnforce = () => {
        if (!core.additionalDictionary) {
             ui.addToast("Từ điển trống", 'warning');
             return;
        }
        
        const lines = core.additionalDictionary.split('\n');
        const pairs = lines.map((line: string) => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//') || !trimmed.includes('=')) return null;
            const parts = line.split('=');
            const key = parts[0].trim().replace(/^\[|\]$/g, '');
            const value = parts.slice(1).join('=').trim();
            if (!key) return null;
            return {
                find: key,
                replace: value,
                useRegex: false
            };
        }).filter((p: any): p is {find: string, replace: string, useRegex: boolean} => p !== null);
        
        if (pairs.length === 0) {
             ui.addToast("Không tìm thấy từ vựng hợp lệ để áp dụng", 'warning');
             return;
        }
        
        const scope = ui.selectedFiles.size > 0 ? 'selected' : 'all';
        handleFindReplace(pairs, scope);
    };

    // FIND AND REPLACE LOGIC
    const handleFindReplace = (pairs: {find: string, replace: string, useRegex?: boolean}[], scope: 'all' | 'selected') => {
        let count = 0;
        const targetIds = scope === 'selected' ? ui.selectedFiles : new Set(core.files.map((f: FileItem) => f.id));
        
        // Pre-compile regexes to avoid recompiling for every file and catch errors early
        const compiledPairs = pairs.map(p => {
            if (p.useRegex && p.find) {
                try {
                    return { ...p, regex: new RegExp(p.find, 'g') };
                } catch (e: any) {
                    ui.addToast(`Regex không hợp lệ: ${p.find} (${e.message})`, 'error');
                    return null;
                }
            }
            return p;
        }).filter((p: any): p is typeof pairs[0] & { regex?: RegExp } => p !== null);

        if (compiledPairs.length === 0 && pairs.length > 0) return; // All regexes failed

        const newFiles = core.files.map((f: FileItem) => {
            if (!targetIds.has(f.id)) return f;
            // Target translated content only
            if (f.translatedContent) {
                let newText = f.translatedContent;
                let changed = false;
                compiledPairs.forEach(p => {
                    if (p.regex) {
                        const nextText = newText.replace(p.regex, p.replace);
                        if (nextText !== newText) {
                            newText = nextText;
                            changed = true;
                        }
                    } else if (p.find) {
                        // Use global replace, made resilient to whitespace differences
                        const escaped = p.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        const robustSpaceEscaped = escaped.replace(/\s+/g, '\\s+');
                        const regex = new RegExp(robustSpaceEscaped, 'g');
                        const nextText = newText.replace(regex, () => p.replace);
                        if (nextText !== newText) {
                            newText = nextText;
                            changed = true;
                        }
                    }
                });
                
                if (changed) {
                    count++;
                    const newRawCount = countForeignChars(newText);
                    return { ...f, translatedContent: newText, remainingRawCharCount: newRawCount, status: FileStatus.COMPLETED };
                }
            }
            return f;
        });
        
        if (count > 0) {
            core.setFiles(newFiles);
            ui.addToast(`Đã thay thế nội dung trong ${count} file`, 'success');
        } else {
            ui.addToast("Không tìm thấy nội dung cần thay thế", 'info');
        }
    };

    const handleFindReplaceInFile = (fileId: string, find: string, replace: string) => {
        if (!find) return;
        core.setFiles((prev: FileItem[]) => prev.map(f => {
            if (f.id === fileId && f.translatedContent) {
                const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const robustSpaceEscaped = escaped.replace(/\s+/g, '\\s+');
                const regex = new RegExp(robustSpaceEscaped, 'g');
                
                const newContent = f.translatedContent.replace(regex, () => replace);
                if (newContent !== f.translatedContent) {
                    const newRawCount = countForeignChars(newContent);
                    ui.addToast("Đã thay thế tất cả", "success");
                    return { ...f, translatedContent: newContent, remainingRawCharCount: newRawCount, status: FileStatus.COMPLETED };
                }
            }
            return f;
        }));
    };

    // Smart Start Run
    const handleSmartStartRun = async (useSearch: boolean, additionalRules: string, sampling: { start: number, middle: number, end: number }) => {
        if (!core.storyInfo.title) { ui.addToast("Vui lòng nhập tên truyện", 'error'); return; }
        try {
            ui.setSmartStartStep('analyzing');
            ui.addToast("Bắt đầu phân tích ngữ cảnh mẫu...", 'info');
            const glossaryResult = await analyzeStoryContext(core.files, core.storyInfo, core.additionalDictionary, useSearch, additionalRules, sampling, core.enabledModels);
            
            const currentDict = core.additionalDictionary || "";
            const prefix = currentDict.trim() ? "\n\n" : "";
            const newFullDictionary = currentDict.trim() + prefix + glossaryResult;
            const newContextNotes = (core.storyInfo.contextNotes || "") + (core.storyInfo.contextNotes ? "\n\n" : "") + glossaryResult;
            
            core.setAdditionalDictionary(newFullDictionary);
            core.setStoryInfo((prev: StoryInfo) => ({ ...prev, contextNotes: newContextNotes, additionalRules: additionalRules }));
            ui.setDictTab('custom');
            
            const postAnalysisStoryInfo = { ...core.storyInfo, contextNotes: newContextNotes, additionalRules: additionalRules };
            
            if (ui.autoOptimizePrompt) {
                ui.setSmartStartStep('optimizing');
                ui.addToast("Đang kiến trúc Prompt dựa trên ngữ cảnh vừa tìm được...", 'info');
                const dynamicBasePrompt = generateBasePrompt(postAnalysisStoryInfo.genres, postAnalysisStoryInfo.worldSetting || [], core.storyInfo.enableTitleFormatting !== false);
                const optimized = await optimizePrompt(dynamicBasePrompt, postAnalysisStoryInfo, newContextNotes, newFullDictionary, additionalRules, core.enabledModels);
                core.setPromptTemplate(optimized);
            }
            
            core.saveSession(); // Trigger save
            ui.setSmartStartStep('idle');
            ui.setShowSmartStartModal(false);
            ui.addToast("Đã cập nhật bộ quy tắc & Series Bible mới!", 'success');
            ui.setShowStartOptions(true);
            
        } catch (e: any) {
            ui.setSmartStartStep('idle');
            ui.addToast(`Lỗi Smart Start: ${e.message}`, 'error');
        }
    };

    // Name Analysis
    const handleNameAnalysis = async (config: { mode: 'only_char' | 'full' | 'deep_context'; scope: 'smart' | 'range' | 'full'; rangeStart: number; rangeEnd: number; updatedStoryInfo: StoryInfo; useSearch: boolean; additionalRules?: string; sampling?: {start: number, middle: number, end: number} }) => {
        if (core.files.length === 0) return;
        core.setStoryInfo(config.updatedStoryInfo);
        ui.setIsAnalyzingNames(true);
        ui.setNameAnalysisProgress({ current: 0, total: 1, stage: 'Đang chuẩn bị dữ liệu...' });
        
        let filesToAnalyze = sortFiles([...core.files]);
        const totalFileCount = filesToAnalyze.length;
        
        if (config.scope === 'range') {
            const startIdx = Math.max(0, config.rangeStart - 1);
            const endIdx = Math.min(totalFileCount, config.rangeEnd);
            filesToAnalyze = filesToAnalyze.slice(startIdx, endIdx);
        } else if (config.scope === 'smart' && config.sampling) {
            filesToAnalyze = getSmartSampledFiles(filesToAnalyze, config.sampling);
        }

        const allContent = filesToAnalyze.map(f => f.content).join('\n');
        const chunks = [];
        const CHUNK_SIZE = 800000;
        for (let i = 0; i < allContent.length; i += CHUNK_SIZE) chunks.push(allContent.substring(i, i + CHUNK_SIZE));
        
        ui.setNameAnalysisProgress({ current: 0, total: chunks.length, stage: `Đang chuẩn bị ${chunks.length} phần dữ liệu...` });
        const results: string[] = [];

        try {
            const isDeep = config.mode === 'deep_context';
            let targetModels = isDeep 
                ? ['gemini-3.1-pro-preview', 'gemini-3.5-flash'].filter(id => core.enabledModels?.includes(id) ?? true)
                : ['gemini-3.5-flash', 'gemini-3.1-pro-preview'].filter(id => core.enabledModels?.includes(id) ?? true);
                
            if (targetModels.length === 0) {
                targetModels = isDeep ? ['gemini-3.1-pro-preview', 'gemini-3.5-flash'] : ['gemini-3.5-flash', 'gemini-3.1-pro-preview'];
            }
            const CONCURRENCY = 2;
            
            const totalBatches = Math.ceil(chunks.length / CONCURRENCY);
            for (let i = 0; i < chunks.length; i += CONCURRENCY) {
                const batchNum = Math.floor(i / CONCURRENCY) + 1;
                const batch = chunks.slice(i, i + CONCURRENCY);
                
                // Cập nhật chi tiết tiến độ Batch
                ui.setNameAnalysisProgress({ 
                    current: i + 1, 
                    total: chunks.length, 
                    stage: `Đang phân tích Batch ${batchNum}/${totalBatches} (Phần dữ liệu ${i + 1}-${Math.min(i + CONCURRENCY, chunks.length)})` 
                });
                
                const batchPromises = batch.map(async (chunk, idx) => {
                    // Rotate models: 3.1 Pro -> 3.5 Flash. Only use 3.1 Pro for the first 3 batches to save quota.
                    let currentTargetModels = targetModels;
                    if (isDeep && batchNum > 3) {
                        const flashModel = 'gemini-3.5-flash';
                        currentTargetModels = core.enabledModels && !core.enabledModels.includes(flashModel) && targetModels.length > 0 
                            ? [targetModels[targetModels.length - 1]] // Fallback to last available if flash not enabled
                            : [flashModel];
                    }
                    const primaryModel = isDeep ? currentTargetModels[idx % currentTargetModels.length] : currentTargetModels[0];
                    
                    // Fallback list: Primary -> Others in currentTargetModels
                    const models = [
                        primaryModel,
                        ...(isDeep ? currentTargetModels.filter(m => m !== primaryModel) : currentTargetModels.length > 1 ? [currentTargetModels[1]] : [])
                    ];
                    
                    try {
                        if (config.mode === 'deep_context') {
                            return await analyzeContextBatch(chunk, config.updatedStoryInfo, core.additionalDictionary, config.useSearch, models, config.additionalRules || "", core.enabledModels);
                        } else {
                            return await analyzeNameBatch(chunk, config.updatedStoryInfo, config.mode as 'only_char' | 'full', config.useSearch, config.additionalRules || "", models, core.enabledModels);
                        }
                    } catch (e: any) {
                        console.warn(`Primary models failed for chunk ${i + idx}, falling back to Flash for raw analysis.`, e);
                        try {
                            if (config.mode === 'deep_context') {
                                const flashRes = await analyzeContextBatch(chunk, config.updatedStoryInfo, core.additionalDictionary, config.useSearch, ['gemini-3.5-flash'], (config.additionalRules || "") + "\nLƯU Ý: ĐÂY LÀ BẢN PHÂN TÍCH THÔ DO HẾT QUOTA. CHỈ TRÍCH XUẤT NHANH CÁC DANH TỪ RIÊNG.", core.enabledModels);
                                return flashRes + "\n[GHI CHÚ: BẢN PHÂN TÍCH THÔ BẰNG FLASH DO HẾT QUOTA]";
                            } else {
                                const flashRes = await analyzeNameBatch(chunk, config.updatedStoryInfo, config.mode as 'only_char' | 'full', config.useSearch, (config.additionalRules || "") + "\nLƯU Ý: ĐÂY LÀ BẢN PHÂN TÍCH THÔ DO HẾT QUOTA. CHỈ TRÍCH XUẤT NHANH CÁC DANH TỪ RIÊNG.", ['gemini-3.5-flash'], core.enabledModels);
                                return flashRes + "\n[GHI CHÚ: BẢN PHÂN TÍCH THÔ BẰNG FLASH DO HẾT QUOTA]";
                            }
                        } catch (flashError: any) {
                            console.error(`Flash fallback also failed for chunk ${i + idx}:`, flashError);
                            return `\n// [LỖI] Không thể phân tích phần dữ liệu ${i + idx + 1}: ${flashError.message || flashError.toString()}`;
                        }
                    }
                });
                results.push(...await Promise.all(batchPromises));
            }

            if (config.mode === 'deep_context') {
                if (core.storyInfo?.contextNotes) {
                    results.unshift(core.storyInfo.contextNotes);
                }
                
                ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Đang hợp nhất ngữ cảnh (Merging)..." });
                const mergedContext = await mergeContexts(results, config.updatedStoryInfo, core.enabledModels);
                
                let finalAdditionalRules = config.additionalRules || "";
                ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Đang tinh chỉnh quy tắc bổ sung..." });
                finalAdditionalRules = await refineAdditionalRules(finalAdditionalRules, mergedContext, config.updatedStoryInfo, core.enabledModels);

                ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Đang tổng hợp cốt truyện..." });
                const refinedSummary = await refineSummary(mergedContext, config.updatedStoryInfo, core.enabledModels);

                ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Đang trích xuất từ điển từ ngữ cảnh..." });
                const extractedGlossary = extractGlossaryBlocks(mergedContext);
                
                if (extractedGlossary) {
                     core.setAdditionalDictionary((prev: string) => {
                         const newDict = prev ? prev + '\n' + extractedGlossary : extractedGlossary;
                         return deduplicateDictionary(newDict);
                     });
                }
                
                core.setStoryInfo((prev: StoryInfo) => ({ 
                    ...prev, 
                    summary: refinedSummary,
                    contextNotes: mergedContext,
                    additionalRules: finalAdditionalRules
                }));
                downloadTextFile(`${config.updatedStoryInfo.title}_Context.txt`, mergedContext);
                if (extractedGlossary) {
                    downloadTextFile(`${config.updatedStoryInfo.title}_ExtractedDict.txt`, extractedGlossary);
                }

                // TRÍ TUỆ BÌA TUYỆT ĐỐI (Cover Design Base)
                if (!core.coverImage) {
                    ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Trí tuệ bìa tuyệt đối: Đang phân tích logic hình ảnh..." });
                    const coverPrompt = await createCoverPrompt(config.updatedStoryInfo, refinedSummary, core.enabledModels);
                    core.setStoryInfo((prev: StoryInfo) => ({ ...prev, image_prompt: coverPrompt }));
                    
                    ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Đang vẽ ảnh bìa (Gemini 2.5 Flash Image)..." });
                    const baseCover = await generateCoverImage(coverPrompt, core.enabledModels);
                    if (baseCover) {
                         ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Đang in Typography chữ lên ảnh bìa..." });
                         const finalCover = await addTextToCover(baseCover, config.updatedStoryInfo.title || "Vô Danh", config.updatedStoryInfo.author || "Khuyết Danh");
                         core.setCoverImage(finalCover);
                    }
                }

            } else {
                ui.setNameAnalysisProgress({ current: chunks.length, total: chunks.length, stage: "Đang lọc trùng và tạo từ điển..." });
                const cleanDictionary = deduplicateDictionary(results.join("\n"));
                core.setAdditionalDictionary((prev: string) => (prev ? prev + '\n' + cleanDictionary : cleanDictionary));
                ui.setDictTab('custom');
                downloadTextFile(`${config.updatedStoryInfo.title}_Dictionary.txt`, cleanDictionary);
            }
            ui.addToast("Phân tích hoàn tất!", "success");
            
            // --- FIX AUTOMATION HANG: Resume automation if running ---
            if (automation.automationState.isRunning) {
                automation.resumeAutomationWithCooldown();
            }

        } catch (e: any) {
            ui.addToast(`Lỗi phân tích: ${e.message}`, "error");
        } finally {
            ui.setIsAnalyzingNames(false);
            ui.setShowNameAnalysisModal(false);
        }
    };

    const handleRefineContext = async () => {
        if (!core.storyInfo.contextNotes) return;
        ui.setIsRefiningContext(true);
        try {
            const refined = await refineRawContext(core.storyInfo.contextNotes, core.storyInfo, core.enabledModels);
            core.setStoryInfo((prev: StoryInfo) => ({ ...prev, contextNotes: refined }));
            ui.addToast("Đã hợp nhất ngữ cảnh thành công!", "success");
        } catch (e: any) {
            ui.addToast(`Lỗi hợp nhất: ${e.message}`, "error");
        } finally {
            ui.setIsRefiningContext(false);
        }
    };

    const handleRefineSummary = async () => {
        if (!core.storyInfo.contextNotes) {
            ui.addToast("Không có ngữ cảnh (Series Bible) để tạo tóm tắt. Cần phân tích ngữ cảnh trước.", "warning");
            return;
        }
        ui.addToast("Đang tạo tóm tắt...", "info");
        try {
            const refinedSummary = await refineSummary(core.storyInfo.contextNotes, core.storyInfo, core.enabledModels);
            core.setStoryInfo((prev: StoryInfo) => ({ ...prev, summary: refinedSummary }));
            ui.addToast("Tạo tóm tắt thành công!", "success");
        } catch (e: any) {
            ui.addToast(`Lỗi tạo tóm tắt: ${e.message}`, "error");
        }
    };

    const handleRefineAdditionalRules = async () => {
        if (!core.storyInfo.contextNotes) {
            ui.addToast("Không có ngữ cảnh (Series Bible) để tạo quy tắc. Cần phân tích ngữ cảnh trước.", "warning");
            return;
        }
        ui.addToast("Đang tinh chỉnh quy tắc bổ sung...", "info");
        try {
            const finalAdditionalRules = await refineAdditionalRules(core.storyInfo.additionalRules || "", core.storyInfo.contextNotes, core.storyInfo, core.enabledModels);
            core.setStoryInfo((prev: StoryInfo) => ({ ...prev, additionalRules: finalAdditionalRules }));
            ui.addToast("Tinh chỉnh quy tắc thành công!", "success");
        } catch (e: any) {
            ui.addToast(`Lỗi tinh chỉnh quy tắc: ${e.message}`, "error");
        }
    };

    const handleFilterMismatchedRatio = () => {
        const mismatchedIds = new Set<string>();
        const lang = core.storyInfo.languages[0] || "";

        core.files.forEach((f: FileItem) => {
            if (f.status === FileStatus.COMPLETED && f.translatedContent) {
                const integrity = validateTranslationIntegrity(f.content, f.translatedContent, core.ratioLimits, lang);
                if (!integrity.isValid && integrity.reason?.includes('Nội dung quá')) {
                    mismatchedIds.add(f.id);
                }
            }
        });

        if (mismatchedIds.size > 0) {
            ui.setConfirmModal({
                isOpen: true,
                title: `Phát hiện ${mismatchedIds.size} file lệch Ratio`,
                message: "Bạn có muốn chọn các file này và xóa nội dung dịch cũ để chuẩn bị cho Smart Fix không?",
                isDanger: true,
                confirmText: "Chọn & Xóa nội dung",
                onConfirm: () => {
                    core.setFiles((prev: FileItem[]) => prev.map(f => 
                        mismatchedIds.has(f.id) ? { ...f, translatedContent: null, status: FileStatus.IDLE, remainingRawCharCount: 0, usedModel: undefined, errorMessage: 'Lệch Ratio' } : f
                    ));
                    ui.setSelectedFiles(mismatchedIds);
                    ui.setFilterStatuses(new Set(['selected']));
                    ui.setCurrentPage(1);
                    ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}));
                    ui.addToast(`Đã chọn ${mismatchedIds.size} file và xóa nội dung dịch cũ.`, 'success');
                },
                onCancel: () => ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}))
            });
        } else {
            ui.addToast("Không tìm thấy file nào có tỉ lệ dịch bị lệch.", 'info');
        }
    };

    // --- UI Handlers ---
    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files) fileHandler.processFiles(Array.from(e.target.files)); e.target.value = ''; };
    const handleTranslatedFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files) fileHandler.processFiles(Array.from(e.target.files), true); e.target.value = ''; };
    
    // Confirmed Delete Handlers
    const handleRemoveFile = (id: string) => { 
        ui.setConfirmModal({
            isOpen: true,
            title: "Xóa File?",
            message: "Bạn có chắc chắn muốn xóa file này không?",
            isDanger: true,
            confirmText: "Xóa Ngay",
            onConfirm: () => {
                core.setFiles((prev: FileItem[]) => prev.filter(f => f.id !== id)); 
                ui.setSelectedFiles((prev: Set<string>) => { const n = new Set(prev); n.delete(id); return n; }); 
                ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}));
                ui.addToast("Đã xóa file", "success");
            },
            onCancel: () => ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}))
        });
    };

    const handleSmartDelete = () => {
        if (ui.selectedFiles.size === 0) return;
        ui.setConfirmModal({
            isOpen: true,
            title: `Xóa ${ui.selectedFiles.size} File?`,
            message: "Hành động này sẽ xóa các file đang chọn khỏi danh sách. Bạn có chắc không?",
            isDanger: true,
            confirmText: "Xóa Tất Cả Chọn",
            onConfirm: () => {
                core.setFiles((prev: FileItem[]) => prev.filter(f => !ui.selectedFiles.has(f.id)));
                ui.setSelectedFiles(new Set());
                ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}));
                ui.addToast("Đã xóa các file đã chọn", "success");
            },
            onCancel: () => ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}))
        });
    };

    const requestDeleteAll = () => {
        if (core.files.length === 0) return;
        ui.setConfirmModal({
            isOpen: true,
            title: "Xóa Toàn Bộ?",
            message: "CẢNH BÁO: Hành động này sẽ xóa sạch tất cả các file hiện có. Dữ liệu chưa lưu sẽ bị mất.",
            isDanger: true,
            confirmText: "XÓA HẾT",
            onConfirm: () => {
                core.setFiles([]);
                ui.setSelectedFiles(new Set());
                ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}));
                ui.addToast("Đã dọn sạch danh sách file", "success");
            },
            onCancel: () => ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}))
        });
    };

    const requestResetApp = () => {
        ui.setConfirmModal({
            isOpen: true,
            title: "Reset Toàn Bộ App?",
            message: "CẢNH BÁO NGUY HIỂM: Hành động này sẽ xóa sạch toàn bộ dữ liệu, file và cài đặt. Ứng dụng sẽ trở về trạng thái như mới cài đặt. Bạn có chắc chắn muốn tiếp tục?",
            isDanger: true,
            confirmText: "RESET TOÀN BỘ",
            onConfirm: () => {
                core.performSoftReset();
                ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}));
                ui.addToast("Đã reset toàn bộ ứng dụng", "success");
            },
            onCancel: () => ui.setConfirmModal((prev: any) => ({...prev, isOpen: false}))
        });
    };

    const handleSelectFile = (id: string, shiftKey: boolean) => {
        const newSelected = new Set(ui.selectedFiles);
        if (shiftKey && ui.lastSelectedId) {
            const idx1 = core.files.findIndex((f: FileItem) => f.id === ui.lastSelectedId);
            const idx2 = core.files.findIndex((f: FileItem) => f.id === id);
            const start = Math.min(idx1, idx2);
            const end = Math.max(idx1, idx2);
            for (let i = start; i < end + 1; i++) newSelected.add(core.files[i].id);
        } else {
            if (newSelected.has(id)) newSelected.delete(id); else newSelected.add(id);
            ui.setLastSelectedId(id);
        }
        ui.setSelectedFiles(newSelected);
    };
    const selectAll = () => { if (ui.selectedFiles.size === core.files.length) ui.setSelectedFiles(new Set()); else ui.setSelectedFiles(new Set(core.files.map((f: FileItem) => f.id))); };
    
    // IMPLEMENTED: Handle Range Select
    const handleRangeSelect = () => {
        const start = parseInt(ui.rangeStart);
        const end = parseInt(ui.rangeEnd);
        
        if (isNaN(start) || isNaN(end) || start > end || start < 1) {
            ui.addToast("Vui lòng nhập khoảng hợp lệ (Start <= End)", "warning");
            return;
        }

        // Note: core.files are NOT guaranteed to be sorted by index unless we sort them.
        // But usually they are displayed in list order. We'll select based on Array Index (1-based for user).
        const newSelected = new Set(ui.selectedFiles);
        const maxIndex = core.files.length;
        const actualStart = Math.max(0, start - 1);
        const actualEnd = Math.min(maxIndex, end);

        for (let i = actualStart; i < actualEnd; i++) {
            newSelected.add(core.files[i].id);
        }
        
        ui.setSelectedFiles(newSelected);
        ui.addToast(`Đã chọn ${newSelected.size} file (Từ ${start} đến ${actualEnd})`, "success");
    };

    const handleQuickParse = () => {
        if (!ui.quickInput.trim()) return;
        // Simple parse for demo
        ui.setQuickInput('');
        ui.addToast("Đã cập nhật thẻ thông tin", "success");
    };

    // --- IMPLEMENTED: Test Model Logic ---
    const handleTestModel = async (modelId: string) => {
        ui.setTestingModelId(modelId);
        const result = await testModelConnection(modelId);
        if (result.success) {
            ui.addToast(result.message, 'success');
        } else {
            ui.addToast(result.message, 'error');
        }
        ui.setTestingModelId(null);
    };

    // --- IMPLEMENTED: Download Selected Files ---
    const handleDownloadSelected = async () => {
        if (ui.selectedFiles.size === 0) { ui.addToast("Chưa chọn file nào", "warning"); return; }
        
        const selectedItems = core.files.filter((f: FileItem) => ui.selectedFiles.has(f.id));
        const readyFiles = selectedItems.filter((f: FileItem) => !!f.translatedContent);
        
        if (readyFiles.length === 0) { 
            ui.addToast("Các file đã chọn chưa có nội dung dịch.", "error"); 
            return; 
        }

        ui.setActionProgress({ current: 0, total: 100, message: "Đang nén các file đã chọn..." });
        try {
            const fileName = generateExportFileName(core.storyInfo.title, core.storyInfo.author, '_Selected.zip');
            await downloadTranslatedAsZip(readyFiles, fileName, (percent, msg) => { 
                ui.setActionProgress({ current: percent, total: 100, message: msg }); 
            });
            ui.addToast(`Đã tải ${readyFiles.length} file được chọn`, 'success');
        } catch (e: any) { 
            ui.addToast(`Lỗi tải xuống: ${e.message}`, 'error'); 
        } finally { 
            ui.setActionProgress(null); 
        }
    };

    const handleRescueCopy = (e: React.MouseEvent, file: FileItem) => {
        e.stopPropagation();
        const prompt = core.promptTemplate
            .replace(/\{\{title\}\}/gi, core.storyInfo.title || 'Untitled')
            .replace(/\{\{author\}\}/gi, core.storyInfo.author || 'Unknown')
            .replace(/\{\{languages\}\}/gi, core.storyInfo.languages.join(', '))
            .replace(/\{\{genres\}\}/gi, core.storyInfo.genres.join(', '))
            .replace(/\{\{personalities\}\}/gi, core.storyInfo.mcPersonality.join(', '))
            .replace(/\{\{settings\}\}/gi, core.storyInfo.worldSetting.join(', '))
            .replace(/\{\{flows\}\}/gi, core.storyInfo.sectFlow.join(', '))
            .replace(/\{\{contextNotes\}\}/gi, core.storyInfo.contextNotes || '')
            .replace(/\{\{additionalRules\}\}/gi, core.storyInfo.additionalRules || '');
        
        const dict = core.additionalDictionary ? `\n\n=== TỪ ĐIỂN ===\n${core.additionalDictionary}` : '';
        const fullText = `${prompt}${dict}\n\n=== RAW TEXT ===\n${file.content}`;
        
        navigator.clipboard.writeText(fullText).then(() => {
            ui.addToast("Đã copy prompt và raw text để cứu hộ!", "success");
        }).catch(() => {
            ui.addToast("Lỗi khi copy!", "error");
        });
    };

    // --- IMPLEMENTED: Upload Handlers ---
    const handleContextFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const content = await readFileAsText(file);
            core.setStoryInfo((prev: StoryInfo) => ({ ...prev, contextNotes: content }));
            ui.addToast("Đã tải lên file Ngữ Cảnh (Context)", "success");
        } catch(e: any) { ui.addToast(`Lỗi đọc file: ${e.message}`, "error"); }
        e.target.value = '';
    };

    const handlePromptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const content = await readFileAsText(file);
            core.setPromptTemplate(content);
            ui.addToast("Đã tải lên Prompt mới", "success");
        } catch(e: any) { ui.addToast(`Lỗi đọc file: ${e.message}`, "error"); }
        e.target.value = '';
    };

    const handleDictionaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        
        let combinedContent = core.additionalDictionary || "";
        let count = 0;

        try {
            for (let i = 0; i < files.length; i++) {
                const content = await readFileAsText(files[i]);
                combinedContent += (combinedContent ? "\n" : "") + content;
                count++;
            }
            core.setAdditionalDictionary(combinedContent);
            ui.setDictTab('custom');
            ui.addToast(`Đã gộp ${count} file vào Từ điển`, "success");
        } catch(e: any) { ui.addToast(`Lỗi đọc file: ${e.message}`, "error"); }
        e.target.value = '';
    };

    return {
        handleManualCleanup,
        handleRemoveJunk,
        handleSaveSelected,
        handleMergeSelected,
        handleDictionaryEnforce,
        handleFindReplace,
        handleFindReplaceInFile,
        handleSmartStartRun,
        handleNameAnalysis,
        handleRefineContext,
        handleRefineSummary,
        handleRefineAdditionalRules,
        handleFilterMismatchedRatio,
        handleFileUpload,
        handleTranslatedFileUpload,
        handleRemoveFile,
        handleSmartDelete,
        requestDeleteAll,
        requestResetApp,
        handleSelectFile,
        selectAll,
        handleRangeSelect,
        handleQuickParse,
        handleTestModel,
        handleDownloadSelected,
        handleRescueCopy,
        handleContextFileUpload,
        handlePromptUpload,
        handleDictionaryUpload
    };
};
