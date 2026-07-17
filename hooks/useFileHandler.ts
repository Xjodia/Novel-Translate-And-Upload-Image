
import React from 'react';
import { FileItem, FileStatus, StoryInfo } from '../types';
import { unzipFiles, parseEpub, parseDocx, parsePdf, readFileAsText, parseFilenameMetadata, renumberFiles, sortFiles, createMergedFile, downloadRawAsZip, downloadTranslatedAsZip, generateExportFileName, downloadTextFile, generateEpub, downloadEpubFile, downloadDocxFile, fileToBase64, base64ToFile, downloadJsonFile } from '../utils/fileHelpers';
import { clearDatabase } from '../utils/storage';
import { detectJunkChapter, fixMergedTitle, splitLargeChapter, detectFragmentationMultiplier, countForeignChars } from '../src/utils/text';

export const useFileHandler = (
    core: any, // useCoreState return type
    ui: any,   // useUIState return type
    onFilesAdded?: () => void
) => {
    
    // --- IMPORT LOGIC ---
    const processFiles = async (fileList: File[], isTranslatedImport: boolean = false) => {
        if (fileList.length === 0) return;
        ui.setImportProgress({ current: 0, total: fileList.length, message: 'Đang chuẩn bị...' });
        const processedNewFiles: FileItem[] = [];
        const updatedStoryInfo = { ...core.storyInfo };
        let infoFound = false;
        let needsExplicitSplit = false;

        try {
            for (let i = 0; i < fileList.length; i++) {
                const file = fileList[i];
                ui.setImportProgress({ current: i, total: fileList.length, message: `Đang đọc ${file.name}...` });
                await new Promise(r => setTimeout(r, 20));

                const createNewFileItem = (name: string, content: string): FileItem => {
                    const fragMultiplier = detectFragmentationMultiplier(content);
                    const isFragmentedSource = fragMultiplier > 1.05;
                    
                    return {
                        id: crypto.randomUUID(),
                        name: name,
                        content: content,
                        translatedContent: isTranslatedImport ? content : null,
                        status: isTranslatedImport ? FileStatus.COMPLETED : FileStatus.IDLE,
                        retryCount: 0,
                        originalCharCount: content.length,
                        remainingRawCharCount: isTranslatedImport ? countForeignChars(content) : content.length,
                        isFragmentedSource
                    };
                };

                if (file.name.endsWith('.zip')) {
                    try {
                        const { title, author } = parseFilenameMetadata(file.name);
                        if (title && !updatedStoryInfo.title) { updatedStoryInfo.title = title; if (author) updatedStoryInfo.author = author; infoFound = true; }
                        const extractedFiles = await unzipFiles(file, (current, total, percent) => {
                            ui.setImportProgress({ current: percent, total: 100, message: `Đang mở chương ${current} / ${total}` });
                        });
                        // ... existing extractedFiles logic ...
                        if (isTranslatedImport) {
                            extractedFiles.forEach(f => {
                                f.translatedContent = f.content;
                                f.status = FileStatus.COMPLETED;
                                f.remainingRawCharCount = countForeignChars(f.content);
                            });
                        }
                        processedNewFiles.push(...extractedFiles);
                    } catch { ui.addToast(`Lỗi ZIP: ${file.name}`, 'error'); }
                } else if (file.name.endsWith('.epub')) {
                    try {
                        const result = await parseEpub(file, (current, total, percent) => {
                            ui.setImportProgress({ current: percent, total: 100, message: `Đang đọc chương ${current} / ${total}` });
                        });
                        if (result.info.title && !updatedStoryInfo.title) { updatedStoryInfo.title = result.info.title; if (result.info.author && !updatedStoryInfo.author) { updatedStoryInfo.author = result.info.author; } infoFound = true; }
                        if (result.coverBlob) { core.setCoverImage(new File([result.coverBlob], "cover.jpg", { type: result.coverBlob.type })); }
                        
                        let epubFiles = result.files;
                        if (isTranslatedImport) {
                            epubFiles = epubFiles.map(f => ({
                                ...f,
                                translatedContent: f.content,
                                status: FileStatus.COMPLETED,
                                remainingRawCharCount: countForeignChars(f.content)
                            }));
                        }

                        if (result.needsSplit && epubFiles.length === 1) { needsExplicitSplit = true; processedNewFiles.push(epubFiles[0]); } else { processedNewFiles.push(...epubFiles); }
                    } catch (e: any) { ui.addToast(`Lỗi EPUB: ${e.message}`, 'error'); }
                } else if (file.name.endsWith('.docx') || file.name.endsWith('.doc')) {
                    try {
                        const { content, title, author } = await parseDocx(file);
                        if (title && !updatedStoryInfo.title) { updatedStoryInfo.title = title; infoFound = true; }
                        if (author && !updatedStoryInfo.author) { updatedStoryInfo.author = author; infoFound = true; }
                        if (!infoFound) { const meta = parseFilenameMetadata(file.name); if(meta.title) updatedStoryInfo.title = meta.title; if(meta.author) updatedStoryInfo.author = meta.author; infoFound = true; }
                        processedNewFiles.push(createNewFileItem(file.name, content));
                    } catch(e: any) { ui.addToast(`Lỗi DOCX: ${e.message}`, 'error'); }
                } else if (file.name.endsWith('.pdf')) {
                    try {
                        const { content, files, title, author } = await parsePdf(file, (percent, msg) => ui.setImportProgress({current: percent, total: 100, message: msg}));
                        if (title && !updatedStoryInfo.title) { updatedStoryInfo.title = title; infoFound = true; }
                        if (author && !updatedStoryInfo.author) { updatedStoryInfo.author = author; infoFound = true; }
                        if (!infoFound) { const meta = parseFilenameMetadata(file.name); if(meta.title) updatedStoryInfo.title = meta.title; if(meta.author) updatedStoryInfo.author = meta.author; infoFound = true; }
                        if (files.length > 0) { 
                            if (isTranslatedImport) {
                                files.forEach(f => {
                                    f.translatedContent = f.content;
                                    f.status = FileStatus.COMPLETED;
                                    f.remainingRawCharCount = countForeignChars(f.content);
                                });
                            }
                            processedNewFiles.push(...files); 
                        } else { 
                            processedNewFiles.push(createNewFileItem(file.name, content)); 
                        }
                    } catch (e: any) { ui.addToast(`Lỗi PDF: ${e.message}`, 'error'); }
                } else if (file.name.endsWith('.txt')) {
                    const content = await readFileAsText(file);
                    processedNewFiles.push(createNewFileItem(file.name, content));
                }
            }

            if (processedNewFiles.length === 0) { ui.setImportProgress(null); return; }
            
            const hasLargeFile = processedNewFiles.some(f => f.content.length > 10000);
            
            if (processedNewFiles.length > 1 && hasLargeFile && !needsExplicitSplit) {
                ui.setImportModal({ isOpen: false, pendingFiles: processedNewFiles, tempInfo: infoFound ? updatedStoryInfo : null });
                ui.setZipActionModal(true);
                ui.setImportProgress(null);
                return;
            }

            if (needsExplicitSplit || hasLargeFile) {
                ui.setImportProgress({ current: 100, total: 100, message: 'Phát hiện chương gộp. Đang hợp nhất để tách lại...' });
                await new Promise(r => setTimeout(r, 100));
                const sortedForMerge = sortFiles(processedNewFiles);
                const hugeContent = sortedForMerge.map(f => f.content).join('\n\n');
                const mergedTitle = infoFound ? updatedStoryInfo.title : sortedForMerge[0].name;
                if (infoFound) core.setStoryInfo(updatedStoryInfo);
                ui.setSplitterModal({ isOpen: true, content: hugeContent, name: mergedTitle });
                ui.setImportProgress(null);
                return;
            }

            if (core.files.length > 0) {
                ui.setImportModal({ isOpen: true, pendingFiles: processedNewFiles, tempInfo: infoFound ? updatedStoryInfo : null });
            } else {
                const sorted = sortFiles(processedNewFiles);
                core.setFiles(sorted);
                if (infoFound) core.setStoryInfo(updatedStoryInfo);
                ui.setFilterStatuses(new Set()); // Clear filters
                ui.setFilterModels(new Set()); // Clear filters
                ui.addToast(`Đã thêm ${processedNewFiles.length} file`, 'success');
                onFilesAdded?.();
            }
        } catch (e: any) {
            ui.addToast(`Lỗi nhập file: ${e.message}`, 'error');
        } finally {
            ui.setImportProgress(null);
        }
    };

    const handleSplitConfirm = (splitFiles: FileItem[]) => {
        ui.setSplitterModal({ isOpen: false, content: '', name: '' });
        if (splitFiles.length === 0) { ui.addToast("Không tách được chương nào", 'error'); return; }
        
        // Chỉ chạy fixMergedTitle chủ động sau khi đã tách chương.
        const fixedSplitFiles = splitFiles.map(f => ({
            ...f,
            content: fixMergedTitle(f.content),
            originalCharCount: fixMergedTitle(f.content).length,
            remainingRawCharCount: fixMergedTitle(f.content).length
        }));

        if (core.files.length > 0) {
            ui.setImportModal({ isOpen: true, pendingFiles: fixedSplitFiles, tempInfo: null });
        } else {
            core.setFiles(fixedSplitFiles);
            ui.addToast(`Đã tách thành ${fixedSplitFiles.length} chương`, 'success');
            onFilesAdded?.();
        }
    };

    const handleImportAppend = () => {
        let nextIndex = 1;
        if (core.files.length > 0) {
            const lastFile = core.files[core.files.length - 1];
            const match = lastFile.name.match(/^(\d{5})\s/);
            if (match) { nextIndex = parseInt(match[1], 10) + 1; } else { nextIndex = core.files.length + 1; }
        }
        const renumberedFiles = renumberFiles(ui.importModal.pendingFiles, nextIndex);
        const merged = [...core.files, ...renumberedFiles];
        core.setFiles(sortFiles(merged));
        ui.setImportModal({ isOpen: false, pendingFiles: [] });
        ui.setFilterStatuses(new Set()); // Clear filters
        ui.setFilterModels(new Set()); // Clear filters
        ui.addToast(`Đã thêm nối tiếp ${ui.importModal.pendingFiles.length} file`, 'success');
        onFilesAdded?.();
    };

    const handleImportOverwrite = () => {
        core.setFiles(sortFiles(ui.importModal.pendingFiles));
        if (ui.importModal.tempInfo) {
            core.setStoryInfo({ ...ui.importModal.tempInfo, languages: ['Tiếng Trung'], genres: ['Tiên Hiệp'], mcPersonality: [], worldSetting: [], sectFlow: [], contextNotes: '', summary: '' });
            core.setAdditionalDictionary('');
            core.setCoverImage(null);
        }
        ui.setImportModal({ isOpen: false, pendingFiles: [] });
        ui.setFilterStatuses(new Set()); // Clear filters
        ui.setFilterModels(new Set()); // Clear filters
        ui.addToast(`Đã tạo truyện mới với ${ui.importModal.pendingFiles.length} file`, 'success');
        onFilesAdded?.();
    };

    const handleZipKeepSeparate = () => {
        ui.setZipActionModal(false);
        const pending = ui.importModal.pendingFiles;
        const info = ui.importModal.tempInfo;
        if (pending.length === 0) return;
        if (core.files.length > 0) {
            ui.setImportModal({ isOpen: true, pendingFiles: pending, tempInfo: info });
        } else {
            core.setFiles(sortFiles(pending));
            if (info) core.setStoryInfo(info);
            ui.setFilterStatuses(new Set()); // Clear filters
            ui.setFilterModels(new Set()); // Clear filters
            ui.addToast(`Đã nhập ${pending.length} file (Giữ nguyên cấu trúc)`, 'success');
            ui.setImportModal({ isOpen: false, pendingFiles: [] });
            onFilesAdded?.();
        }
    };

    const handleZipMergeAndSplit = () => {
        ui.setZipActionModal(false);
        const pending = ui.importModal.pendingFiles;
        const info = ui.importModal.tempInfo;
        if (pending.length === 0) return;
        const sortedForMerge = sortFiles(pending);
        const hugeContent = sortedForMerge.map(f => f.content).join('\n\n');
        const mergedTitle = info ? info.title : sortedForMerge[0].name;
        if (info) core.setStoryInfo(info);
        ui.setSplitterModal({ isOpen: true, content: hugeContent, name: mergedTitle });
        ui.setImportModal({ isOpen: false, pendingFiles: [] });
    };

    const handleAutoSplitChapters = (scope: 'all' | 'selected' | 'single', targetFileId?: string) => {
        let targets: FileItem[] = [];
        
        if (scope === 'single' && targetFileId) {
            const file = core.files.find((f: FileItem) => f.id === targetFileId);
            if (file) targets = [file];
        } else if (scope === 'selected') {
            targets = core.files.filter((f: FileItem) => ui.selectedFiles.has(f.id));
        } else {
            targets = [...core.files];
        }

        // Filter for files that are untranslated and length > 10000
        const filesToSplit = targets.filter(f => 
            (f.status === FileStatus.IDLE || f.status === FileStatus.ERROR) && 
            f.content && 
            f.content.length > 10000
        );

        if (filesToSplit.length === 0) {
            ui.addToast("Không tìm thấy chương gốc nào > 10k kí tự cần tách.", "info");
            return;
        }

        let newFilesList: FileItem[] = [];
        let splitCount = 0;
        let lastIndex = 0;

        for (let i = 0; i < core.files.length; i++) {
            const currentFile = core.files[i];
            const isTarget = filesToSplit.find(ft => ft.id === currentFile.id);
            
            if (isTarget) {
                const splits = splitLargeChapter(currentFile, 10000);
                if (splits.length > 1) {
                    newFilesList.push(...splits);
                    splitCount++;
                } else {
                    newFilesList.push(currentFile);
                }
            } else {
                newFilesList.push(currentFile);
            }
        }

        if (splitCount > 0) {
            core.setFiles(newFilesList);
            ui.addToast(`Đã tách thành công ${splitCount} chương lớn.`, "success");
            ui.setSelectedFiles(new Set()); // clear selected
        } else {
            ui.addToast("Không có chương nào thoả mãn độ dài để tách.", "info");
        }
    };

    const handlePasteConfirm = (title: string, content: string, isTranslated?: boolean) => {
        const contentLen = content.length;
        if (contentLen > 10000) {
            ui.setSplitterModal({ isOpen: true, content: content, name: title || "Truyện dán" });
            return;
        }
        
        const newFile: FileItem = { 
            id: crypto.randomUUID(), 
            name: title || `Chương ${core.files.length + 1}`, 
            content, 
            translatedContent: isTranslated ? content : null, 
            status: isTranslated ? FileStatus.COMPLETED : FileStatus.IDLE, 
            retryCount: 0, 
            originalCharCount: content.length, 
            remainingRawCharCount: isTranslated ? countForeignChars(content) : 0 
        };
        
        if (core.files.length > 0) {
            ui.setImportModal({ isOpen: true, pendingFiles: [newFile], tempInfo: null });
        } else {
            core.setFiles([newFile]);
            ui.setFilterStatuses(new Set()); // Clear filters
            ui.setFilterModels(new Set()); // Clear filters
            ui.addToast("Đã thêm nội dung", "success");
            onFilesAdded?.();
        }
    };

    // --- DOWNLOAD LOGIC ---
    const handleDownloadMerged = () => {
        ui.setActionProgress({ current: 0, total: 100, message: "Đang gộp và định dạng nội dung (Local AI)..." });
        setTimeout(() => {
            const content = createMergedFile(core.files, core.storyInfo.enableTitleFormatting !== false, core.storyInfo.enableAutoFormat !== false);
            if(!content) { ui.addToast("Chưa có nội dung", 'error'); ui.setActionProgress(null); return; }
            const fileName = generateExportFileName(core.storyInfo.title, core.storyInfo.author, '.txt');
            downloadTextFile(fileName, content);
            ui.addToast("Đã tải xuống file Gộp (Đã lọc rác & định dạng)", 'success');
            ui.setActionProgress(null);
        }, 100);
    };

    const handleDownloadRaw = async (splitCount: number = 1) => {
        if (core.files.length === 0) { ui.addToast("Không có file nào", 'error'); return; }
        try {
            ui.setActionProgress({ current: 0, total: 100, message: "Đang chuẩn bị ZIP Raw (Auto Clean)..." });
            const fileName = generateExportFileName(core.storyInfo.title, core.storyInfo.author, '_Raw.zip');
            await downloadRawAsZip(core.files, fileName, splitCount, (percent, msg) => { ui.setActionProgress({ current: percent, total: 100, message: msg }); }, core.storyInfo.enableTitleFormatting !== false, core.storyInfo.enableAutoFormat !== false);
            ui.addToast("Đã tải xuống file ZIP raw (Đã lọc rác)", 'success');
        } catch (e: any) { ui.addToast(`Lỗi tạo ZIP: ${e.message}`, 'error'); } finally { ui.setActionProgress(null); }
    };

    const handleDownloadTranslatedZip = async () => {
        if (core.files.length === 0) { ui.addToast("Không có file nào", 'error'); return; }
        try {
            ui.setActionProgress({ current: 0, total: 100, message: "Đang chuẩn bị ZIP Dịch (Auto Clean)..." });
            const fileName = generateExportFileName(core.storyInfo.title, core.storyInfo.author, '_Dich.zip');
            await downloadTranslatedAsZip(core.files, fileName, (percent, msg) => { ui.setActionProgress({ current: percent, total: 100, message: msg }); }, core.storyInfo.enableTitleFormatting !== false, core.storyInfo.enableAutoFormat !== false);
            ui.addToast("Đã tải xuống file ZIP các chương dịch (Đã lọc rác & định dạng)", 'success');
        } catch (e: any) { ui.addToast(`Lỗi: ${e.message}`, 'error'); } finally { ui.setActionProgress(null); }
    };

    const performEpubGeneration = async (updatedInfo: StoryInfo, updatedCover: File | null) => {
        ui.setShowEpubModal(false);
        const readyFiles = core.stateRef.current.files.filter((f: FileItem) => !!f.translatedContent);
        if (readyFiles.length === 0) return;
        ui.setActionProgress({ current: 0, total: 100, message: "Đang tạo Ebook chuẩn (Batch Processing)..." });
        try {
            core.setStoryInfo(updatedInfo);
            if (updatedCover !== core.coverImage) core.setCoverImage(updatedCover);
            const blob = await generateEpub(
                readyFiles, updatedInfo, updatedCover, updatedInfo.summary || "", 
                (percent) => ui.setActionProgress({ current: percent, total: 100, message: `Đang đóng gói EPUB ${percent}%` })
            );
            const fileName = generateExportFileName(updatedInfo.title, updatedInfo.author, '.epub');
            downloadEpubFile(fileName, blob);
            ui.addToast("Đã xuất bản EPUB thành công!", "success");
        } catch (e: any) { ui.addToast(`Lỗi tạo EPUB: ${e.message}`, "error"); } finally { ui.setActionProgress(null); }
    };

    const handleExportDocx = async () => {
        const readyFiles = core.files.filter(f => !!f.translatedContent);
        if (readyFiles.length === 0) {
            ui.addToast("Không có chương nào đã dịch để xuất DOCX", "warning");
            return;
        }
        ui.setActionProgress({ current: 0, total: 100, message: "Đang tạo file DOCX..." });
        try {
            const fileName = generateExportFileName(core.storyInfo.title, core.storyInfo.author, '.docx');
            await downloadDocxFile(fileName, readyFiles, core.storyInfo, (percent) => {
                ui.setActionProgress({ current: percent, total: 100, message: `Đang tạo DOCX ${percent}%` });
            });
            ui.addToast("Đã xuất bản DOCX thành công!", "success");
        } catch (e: any) {
            ui.addToast(`Lỗi tạo DOCX: ${e.message}`, "error");
        } finally {
            ui.setActionProgress(null);
        }
    };

    const handleScanJunk = () => {
        if (ui.filterStatuses.has('selected') && ui.selectedFiles.size > 0) {
            ui.setSelectedFiles(new Set());
            ui.setFilterStatuses(new Set());
            ui.addToast("Đã hủy chế độ xem rác. Trở về danh sách đầy đủ.", 'info');
            return;
        }
        const junkIds = new Set<string>();
        core.files.forEach((f: FileItem) => { if (detectJunkChapter(f.name, f.content)) junkIds.add(f.id); });
        if (junkIds.size > 0) {
            ui.setSelectedFiles(junkIds);
            ui.setFilterStatuses(new Set(['selected']));
            ui.setCurrentPage(1);
            ui.addToast(`Đã tìm thấy ${junkIds.size} chương rác. (Nhấn lại nút này để bỏ chọn)`, 'warning');
        } else {
            ui.addToast("Không tìm thấy chương rác nào rõ ràng.", 'success');
        }
    };

    const handleRemoveImageTags = (scope: 'all' | 'selected') => {
        const targetIds = scope === 'selected' ? ui.selectedFiles : new Set(core.files.map((f: FileItem) => f.id));
        if (targetIds.size === 0) {
            ui.addToast("Vui lòng chọn file để xóa thẻ ảnh.", "warning");
            return;
        }

        let tagsRemoved = 0;
        let filesModified = 0;

        const updatedFiles = core.files.map((f: FileItem) => {
            if (!targetIds.has(f.id) || !f.translatedContent) return f;

            const originalContent = f.translatedContent;
            // Match [IMG src="..."] tags, with optional spaces
            let newContent = f.translatedContent.replace(/\[IMG\s+src="[^"]+"\]/gi, () => {
                tagsRemoved++;
                return '';
            });
            
            // Clean up multiple empty lines that might be left behind
            newContent = newContent.replace(/\n{3,}/g, '\n\n').trim();

            if (newContent !== originalContent) {
                filesModified++;
                return { ...f, translatedContent: newContent };
            }
            return f;
        });

        if (filesModified > 0) {
            core.setFiles(updatedFiles);
            ui.addToast(`Đã xóa ${tagsRemoved} thẻ ảnh trong ${filesModified} chương.`, "success");
        } else {
            ui.addToast("Không tìm thấy thẻ ảnh nào để xóa.", "info");
        }
    };

    const handleRemoveDuplicates = (scope: 'all' | 'selected') => {
        const targetIds = scope === 'selected' ? ui.selectedFiles : new Set(core.files.map((f: FileItem) => f.id));
        if (targetIds.size === 0) {
            ui.addToast("Vui lòng chọn file để xử lý trùng lặp.", "warning");
            return;
        }

        let internalDupsFixed = 0;
        let duplicateFilesRemoved = 0;
        
        const seenContent = new Set<string>();
        const filesToKeep: FileItem[] = [];

        core.files.forEach((file: FileItem) => {
            let content = file.content;
            let isInternalDup = false;

            if (targetIds.has(file.id)) {
                // 1. Check internal duplication (content repeated twice)
                const trimmed = content.trim();
                const halfLen = Math.floor(trimmed.length / 2);
                
                if (halfLen > 50) {
                    // Try exact half first
                    const exactHalf1 = trimmed.substring(0, halfLen).trim();
                    const exactHalf2 = trimmed.substring(trimmed.length - halfLen).trim();
                    
                    if (exactHalf1 === exactHalf2) {
                        content = exactHalf1;
                        isInternalDup = true;
                        internalDupsFixed++;
                    } else {
                        // Try fuzzy half (sometimes there are extra spaces or newlines in the middle)
                        const prefix = trimmed.substring(0, 100);
                        if (prefix.length === 100) {
                            const secondIndex = trimmed.indexOf(prefix, 100);
                            if (secondIndex > 0 && secondIndex > trimmed.length * 0.4 && secondIndex < trimmed.length * 0.6) {
                                const part1 = trimmed.substring(0, secondIndex).trim();
                                const part2 = trimmed.substring(secondIndex).trim();
                                if (Math.abs(part1.length - part2.length) < 100 && part1.substring(0, 200) === part2.substring(0, 200) && part1.substring(part1.length - 100) === part2.substring(part2.length - 100)) {
                                    content = part1;
                                    isInternalDup = true;
                                    internalDupsFixed++;
                                }
                            }
                        }
                    }
                }
            }

            // 2. Check file-level duplication
            // Generate robust signature: skip first line (often title), remove whitespace
            const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
            const contentWithoutTitle = lines.length > 1 ? lines.slice(1).join('') : lines.join('');
            const normalizedContent = contentWithoutTitle.replace(/\s+/g, '');
            
            // Use first 200 and last 100 chars as signature to avoid minor differences at the end
            const signature = normalizedContent.length > 300 
                ? `${normalizedContent.substring(0, 200)}_${normalizedContent.substring(normalizedContent.length - 100)}`
                : normalizedContent;

            if (seenContent.has(signature)) {
                if (targetIds.has(file.id)) {
                    duplicateFilesRemoved++;
                    // Skip adding to filesToKeep
                } else {
                    // Not targeted for removal, keep it but it's already in seenContent
                    filesToKeep.push(file);
                }
            } else {
                seenContent.add(signature);
                if (isInternalDup) {
                    filesToKeep.push({
                        ...file,
                        content: content,
                        originalCharCount: content.length,
                        remainingRawCharCount: content.length,
                        status: FileStatus.IDLE,
                        translatedContent: undefined,
                        errorMessage: undefined
                    });
                } else {
                    filesToKeep.push(file);
                }
            }
        });

        if (internalDupsFixed > 0 || duplicateFilesRemoved > 0) {
            core.setFiles(filesToKeep);
            ui.addToast(`Đã xử lý: Xóa ${duplicateFilesRemoved} file trùng, Sửa ${internalDupsFixed} file bị lặp nội dung.`, 'success');
            if (scope === 'selected') {
                ui.setSelectedFiles(new Set());
            }
        } else {
            ui.addToast(`Không phát hiện nội dung trùng lặp nào.`, 'info');
        }
    };

    const handleBackup = async () => {
        let coverBase64 = null;
        if (core.coverImage) {
            try { coverBase64 = await fileToBase64(core.coverImage); } catch(e) { console.warn("Lỗi mã hóa ảnh bìa:", e); }
        }
        
        const backupFiles = core.stateRef.current.files.map(f => {
            const copy = { ...f };
            if (copy.images) {
                delete copy.images;
            }
            return copy;
        });

        const dataToSave = { ...core.stateRef.current, files: backupFiles, coverImageBase64: coverBase64, lastSaved: new Date().toISOString(), batchLimits: core.batchLimits, ratioLimits: core.ratioLimits };
        const safeData = { ...dataToSave };
        delete safeData.coverImage;
        downloadJsonFile(`Backup_${core.storyInfo.title || 'Data'}_${new Date().toISOString().split('T')[0]}.json`, safeData);
        ui.addToast("Đã xuất file Backup (.json) kèm Ảnh bìa", "success");
    };

    const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>): Promise<boolean> => {
        const file = e.target.files?.[0];
        if (!file) return false;
        try {
            const text = await readFileAsText(file);
            const data = JSON.parse(text);
            if (data.files && Array.isArray(data.files)) {
                // Clear storage first to prevent quota or corruption issues when overwriting
                try {
                    await clearDatabase();
                } catch (clearErr) {
                    console.warn("Could not clear storage before restore, proceeding anyway...", clearErr);
                }
                
                core.setFiles(data.files);
                if (data.storyInfo) core.setStoryInfo({ ...core.storyInfo, ...data.storyInfo });
                if (data.creativeState) core.setCreativeState(data.creativeState);
                if (data.sinoVietnameseState) core.setSinoVietnameseState(data.sinoVietnameseState);
                if (data.fixErrorState) core.setFixErrorState(data.fixErrorState);
                if (data.promptTemplate) core.setPromptTemplate(data.promptTemplate);
                if (data.additionalDictionary) core.setAdditionalDictionary(data.additionalDictionary);
                
                // Restore Limits with Forced Updates
                if (data.batchLimits) {
                    const bl = { ...data.batchLimits };
                    if (bl.latin) {
                        if (bl.latin.v31 === undefined) bl.latin.v31 = 15;
                        if (bl.latin.v35 === undefined) bl.latin.v35 = 10;
                    }
                    if (bl.complex) {
                        if (bl.complex.v31 === undefined) bl.complex.v31 = 15;
                        if (bl.complex.v35 === undefined) bl.complex.v35 = 10;
                    }
                    
                    core.setBatchLimits(bl);
                }
                if (data.ratioLimits) {
                    const rl = { ...data.ratioLimits };
                    // Force update VN min ratio if it's the old default (0.3) or missing
                    if (rl.vn) {
                        if (rl.vn.min === 0.3 || rl.vn.min === undefined) rl.vn.min = 0.6;
                    }
                    core.setRatioLimits(rl);
                }

                if (data.enabledModels) {
                    // Filter valid models and explicitly ensure 3.1 flash lite is enabled
                    const validModels = data.enabledModels.filter((id: string) => core.modelConfigs?.some((m: any) => m.id === id));
                    if (!validModels.includes('gemini-3.1-flash-lite')) {
                        validModels.push('gemini-3.1-flash-lite');
                    }
                    if (!validModels.includes('gemini-3.5-flash')) {
                        validModels.push('gemini-3.5-flash');
                    }
                    core.setEnabledModels(validModels);
                } else {
                    // If no enabledModels in backup, enable all by default
                    if (core.modelConfigs) {
                        core.setEnabledModels(core.modelConfigs.map((m: any) => m.id));
                    }
                }

                if (data.coverImageBase64) {
                    try { core.setCoverImage(base64ToFile(data.coverImageBase64, "restored_cover.png")); } catch { /* ignore */ }
                }
                ui.setActiveTab('workspace'); // Select 'Biên tập' tab
                ui.setCurrentPage(1); // Show page 1
                ui.setFilterStatuses(new Set()); // Clear filters
                ui.setFilterModels(new Set()); // Clear filters
                
                // Force an immediate save to IndexedDB to prevent silent failures, overriding stale checks
                const saveSuccess = await core.saveSession(true, true);
                
                if (saveSuccess) {
                    ui.addToast("Khôi phục dữ liệu thành công!", "success");
                } else {
                    ui.addToast("Khôi phục thành công trên giao diện, nhưng lỗi khi lưu vào bộ nhớ. Vui lòng Reset Data App và thử lại.", "error");
                }
                
                e.target.value = '';
                return saveSuccess;
            } else { 
                ui.addToast("File Backup không hợp lệ", "error"); 
                e.target.value = '';
                return false;
            }
        } catch (err: any) { 
            ui.addToast(`Lỗi khôi phục: ${err.message}`, "error"); 
            e.target.value = '';
            return false;
        }
    };

    return {
        processFiles,
        handleSplitConfirm,
        handleImportAppend,
        handleImportOverwrite,
        handleZipKeepSeparate,
        handleZipMergeAndSplit,
        handlePasteConfirm,
        handleDownloadMerged,
        handleExportDocx,
        handleDownloadRaw,
        handleDownloadTranslatedZip,
        performEpubGeneration,
        handleScanJunk,
        handleRemoveDuplicates,
        handleRemoveImageTags,
        handleAutoSplitChapters,
        handleBackup,
        handleRestore
    };
};
