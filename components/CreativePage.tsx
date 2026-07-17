import React, { useState, useRef, useEffect } from 'react';
import { Upload, Play, RefreshCw, Download, BookOpen, Sparkles, Plus, Edit3, FolderInput } from 'lucide-react';
import { getAiClient, smartExecution } from '../services/api/gemini';
import { CreativeState, CreativeChapter, FileItem, FileStatus } from '../types';
import JSZip from 'jszip';
import { parseEpub } from '../utils/fileHelpers';

interface CreativePageProps {
    addToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
    state: CreativeState;
    setState: React.Dispatch<React.SetStateAction<CreativeState>>;
    setStoryInfoSafe?: (info: any) => void;
    storyInfo?: any;
    files?: any[];
    setFilesSafe?: (action: React.SetStateAction<any[]>) => void;
    setCoverImage?: (file: File | null) => void;
    onShowComicToNovel?: () => void;
    setStartTime?: (v: number | null) => void;
    setEndTime?: (v: number | null) => void;
    addLog?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CreativePage: React.FC<CreativePageProps> = ({ addToast, state, setState, setStoryInfoSafe, storyInfo, files, setFilesSafe, setCoverImage, onShowComicToNovel, setStartTime, setEndTime, addLog }) => {
    const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
    const [editContent, setEditContent] = useState('');
    const [isStopping, setIsStopping] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const chaptersEndRef = useRef<HTMLDivElement>(null);
    const stopRequestedRef = useRef(false);

    // Auto scroll to bottom when new chapters are added
    useEffect(() => {
        if (state?.chapters?.length > 0) {
            chaptersEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [state?.chapters]);

    if (!state) return null;

    const handleEpubUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            addToast('Đang phân tích EPUB...', 'info');
            const parsed = await parseEpub(file);
            
            // 1. Sync files to workspace
            if (setFilesSafe && parsed.files.length > 0) {
                const mappedFiles = parsed.files.map(f => ({
                    ...f,
                    translatedContent: f.content,
                    status: 'completed' as any
                }));
                setFilesSafe(mappedFiles);
                addToast(`Đã đồng bộ ${mappedFiles.length} chương vào Không gian làm việc.`, 'success');
            }

            // 2. Sync story info
            if (setStoryInfoSafe && storyInfo) {
                setStoryInfoSafe({
                    ...storyInfo,
                    title: parsed.info.title || storyInfo.title,
                    author: parsed.info.author || storyInfo.author
                });
            }

            // 3. Sync cover image
            if (setCoverImage && parsed.coverBlob) {
                const ext = parsed.coverBlob.type.split('/')[1] || 'jpg';
                const coverFile = new File([parsed.coverBlob], `cover.${ext}`, { type: parsed.coverBlob.type });
                setCoverImage(coverFile);
            }

            const textContent = parsed.files.map(f => f.content).join('\n\n');
            
            // Limit text content to avoid token overflow
            const truncatedText = textContent.substring(0, 150000); // roughly 50k words
            
            setStartTime?.(Date.now());
            setEndTime?.(null);
            setState(prev => ({ ...prev, isSummarizing: true }));
            
            const ai = getAiClient();
            const response = await smartExecution(
                ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'],
                async (modelId) => {
                    return await ai.models.generateContent({
                        model: modelId,
                        contents: `Bạn là một biên tập viên văn học. Hãy đọc phần nội dung truyện sau đây và tóm tắt lại cốt truyện, các nhân vật chính, bối cảnh, và văn phong. Sau đó, đề xuất 3 hướng phát triển tiếp theo cho bộ truyện này.\n\nNội dung:\n${truncatedText}`,
                        config: {
                            temperature: 0.7,
                            maxOutputTokens: 65536
                        }
                    });
                },
                "Phân tích EPUB Truyện",
                addLog
            );
            
            const result = response.text || '';
            
            // Parse suggestions (assuming AI returns them as bullet points or numbered lists at the end)
            const summaryPart = result.split(/Đề xuất|Hướng phát triển/i)[0] || result;
            const suggestionsPart = result.replace(summaryPart, '');
            
            const suggestions = suggestionsPart
                .split(/\n/)
                .filter(line => line.match(/^[-*1-9]/))
                .map(line => line.replace(/^[-*1-9.]\s*/, '').trim())
                .filter(line => line.length > 10)
                .slice(0, 3);
                
            setState(prev => {
                const existingPrompt = prev.customNextPrompt?.trim() || prev.prompt?.trim();
                const newPromptText = existingPrompt 
                    ? `${existingPrompt}\n\n[Tham khảo Nội dung]\n${summaryPart.trim()}`
                    : `Tiếp tục viết bộ truyện dựa trên tóm tắt sau:\n${summaryPart.trim()}`;
                
                return {
                    ...prev,
                    chapters: [], // Clear previous generated chapters
                    summary: summaryPart.trim(),
                    suggestions: suggestions.length > 0 ? suggestions : ['Tiếp tục mạch truyện hiện tại', 'Phát triển tuyến nhân vật phụ', 'Tạo ra một biến cố lớn'],
                    isSummarizing: false,
                    customNextPrompt: newPromptText
                };
            });
            
            addToast('Đã phân tích xong EPUB!', 'success');
        } catch (error: any) {
            addToast(`Lỗi đọc EPUB: ${error.message}`, 'error');
            setState(prev => ({ ...prev, isSummarizing: false }));
        }
        
        if (fileInputRef.current) fileInputRef.current.value = '';
        setEndTime?.(Date.now());
    };

    const generateStory = async (promptToUse: string, isContinuation: boolean = false) => {
        if (!promptToUse.trim()) {
            addToast('Vui lòng nhập ý tưởng sáng tác!', 'warning');
            return;
        }

        stopRequestedRef.current = false;
        setIsStopping(false);
        const now = new Date().getTime();
        setStartTime?.(now);
        setEndTime?.(null);
        setState(prev => ({ ...prev, isGenerating: true, autoGenerateTarget: prev.targetChapters }));
        
        let localChapters = [...state.chapters];
        let localSummary = state.summary;
        let isFirstIteration = !isContinuation;
        let sessionGeneratedCount = 0;
        
        if (!isContinuation && setFilesSafe && isFirstIteration) {
            setFilesSafe([]);
        }
        
        try {
            const ai = getAiClient();
            const totalTarget = state.totalTargetChapters || 200;
            
            while (sessionGeneratedCount < state.targetChapters && localChapters.length < totalTarget) {
                if (stopRequestedRef.current) {
                    addToast('Đã dừng sáng tác theo yêu cầu.', 'info');
                    break;
                }

                let fullPrompt = '';
                const baseChapterCount = isContinuation ? (files ? files.length : 0) : 0;
                const nextChapterNumber = baseChapterCount + sessionGeneratedCount + 1;
                
                let endingRule = '';
                if (localChapters.length + 15 >= totalTarget) {
                    endingRule = `\n6. CHÚ Ý QUAN TRỌNG: Bộ truyện sẽ kết thúc ở chương ${totalTarget}. Hãy bắt đầu giải quyết các nút thắt, trả lời các câu hỏi còn bỏ ngỏ và hướng tới một kết thúc có hậu (Happy Ending) trọn vẹn, thỏa mãn người đọc.`;
                }

                let targetLengthInstruction = '';
                if (files && files.length > 0) {
                    const totalChars = files.reduce((sum, f) => sum + (f.content ? f.content.length : 0), 0);
                    const avgChars = Math.round(totalChars / files.length);
                    if (avgChars > 1000) {
                        targetLengthInstruction = `\n7. ĐỘ DÀI CHƯƠNG: Mỗi chương phải dài khoảng ${avgChars} ký tự (tương đương với độ dài các chương tham khảo).`;
                    }
                }

                const baseRules = `QUY TẮC BẮT BUỘC:
1. KHÔNG viết lời chào hỏi, giới thiệu hay kết luận (ví dụ: KHÔNG viết "Chào bạn...", "Dưới đây là...", "Đây là chương mở đầu...").
2. KHÔNG sử dụng bất kỳ ký tự markdown nào như *, #, _, \` trong nội dung.
3. Tiêu đề chương phải là văn bản thuần túy, định dạng chính xác: "Chương [Số]: [Tên chương]". BẮT ĐẦU ĐÁNH SỐ TỪ CHƯƠNG ${nextChapterNumber}.
4. Sử dụng tên riêng nhân vật y như bản epub (nếu có) hoặc giữ nguyên tên gốc.
5. Chỉ trả về nội dung truyện và tiêu đề chương, tuyệt đối không có văn bản nào khác.${endingRule}${targetLengthInstruction}`;

                if (!isFirstIteration) {
                    const previousContext = localChapters.slice(-3).map(c => `--- ${c.title} ---\n${c.content}`).join('\n\n');
                    fullPrompt = `Bạn là một đại văn hào. Hãy viết tiếp bộ truyện dựa trên bối cảnh và các chương trước.\n\n${baseRules}\n\nTóm tắt truyện:\n${localSummary}\n\nCác chương gần đây:\n${previousContext}\n\nYêu cầu viết tiếp:\n${promptToUse}\n\nHãy viết một mạch nhiều chương nhất có thể (ví dụ 10-20 chương) trong một lần trả lời, chia thành các chương rõ ràng. Văn phong mượt mà, cuốn hút. Tận dụng tối đa số lượng token cho phép (64K tokens).`;
                } else {
                    fullPrompt = `Bạn là một đại văn hào. Hãy sáng tác một bộ truyện dựa trên ý tưởng sau:\n\n${baseRules}\n\nYêu cầu:\n${promptToUse}\n\nHãy viết một mạch nhiều chương nhất có thể (ví dụ 10-20 chương) trong một lần trả lời, chia thành các chương rõ ràng. Văn phong mượt mà, cuốn hút. Tận dụng tối đa số lượng token cho phép (64K tokens).`;
                }

                const response = await smartExecution(
                    ['gemini-3.1-pro-preview', 'gemini-3.5-flash'],
                    async (modelId) => {
                        return await ai.models.generateContent({
                            model: modelId,
                            contents: fullPrompt,
                            config: {
                                temperature: 0.8,
                                maxOutputTokens: 65536
                            }
                        });
                    },
                    "Sáng tác truyện",
                    (msg) => {
                        addToast(msg, 'info');
                        addLog?.(msg, 'info');
                    }
                );

                const resultText = response.text || '';
                
                // Parse chapters
                const chapterRegex = /(?:^|\n)(Chương\s+\d+[:\-\s].*?)(?=\nChương\s+\d+[:\-\s]|$)/gs;
                let match;
                const newChapters: CreativeChapter[] = [];
                
                while ((match = chapterRegex.exec(resultText)) !== null) {
                    const fullMatch = match[0];
                    const titleLine = fullMatch.split('\n').find(l => l.trim().startsWith('Chương')) || 'Chương Mới';
                    const content = fullMatch.replace(titleLine, '').trim();
                    
                    newChapters.push({
                        id: crypto.randomUUID(),
                        title: titleLine.trim(),
                        content: `${titleLine.trim()}\n\n${content}`
                    });
                }
                
                // If no chapters found, treat the whole text as one chapter
                if (newChapters.length === 0 && resultText.trim()) {
                    newChapters.push({
                        id: crypto.randomUUID(),
                        title: `Chương ${nextChapterNumber}`,
                        content: `Chương ${nextChapterNumber}\n\n${resultText.trim()}`
                    });
                }

                localChapters = [...localChapters, ...newChapters];
                sessionGeneratedCount += newChapters.length;
                
                setState(prev => ({ ...prev, chapters: localChapters }));
                addToast(`Đã viết xong ${newChapters.length} chương! (Tổng: ${localChapters.length}/${state.targetChapters})`, 'success');
                
                // Sync to Editor (Workspace)
                if (setFilesSafe) {
                    const newFileItems = newChapters.map(ch => ({
                        id: ch.id,
                        name: ch.title,
                        content: ch.content,
                        translatedContent: ch.content,
                        status: 'completed' as any,
                        charCount: ch.content.length,
                        remainingRawCharCount: 0
                    }));
                    setFilesSafe(prev => [...prev, ...newFileItems]);
                }

                // Generate Title if first iteration and title is empty
                if (isFirstIteration && setStoryInfoSafe && storyInfo && !storyInfo.title) {
                    try {
                        const titleResponse = await smartExecution(
                            ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'],
                            async (modelId) => {
                                return await ai.models.generateContent({
                                    model: modelId,
                                    contents: `Dựa vào nội dung sau, hãy đặt một tên truyện thật hay và ngắn gọn (dưới 10 chữ):\n\n${promptToUse}`,
                                    config: { temperature: 0.7, maxOutputTokens: 65536 }
                                });
                            },
                            "Đặt tên truyện ban đầu",
                            addLog
                        );
                        
                        const generatedTitle = (titleResponse.text || 'Truyện Mới').trim().replace(/["*]/g, '');
                        setStoryInfoSafe({
                            ...storyInfo,
                            title: generatedTitle,
                            author: 'AI'
                        });
                    } catch (e) {
                        console.error("Failed to generate title", e);
                    }
                }

                isFirstIteration = false;
                
                // Update summary for the next iteration if we haven't reached the target
                if (sessionGeneratedCount < state.targetChapters && localChapters.length < totalTarget) {
                    addToast('Đang tóm tắt batch vừa tạo để viết tiếp...', 'info');
                    const summaryContext = newChapters.map(c => `--- ${c.title} ---\n${c.content}`).join('\n\n');
                    const summaryResponse = await smartExecution(
                        ['gemini-3.1-pro-preview', 'gemini-3.5-flash'],
                        async (modelId) => {
                            return await ai.models.generateContent({
                                model: modelId,
                                contents: `Tóm tắt ngắn gọn cốt truyện và diễn biến chính của các chương sau để làm ngữ cảnh viết tiếp:\n\n${summaryContext}`,
                                config: { temperature: 0.7, maxOutputTokens: 65536 }
                            });
                        },
                        "Tóm tắt batch viết truyện",
                        addLog
                    );
                    localSummary = localSummary + '\n' + (summaryResponse.text || '');
                    setState(prev => ({ ...prev, summary: localSummary }));
                }
            }
            
            setState(prev => ({ ...prev, isGenerating: false, autoGenerateTarget: undefined }));
            setIsStopping(false);
            const now = new Date().getTime();
            setEndTime?.(now);
            
            if (localChapters.length >= totalTarget) {
                addToast('Đã hoàn thành toàn bộ mục tiêu của bộ truyện!', 'success');
            }
            
            // Trigger final suggestions
            generateSuggestions(localChapters);
            
        } catch (error: any) {
            addToast(`Lỗi sáng tác: ${error.message}`, 'error');
            setState(prev => ({ ...prev, isGenerating: false, autoGenerateTarget: undefined }));
            setIsStopping(false);
            const now = new Date().getTime();
            setEndTime?.(now);
        }
    };

    const generateSuggestions = async (currentChapters: CreativeChapter[]) => {
        if (currentChapters.length === 0) return;
        
        setState(prev => ({ ...prev, isSummarizing: true }));
        try {
            const ai = getAiClient();
            const recentContent = currentChapters.slice(-3).map(c => c.content).join('\n\n').substring(0, 30000);
            
            const response = await smartExecution(
                ['gemini-3.1-pro-preview', 'gemini-3.5-flash'],
                async (modelId) => {
                    return await ai.models.generateContent({
                        model: modelId,
                        contents: `Dựa vào nội dung các chương gần đây của bộ truyện, hãy tóm tắt ngắn gọn diễn biến hiện tại và đề xuất 3 hướng phát triển tiếp theo cho chương tới. Trình bày đề xuất dưới dạng danh sách gạch đầu dòng.\n\nNội dung:\n${recentContent}`,
                        config: { temperature: 0.7, maxOutputTokens: 65536 }
                    });
                },
                "Sáng tác gợi ý hướng phát triển",
                addLog
            );
            
            const result = response.text || '';
            const summaryPart = result.split(/Đề xuất|Hướng phát triển/i)[0] || '';
            const suggestionsPart = result.replace(summaryPart, '');
            
            const suggestions = suggestionsPart
                .split(/\n/)
                .filter(line => line.match(/^[-*1-9]/))
                .map(line => line.replace(/^[-*1-9.]\s*/, '').trim())
                .filter(line => line.length > 10)
                .slice(0, 3);
                
            setState(prev => ({
                ...prev,
                summary: prev.summary ? prev.summary + '\n' + summaryPart.trim() : summaryPart.trim(),
                suggestions: suggestions.length > 0 ? suggestions : ['Tiếp tục diễn biến hiện tại'],
                isSummarizing: false
            }));
        } catch (error) {
            console.error("Error generating suggestions:", error);
            setState(prev => ({ ...prev, isSummarizing: false }));
        }
    };

    const exportToEpub = async () => {
        if (state.chapters.length === 0) {
            addToast('Không có nội dung để xuất!', 'warning');
            return;
        }
        
        try {
            const zip = new JSZip();
            zip.file("mimetype", "application/epub+zip");
            
            const metaInf = zip.folder("META-INF");
            metaInf?.file("container.xml", `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);

            const oebps = zip.folder("OEBPS");
            
            let manifestItems = '';
            let spineItems = '';
            
            state.chapters.forEach((chapter, index) => {
                const htmlContent = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${chapter.title}</title></head>
<body>
  <h2>${chapter.title}</h2>
  ${chapter.content.split('\n').map(p => `<p>${p}</p>`).join('')}
</body>
</html>`;
                oebps?.file(`chapter${index}.html`, htmlContent);
                manifestItems += `<item id="chapter${index}" href="chapter${index}.html" media-type="application/xhtml+xml"/>\n`;
                spineItems += `<itemref idref="chapter${index}"/>\n`;
            });
            
            oebps?.file("content.opf", `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="uuid_id" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>Truyện Sáng Tác AI</dc:title>
    <dc:language>vi</dc:language>
  </metadata>
  <manifest>
    ${manifestItems}
  </manifest>
  <spine>
    ${spineItems}
  </spine>
</package>`);

            const content = await zip.generateAsync({ type: "blob" });
            const url = URL.createObjectURL(content);
            const a = document.createElement('a');
            a.href = url;
            a.download = "Truyen_Sang_Tac.epub";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            addToast('Đã xuất file EPUB thành công!', 'success');
        } catch (error: any) {
            addToast(`Lỗi xuất EPUB: ${error.message}`, 'error');
        }
    };

    const exportToWorkspace = () => {
        if (!setFilesSafe) return;
        const mappedFiles: FileItem[] = state.chapters.map((c, i) => ({
            id: crypto.randomUUID(),
            name: c.title,
            content: c.content,
            translatedContent: null,
            status: FileStatus.IDLE,
            retryCount: 0,
            originalCharCount: c.content.length,
            remainingRawCharCount: 0
        }));
        
        setFilesSafe(prev => [...(Array.isArray(prev) ? prev : []), ...mappedFiles]);
        addToast(`Đã chuyển ${mappedFiles.length} chương vào Workspace!`, 'success');
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                <div className="max-w-5xl mx-auto space-y-6">
                    
                    {/* Header & Initial Prompt */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                <Sparkles className="w-6 h-6 text-indigo-500" />
                                Sáng Tác Truyện AI
                            </h2>
                            <div className="flex gap-2">
                                <input 
                                    type="file" 
                                    accept=".epub" 
                                    className="hidden" 
                                    ref={fileInputRef}
                                    onChange={handleEpubUpload}
                                />
                                <button 
                                    onClick={() => fileInputRef.current?.click()}
                                    className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium transition-colors"
                                >
                                    <Upload className="w-4 h-4" />
                                    Tải EPUB (Viết tiếp)
                                </button>
                                {onShowComicToNovel && (
                                    <button 
                                        onClick={onShowComicToNovel}
                                        className="flex items-center gap-2 px-4 py-2 bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-800/50 text-purple-700 dark:text-purple-400 rounded-lg text-sm font-medium transition-colors"
                                    >
                                        <BookOpen className="w-4 h-4" />
                                        Comic to Novel
                                    </button>
                                )}
                                {state.chapters.length > 0 && (
                                    <>
                                        <button 
                                            onClick={exportToWorkspace}
                                            className="flex items-center gap-2 px-4 py-2 bg-indigo-100 dark:bg-indigo-900/30 hover:bg-indigo-200 dark:hover:bg-indigo-800/50 text-indigo-700 dark:text-indigo-400 rounded-lg text-sm font-medium transition-colors"
                                            title="Đưa các chương này vào Danh sách File (Workspace) để chạy Tự động hóa hoặc Lọc Hán Việt"
                                        >
                                            <FolderInput className="w-4 h-4" />
                                            Đưa vào Workspace
                                        </button>
                                        <button 
                                            onClick={exportToEpub}
                                            className="flex items-center gap-2 px-4 py-2 bg-emerald-100 dark:bg-emerald-900/30 hover:bg-emerald-200 dark:hover:bg-emerald-800/50 text-emerald-700 dark:text-emerald-400 rounded-lg text-sm font-medium transition-colors"
                                        >
                                            <Download className="w-4 h-4" />
                                            Xuất EPUB
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="space-y-4">
                            {state.chapters.length === 0 && !state.summary && !state.isSummarizing && (
                                <>
                                    <textarea
                                        value={state.prompt}
                                        onChange={e => setState(prev => ({ ...prev, prompt: e.target.value }))}
                                        placeholder="Nhập ý tưởng sáng tác (VD: Viết một bộ truyện kết hợp giữa Đấu La Đại Lục và Đấu Phá Thương Khung...)"
                                        className="w-full h-32 p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none text-slate-700 dark:text-slate-200"
                                        disabled={state.isGenerating}
                                    />
                                    <div className="flex flex-col gap-4">
                                        <div className="flex items-center gap-4 flex-wrap">
                                            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2">
                                                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Tổng số chương dự kiến:</span>
                                                <input 
                                                    type="number" 
                                                    min="1" 
                                                    max="10000"
                                                    value={state.totalTargetChapters || 200}
                                                    onChange={e => setState(prev => ({ ...prev, totalTargetChapters: Math.max(1, parseInt(e.target.value) || 200) }))}
                                                    className="w-24 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold text-indigo-600 dark:text-indigo-400 focus:ring-2 focus:ring-indigo-500 outline-none"
                                                    disabled={state.isGenerating}
                                                />
                                            </div>
                                            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2">
                                                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Số chương viết lần này:</span>
                                                <input 
                                                    type="number" 
                                                    min="1" 
                                                    max="100"
                                                    value={state.targetChapters}
                                                    onChange={e => setState(prev => ({ ...prev, targetChapters: Math.max(1, parseInt(e.target.value) || 1) }))}
                                                    className="w-20 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold text-indigo-600 dark:text-indigo-400 focus:ring-2 focus:ring-indigo-500 outline-none"
                                                    disabled={state.isGenerating}
                                                />
                                            </div>
                                        </div>
                                        
                                        <div className="flex items-center justify-between">
                                            <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
                                                Tiến độ: <span className="text-indigo-600 dark:text-indigo-400 font-bold">{state.chapters.length}</span> / {state.totalTargetChapters || 200} chương đã sáng tác
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {state.isGenerating && (
                                                    <button
                                                        onClick={() => { 
                                                            stopRequestedRef.current = true; 
                                                            setIsStopping(true);
                                                        }}
                                                        disabled={isStopping}
                                                        className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 disabled:bg-red-400 text-white rounded-xl font-medium transition-colors shadow-sm"
                                                    >
                                                        {isStopping ? 'Đang dừng...' : 'Dừng'}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => generateStory(state.prompt, false)}
                                                    disabled={state.isGenerating || !state.prompt.trim()}
                                                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-xl font-medium transition-colors shadow-sm"
                                                >
                                                    {state.isGenerating ? (
                                                        <><RefreshCw className="w-5 h-5 animate-spin" /> Đang sáng tác...</>
                                                    ) : (
                                                        <><Play className="w-5 h-5" /> Bắt Đầu Sáng Tác</>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Generated Chapters */}
                    {state.chapters.length > 0 && (
                        <div className="space-y-6">
                            {state.chapters.map((chapter) => (
                                <div key={chapter.id} className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                                    <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
                                        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{chapter.title}</h3>
                                        <button 
                                            onClick={() => {
                                                setEditingChapterId(chapter.id);
                                                setEditContent(chapter.content);
                                            }}
                                            className="p-2 text-slate-400 hover:text-indigo-500 transition-colors"
                                        >
                                            <Edit3 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="p-6 prose dark:prose-invert max-w-none font-serif text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                                        {editingChapterId === chapter.id ? (
                                            <div className="space-y-4">
                                                <textarea
                                                    value={editContent}
                                                    onChange={e => setEditContent(e.target.value)}
                                                    className="w-full h-96 p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500"
                                                />
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => setEditingChapterId(null)} className="px-4 py-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">Hủy</button>
                                                    <button 
                                                        onClick={() => {
                                                            setState(prev => ({
                                                                ...prev,
                                                                chapters: prev.chapters.map(c => c.id === chapter.id ? { ...c, content: editContent } : c)
                                                            }));
                                                            setEditingChapterId(null);
                                                        }}
                                                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                                                    >
                                                        Lưu
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            chapter.content
                                        )}
                                    </div>
                                </div>
                            ))}
                            <div ref={chaptersEndRef} />
                        </div>
                    )}

                    {/* Suggestions & Next Steps */}
                    {(state.chapters.length > 0 || state.summary || state.isSummarizing) && (
                        <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800/50 p-6">
                            <h3 className="text-lg font-bold text-indigo-900 dark:text-indigo-300 mb-4 flex items-center gap-2">
                                <BookOpen className="w-5 h-5" />
                                Hướng Phát Triển Tiếp Theo
                            </h3>
                            
                            {state.isSummarizing ? (
                                <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400">
                                    <RefreshCw className="w-5 h-5 animate-spin" />
                                    <span>Đang phân tích và đưa ra đề xuất...</span>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="grid gap-3">
                                        {state.suggestions.map((suggestion, idx) => (
                                            <button
                                                key={idx}
                                                onClick={() => setState(prev => ({ ...prev, customNextPrompt: suggestion }))}
                                                className="text-left px-4 py-3 bg-white dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-800/50 border border-indigo-100 dark:border-indigo-700/50 rounded-xl text-slate-700 dark:text-slate-200 transition-colors"
                                            >
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                    
                                    <div className="pt-4 border-t border-indigo-200 dark:border-indigo-800/50">
                                        <textarea
                                            value={state.customNextPrompt || ''}
                                            onChange={e => setState(prev => ({ ...prev, customNextPrompt: e.target.value }))}
                                            placeholder="Hoặc nhập ý tưởng riêng của bạn cho chương tiếp theo..."
                                            className="w-full h-24 p-4 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700/50 rounded-xl focus:ring-2 focus:ring-indigo-500 resize-none mb-4 text-slate-700 dark:text-slate-200"
                                        />
                                        <div className="flex flex-col gap-4">
                                            <div className="flex items-center gap-4 flex-wrap">
                                                <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700/50 rounded-xl px-4 py-2">
                                                    <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Tổng số chương dự kiến:</span>
                                                    <input 
                                                        type="number" 
                                                        min={state.chapters.length} 
                                                        max="10000"
                                                        value={state.totalTargetChapters || 200}
                                                        onChange={e => setState(prev => ({ ...prev, totalTargetChapters: Math.max(prev.chapters.length, parseInt(e.target.value) || 200) }))}
                                                        className="w-24 bg-slate-50 dark:bg-slate-800 border border-indigo-100 dark:border-indigo-700/50 rounded-lg px-3 py-1.5 text-sm font-bold text-indigo-600 dark:text-indigo-400 focus:ring-2 focus:ring-indigo-500 outline-none"
                                                        disabled={state.isGenerating}
                                                    />
                                                </div>
                                                <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700/50 rounded-xl px-4 py-2">
                                                    <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Số chương viết lần này:</span>
                                                    <input 
                                                        type="number" 
                                                        min="1" 
                                                        max="100"
                                                        value={state.targetChapters}
                                                        onChange={e => setState(prev => ({ ...prev, targetChapters: Math.max(1, parseInt(e.target.value) || 1) }))}
                                                        className="w-20 bg-slate-50 dark:bg-slate-800 border border-indigo-100 dark:border-indigo-700/50 rounded-lg px-3 py-1.5 text-sm font-bold text-indigo-600 dark:text-indigo-400 focus:ring-2 focus:ring-indigo-500 outline-none"
                                                        disabled={state.isGenerating}
                                                    />
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center justify-between">
                                                <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
                                                    Tiến độ: <span className="text-indigo-600 dark:text-indigo-400 font-bold">{state.chapters.length}</span> / {state.totalTargetChapters || 200} chương đã sáng tác
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {state.isGenerating && (
                                                        <button
                                                            onClick={() => { stopRequestedRef.current = true; }}
                                                            className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium transition-colors shadow-sm"
                                                        >
                                                            Dừng
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => generateStory(state.customNextPrompt || 'Tiếp tục mạch truyện hiện tại', true)}
                                                        disabled={state.isGenerating || state.chapters.length >= (state.totalTargetChapters || 200)}
                                                        className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-xl font-medium transition-colors shadow-sm"
                                                    >
                                                        {state.isGenerating ? (
                                                            <><RefreshCw className="w-5 h-5 animate-spin" /> Đang viết...</>
                                                        ) : state.chapters.length >= (state.totalTargetChapters || 200) ? (
                                                            <><BookOpen className="w-5 h-5" /> Đã Hoàn Thành</>
                                                        ) : (
                                                            <><Plus className="w-5 h-5" /> Viết Tiếp</>
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
