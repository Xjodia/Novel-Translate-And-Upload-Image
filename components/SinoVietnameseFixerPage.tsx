import React, { useState } from 'react';
import { FileItem } from '../types';
import { getAiClient, SAFETY_SETTINGS, smartExecution } from '../services/api/gemini';
import { Search, Loader2, FileText, FileDown, CheckCircle, PenTool, Upload, RefreshCw, Copy, Download } from 'lucide-react';
import { downloadTextFile } from '../utils/fileHelpers';

interface SinoVietnameseFixerPageProps {
    files: FileItem[];
    setFilesSafe: (files: FileItem[] | ((prev: FileItem[]) => FileItem[])) => void;
    handleTranslatedFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    addToast: (msg: string, type: 'success' | 'error' | 'info') => void;
    state: any;
    setState: any;
    storyInfo?: any;
    promptTemplate?: string;
    dictionary?: string;
    setAdditionalDictionary?: (v: string) => void;
    setStartTime?: (v: number | null) => void;
    setEndTime?: (v: number | null) => void;
    addLog?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const SinoVietnameseFixerPage: React.FC<SinoVietnameseFixerPageProps> = ({ files, setFilesSafe, handleTranslatedFileUpload, addToast, state, setState, storyInfo, promptTemplate, dictionary, setAdditionalDictionary, setStartTime, setEndTime, addLog }) => {
    const [isScanning, setIsScanning] = useState(false);
    const [isFixing, setIsFixing] = useState(false);
    const [scanProgress, setScanProgress] = useState({ current: 0, total: 0 });

    const setUnfixedList = (val: string) => setState((prev: any) => ({ ...(prev || {}), unfixedList: val }));
    const setFixedList = (val: string) => setState((prev: any) => ({ ...(prev || {}), fixedList: val }));
    const setCustomRules = (val: string) => setState((prev: any) => ({ ...(prev || {}), customRules: val }));
    
    const unfixedList = state?.unfixedList || '';
    const fixedList = state?.fixedList || '';
    const customRules = state?.customRules || '';

    const CHUNK_SIZE = 800000;

    const handleScan = async () => {
        setIsScanning(true);
        setFixedList('');// Only clear the fixed list
        setStartTime?.(Date.now());
        setEndTime?.(null);
        addLog?.("Bắt đầu thực hiện quét Hán Việt... Đang thu thập nội dung bản dịch.", "info");

        try {
            const allText = files
                .filter(f => f.translatedContent)
                .map(f => f.translatedContent)
                .join('\n\n');

            if (!allText.trim()) {
                addToast("Không có nội dung bản dịch nào để quét. Vui lòng tải lên file EPUB đã dịch.", "error");
                addLog?.("❌ Không có nội dung bản dịch nào để quét.", "error");
                setIsScanning(false);
                return;
            }

            // Chunk text
            const chunks: string[] = [];
            let i = 0;
            while (i < allText.length) {
                let end = i + CHUNK_SIZE;
                if (end < allText.length) {
                    let safeEnd = allText.lastIndexOf('\n', end);
                    if (safeEnd <= i) safeEnd = allText.lastIndexOf(' ', end);
                    if (safeEnd > i) end = safeEnd;
                }
                chunks.push(allText.slice(i, end));
                i = end;
            }

            // Group into batches of 2 chunks
            const batches: string[][] = [];
            for (let j = 0; j < chunks.length; j += 2) {
                batches.push(chunks.slice(j, j + 2));
            }

            setScanProgress({ current: 0, total: batches.length });
            let combinedList = '';
            addLog?.(`Đã chia bản dịch thành ${chunks.length} phần (${batches.length} batch, mỗi batch xử lý song song 2 phần).`, "info");

            for (let b = 0; b < batches.length; b++) {
                addLog?.(`Đang quét Batch ${b + 1}/${batches.length} (phần ${b * 2 + 1} đến ${Math.min((b + 1) * 2, chunks.length)})...`, "info");
                
                const customRulesPrompt = customRules ? `\nYêu cầu bổ sung của người dùng:\n${customRules}\n` : '';
                
                const batchPromises = batches[b].map(async (chunk, idx) => {
                    const prompt = `Tìm và liệt kê các lỗi Hán Việt, cụm Hán Việt khó hiểu, lỗi đảo ngược từ (vd: trung niên nam tử, tử đệ chân truyền), từ ngữ Hán Việt bị sai ngữ cảnh, danh xưng/xưng hô không phù hợp, và các lỗi chèn ngoại ngữ trong đoạn văn bản.
LƯU Ý QUAN TRỌNG: KHÔNG bắt lỗi các thuật ngữ/cảnh giới/tên pháp bảo Tiên Hiệp siêu phàm (ví dụ: Thuấn di, Oanh sát, Độn tẩu, Thần đằng, Vũ phiến). Giữ nguyên tính chất oai phong. Bỏ qua các địa danh 4 chữ (VD: Bạo Loạn Thương Hải) và xưng hô kiểu cũ (Ẩn Nhi tỷ tỷ, ca ca).
${customRulesPrompt}
Đưa ra kết quả dưới dạng danh sách gạch đầu dòng ngắn gọn. KHÔNG GIẢI THÍCH ở bước này.
Kết quả CHỈ dưới dạng: "- [từ_lỗi] → [gợi_ý_sửa]" hoặc "- [từ_lỗi]" nếu chưa có gợi ý. KHÔNG thêm tiêu đề hay lời giải thích.

Văn bản:
${chunk}`;
                    try {
                        const models = ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite'];
                        const out = await smartExecution(
                            models,
                            async (modelId) => {
                                const ai = getAiClient();
                                const response = await ai.models.generateContent({
                                    model: modelId,
                                    contents: prompt,
                                    config: { safetySettings: SAFETY_SETTINGS }
                                });
                                return response.text || '';
                            },
                            `Quét lỗi Hán Việt Batch ${b + 1} - Phần ${idx + 1}`,
                            addLog
                        );
                        return out || '';
                    } catch (e: any) {
                        addLog?.(`❌ Lỗi quét batch ${b + 1} phần ${idx + 1}: ${e.message}`, "error");
                        return '';
                    }
                });
                
                const results = await Promise.all(batchPromises);
                const validResults = results.filter(Boolean);
                if (validResults.length > 0) {
                     combinedList += validResults.join('\n') + '\n';
                }
                
                setScanProgress({ current: b + 1, total: batches.length });
                await new Promise(r => setTimeout(r, 1000));
            }
            
            const rawLines = [unfixedList, combinedList].join('\n').split('\n').map(l => l.trim()).filter(Boolean);
            const lowerToOriginal = new Map<string, string>();
            rawLines.forEach(line => {
                const cleanLine = line.replace(/^[-*•\d.]*\s*/, '').trim();
                if (cleanLine && !cleanLine.toLowerCase().includes('không tìm thấy')) {
                    const lowerKey = cleanLine.toLowerCase().replace(/[^\w\s\u00C0-\u024F\u1E00-\u1EFF]/g, '');
                    if (!lowerToOriginal.has(lowerKey)) {
                        lowerToOriginal.set(lowerKey, cleanLine);
                    }
                }
            });
            
            const deduplicatedList = Array.from(lowerToOriginal.values()).map(err => `- ${err}`).join('\n');
            
            setUnfixedList(deduplicatedList || 'Không tìm thấy lỗi nào.');
            addToast("Quét thành công!", "success");
            addLog?.("✅ Quá trình quét Hán Việt hoàn tất thành công!", "success");

        } catch (error: any) {
             addToast(`Lỗi quét: ${error.message}`, "error");
             addLog?.(`❌ Lỗi hệ thống khi quét: ${error.message}`, "error");
        } finally {
            setIsScanning(false);
            setEndTime?.(Date.now());
        }
    };

    const handleFix = async () => {
         if (!unfixedList) return;
         setIsFixing(true);
         setStartTime?.(Date.now());
         setEndTime?.(null);
         
         // Hợp nhất (Deduplicate) các lỗi
         const lines = unfixedList.split('\n').map(l => l.trim());
         const lowerToOriginal = new Map<string, string>();
         for (const line of lines) {
             const cleanLine = line.replace(/^[-*•\d.]*\s*/, '').trim();
             if (cleanLine && !cleanLine.toLowerCase().includes('không tìm thấy')) {
                 const lowerKey = cleanLine.toLowerCase().replace(/[^\w\s\u00C0-\u024F\u1E00-\u1EFF]/g, '');
                 if (!lowerToOriginal.has(lowerKey)) {
                     lowerToOriginal.set(lowerKey, cleanLine);
                 }
             }
         }
         
         const errorArray = Array.from(lowerToOriginal.values());
         const CHUNK_SIZE_ITEMS = 500;
         const errorChunks: string[][] = [];
         for (let i = 0; i < errorArray.length; i += CHUNK_SIZE_ITEMS) {
             errorChunks.push(errorArray.slice(i, i + CHUNK_SIZE_ITEMS));
         }
         
         const mergedList = errorArray.map(err => `- ${err}`).join('\n');
         setUnfixedList(mergedList);

         if (errorArray.length === 0) {
             addToast("Danh sách lỗi trống sau khi lọc.", "info");
             addLog?.("Danh sách lỗi trống sau khi lọc.", "info");
             setIsFixing(false);
             return;
         }

         let contextInfo = '';
         if (storyInfo && Object.keys(storyInfo).length > 0) {
              const tags = [...(storyInfo.genres || []), ...(storyInfo.worldSetting || []), ...(storyInfo.mcPersonality || [])].join(', ');
              const context = storyInfo.contextNotes || storyInfo.summary || '';
              if (tags || context) {
                  contextInfo += `\nTHÔNG TIN TRUYỆN (để tham khảo hoàn cảnh, phong cách):\n`;
                  if (tags) contextInfo += `- Thể loại/Tags: ${tags}\n`;
                  if (context) contextInfo += `- Ngữ cảnh/Nội dung chính: ${context}\n`;
              }
         }
         if (promptTemplate) {
             contextInfo += `\nPROMPT DỊCH THUẬT GỐC (tham khảo phong cách dịch):\n${promptTemplate}\n`;
         }
         if (dictionary) {
             contextInfo += `\nTỪ ĐIỂN RIÊNG CỦA TRUYỆN:\n${dictionary}\n`;
         }
         
         const customRulesPrompt = customRules ? `\nYêu cầu bổ sung của người dùng:\n${customRules}\n` : '';

         try {
             addLog?.(`Bắt đầu Đề xuất Pro với ${errorChunks.length} phần (${errorArray.length} lỗi bị nghi ngờ)...`, 'info');
             let finalOut = "";

             for (let i = 0; i < errorChunks.length; i++) {
                 const chunkList = errorChunks[i].map(err => `- ${err}`).join('\n');
                 const prompt = `Tôi có một danh sách các cụm từ bị nghi ngờ là lỗi Hán Việt, từ Hán Việt đảo ngược, từ Hán Việt khó hiểu, lỗi xưng hô/danh xưng không phù hợp, hoặc lỗi chèn tiếng Anh trong bản dịch truyện.
Hãy giúp tôi kiểm tra, HỢP NHẤT (gộp nhóm) các cụm từ trùng lặp hoặc lặp đi lặp lại có cùng gốc, và xác định xem cụm từ nào thực sự CẦN CHỈNH SỬA thì tiến hành sửa, cụm nào KHÔNG CẦN thiết thì hãy bỏ qua (không đề cập đến).
Đặc biệt: Nếu 1 cụm lỗi bị lặp lại nhiều lần với các biến thể nhỏ (vd: nam tử trung niên, trung niên nam nhân), hãy GỘP chung lại để giảm sự trùng lặp. Vui lòng tự động bỏ qua các lỗi bị lặp lại.

BẢO TỒN VĂN PHONG TIÊN HIỆP / HUYỀN HUYỄN (TỐI QUAN TRỌNG) - NHỮNG TỪ/CỤM TỪ NÊN GIỮ NGUYÊN (KHÔNG PHẢI LỖI):
- Cấu trúc "Phẩm cấp + Danh từ": VD: Hạ/Trung/Thượng/Cực phẩm linh khí, Hạ/Trung/Thượng/Cực phẩm thần binh, Đệ nhất/Đệ nhị linh mạch. (Giữ nguyên cấu trúc này).
- Cấu trúc Tên riêng / Địa danh / Chiêu thức: VD: Thời Gian Trường Hà, Bạo Đồ Học Viện, Thập Phương Luyện Ngục, Nhân Hoàng Thư... (Giữ nguyên, không đảo).
- Thuật ngữ Tiên Hiệp tiêu chuẩn: VD: Triệu hoán, Tạo nghệ, Yên diệt, Phục tô, Thuấn sát, Tập sát, Bản mệnh linh vũ, Thân ngoại hóa thân, Thối thể/thối luyện, Khởi thủ, Thổ trứ, Bản miêu, Bản hổ, Bản tọa...
- Thành ngữ Hán Việt quen thuộc: VD: Thân tử đạo tiêu, Lưỡng bại câu thương, Hậu tích bạc phát, Tả hữu phùng nguyên, Hãn bất úy tử, Mục hạ vô nhân, Hoàn khố tử đệ.

CHỖ BẮT BUỘC PHẢI CHỈNH SỬA (LỖI THỰC SỰ):
1. Lỗi hệ thống Convert / Lặp số: Lỗi số (1 1 1 ngàn vạn -> 1 ngàn vạn, 1 1 trăm mét -> 1 trăm mét), nhận diện sai chữ (0 tỷ -> Linh tỷ, Thần 0 -> Thần Linh), lỗi dính chữ (bátThời -> bát Thời), ký hiệu rác (￥%&, MMP, Woc). 
2. Chữ "Nhất/Nhị" đi với lượng từ: Nhất vòng -> Một vòng, Nhị đoạn -> Hai đoạn, Tầng thứ nhị -> Tầng thứ hai.
3. Từ lóng Mạng Trung Quốc (Slang): Thiểm cẩu/Liếm cẩu -> simp/kẻ nịnh bợ, Học tra/Học bá -> Học sinh dốt/Học giỏi, Vuốt mông ngựa -> Nịnh bợ, Đổ nồi -> Đổ vỏ, Mộng bức/Phát mông -> Ngơ ngác/Choáng váng, Ngưu bức/Bức cách/Trang bức -> Trâu bò/Đẳng cấp/Làm màu, Hốt du -> Lòe bịp/Chém gió, Đánh xì dầu -> Kẻ qua đường. Tố chất ba câu hỏi -> Câu hỏi muôn thuở. Lương Tĩnh Như -> Ai cho ngươi dũng khí.
4. Dịch thô sai nghĩa đen / ngữ cảnh / chức vị: Khu khu -> Chỉ là, Tằm ăn rỗi -> Gặm nhấm/Thôn tính, Chớp nhoáng/Nhấp nháy -> Tốc biến (nếu trong combat), Thế tử thuật -> Thế thân thuật, Đại Nhục Quy -> Cự Nhục Quy, Tiểu tể tử -> Thằng ranh con, Đại gia -> Lão gia/cụ nội, Say sưa chiến đấu -> Huyết chiến, Bạch hít -> Hút chùa, Nấu Nướng Sư -> Đầu bếp/Linh Trù Sư, Nhiên nhi -> Nhưng mà. Bất quá -> nhưng mà/có điều. Tử đệ tinh anh -> Đệ tử tinh anh. Thiên kiêu tử đệ -> Đệ tử thiên kiêu. Tử đệ chân truyền -> Đệ tử chân truyền. Ngô danh -> Tên ta là. Ngô -> ta/lão tử. Nhĩ đẳng -> Các ngươi. Ác đồ nhĩ đẳng -> Lũ ác đồ các ngươi. Ba Vương Giải / Ba Hoàng Giải -> Bá Vương Giải / Bá Hoàng Giải. Ác Chủ Bài -> Át chủ bài. Chớ Chết -> Chờ chết. Gõ ni mã -> khốn kiếp/ta kháo.
5. Code-mixing (Lạm dụng Tiếng Anh): Hello, who cares, BOSS -> Trùm cuối, BUG -> Vô lý/Nghịch thiên, top 10 -> Hạng 10.
6. Lỗi đảo từ ngữ pháp ngược: Chằm chằm nhìn -> Nhìn chằm chằm, Mười mấy hơi thở thời gian -> Thời gian mười mấy hơi thở, Thị dân tố chất cao tiêu chuẩn -> Tiêu chuẩn thị dân tố chất cao. Sơ cấp Huyền Điếu Giả -> Huyền Điếu Giả sơ cấp.
7. Lỗi gõ máy / Typo: nhấp tay -> nhấc tay, vãng bối -> vãn bối, giạt giạt khóe miệng -> giật giật khóe miệng.

${contextInfo}
${customRulesPrompt}
Hãy trả về danh sách các lỗi ĐÃ CHỈNH SỬA theo đúng định dạng chuẩn sau:
- [cụm lỗi] - [cụm đã sửa] (giải thích ngắn gọn vì sao sửa)

Ví dụ CHUẨN: 
- But Trần Mặc - Nhưng Trần Mặc (Dịch tiếng Anh thừa)
- Trung niên nam tử - Nam tử trung niên (Đảo lại thuần Việt)
- Ngạnh sinh sinh - Sống sờ sờ (Sửa Hán Việt)

ĐẶC BIỆT CHÚ Ý TRÁNH LỖI:
- BẠN CHỈ ĐƯỢC CHỌN 1 PHƯƠNG ÁN ĐÚNG NHẤT, TỐI ƯU NHẤT CHO MỖI CỤM. 
- NGHIÊM CẤM VIỆC DÙNG DẤU GẠCH CHÉO "/" ĐỂ GỢI Ý NHIỀU PHƯƠNG ÁN CÙNG LÚC (ví dụ cấm trả về: Bản lĩnh / Có chí khí).
- Lưu ý: Bạn KHÔNG được liệt kê những cụm từ không cần sửa. CHỈ liệt kê những mục đã được sửa theo định dạng trên. Đừng bỏ sót nếu đó là lỗi thực sự.

Danh sách nghi ngờ lỗi (Phần ${i + 1}/${errorChunks.length}):
${chunkList}`;

                 addLog?.(`Đang xử lý Đề xuất Pro phần ${i + 1}/${errorChunks.length}...`, 'info');
                 const models = ['gemini-3.1-pro-preview', 'gemini-3.5-flash'];
                 const out = await smartExecution(
                     models,
                     async (modelId) => {
                         const ai = getAiClient();
                         const response = await ai.models.generateContent({
                             model: modelId,
                             contents: prompt,
                             config: { safetySettings: SAFETY_SETTINGS }
                         });
                         return response.text || '';
                     },
                     `Xử lý lỗi Hán Việt phần ${i + 1}`,
                     addLog
                 );
                 if (out) finalOut += out + '\n\n';
                 
                 if (i < errorChunks.length - 1) {
                     await new Promise(r => setTimeout(r, 1000));
                 }
             }
             
             // Deduplicate the output
             const mergedLines = finalOut.split('\n').filter(l => l.trim() !== '');
             const dedupedFixes = new Map<string, string>();
             mergedLines.forEach(line => {
                 const match = line.match(/^[-*\d.]*\s*(.+?)\s+[-–—➔=>]+\s+(.+?)(?:\s+\(|$)/);
                 if (match) {
                     const from = match[1].trim().toLowerCase();
                     if (!dedupedFixes.has(from)) {
                         dedupedFixes.set(from, line.trim());
                     }
                 } else if (line.startsWith('-')) {
                      // Some lines might not match perfectly but are still list items
                      dedupedFixes.set(line, line.trim());
                 }
             });
             const finalDedupedOut = Array.from(dedupedFixes.values()).join('\n');

             setFixedList(finalDedupedOut);
             addToast("Đề xuất chỉnh sửa xong!", "success");
             addLog?.(`Hoàn tất Đề xuất Pro cho tổng cộng ${errorChunks.length} phần!`, 'success');
         } catch (e: any) {
              addToast(`Lỗi đề xuất sửa: ${e.message}`, "error");
              addLog?.(`❌ Lỗi đề xuất Pro: ${e.message}`, 'error');
         } finally {
             setIsFixing(false);
             setEndTime?.(Date.now());
         }
    };

    const parseFixedList = (text: string) => {
        const lines = text.split('\n');
        const fixes: { from: string, to: string }[] = [];
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            // Parse: - [Lỗi] - [Sửa] (Lý do)
            const match = trimmed.match(/^[-*\d.]*\s*(.+?)\s+[-–—➔=>→]+\s+(.+?)(?:\s+\(|$)/);
            if (match) {
                let from = match[1].trim();
                let to = match[2].trim();
                // Remove brackets, quotes, and markdown asterisks
                from = from.replace(/^\[(.*)\]$/, '$1').replace(/^["'](.*)["']$/, '$1').replace(/^\*\*(.*?)\*\*$/, '$1').replace(/^\*(.*?)\*$/, '$1');
                to = to.replace(/^\[(.*)\]$/, '$1').replace(/^["'](.*)["']$/, '$1').replace(/^\*\*(.*?)\*\*$/, '$1').replace(/^\*(.*?)\*$/, '$1');
                
                // Fallback aggressive replace if still wrapped
                from = from.replace(/^\*\*|\*\*$/g, '').replace(/^\*|\*$/g, '').trim();
                to = to.replace(/^\*\*|\*\*$/g, '').replace(/^\*|\*$/g, '').trim();

                if (from && to && from !== to) {
                    fixes.push({ from, to });
                }
            }
        }
        // Xếp theo độ dài giảm dần để ưu tiên thay thế cụm từ dài trước
        return fixes.sort((a, b) => b.from.length - a.from.length);
    };

    const escapeRegex = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const handleApplyFixes = () => {
        const fixes = parseFixedList(fixedList);
        if (fixes.length === 0) {
            addToast("Không tìm thấy quy tắc sửa lỗi nào định dạng hợp lệ.", "error");
            addLog?.("Không tìm thấy quy tắc sửa lỗi nào định dạng hợp lệ.", "error");
            return;
        }

        let totalReplacedFiles = 0;
        let totalOccurrences = 0;
        
        const newFiles = [...files];

        for (let i = 0; i < newFiles.length; i++) {
            if (!newFiles[i].translatedContent) continue;
            let newContent = newFiles[i].translatedContent as string;
            let fileChanged = false;
            let changedInThisIteration = false;
            let iterations = 0;
            
            do {
                changedInThisIteration = false;
                for (const fix of fixes) {
                    const escaped = escapeRegex(fix.from);
                    
                    // 1. Exact match with Vietnamese word boundaries
                    const regexExact = new RegExp(`(?<![A-Za-zÀ-ỹ0-9_])` + escaped + `(?![A-Za-zÀ-ỹ0-9_])`, 'g');
                    let matches = newContent.match(regexExact);
                    if (matches && matches.length > 0) {
                        totalOccurrences += matches.length;
                        newContent = newContent.replace(regexExact, fix.to);
                        changedInThisIteration = true;
                        fileChanged = true;
                    }
                    
                    // 2. Case-insensitive fallback match
                    const regexIg = new RegExp(`(?<![A-Za-zÀ-ỹ0-9_])` + escaped + `(?![A-Za-zÀ-ỹ0-9_])`, 'gi');
                    matches = newContent.match(regexIg);
                    if (matches && matches.length > 0) {
                        totalOccurrences += matches.length;
                        newContent = newContent.replace(regexIg, fix.to);
                        changedInThisIteration = true;
                        fileChanged = true;
                    }
                }
                iterations++;
            } while (changedInThisIteration && iterations < 3);
            
            if (fileChanged) {
                totalReplacedFiles++;
                newFiles[i] = { ...newFiles[i], translatedContent: newContent };
            }
        }
        
        setFilesSafe(newFiles);
        const successMsg = `Đã áp dụng thành công ${fixes.length} quy tắc, thay thế ${totalOccurrences} vị trí trong ${totalReplacedFiles} bản dịch!`;
        addToast(successMsg, "success");
        addLog?.(successMsg, "success");
    };

    const handleSaveToDictionary = () => {
        const fixes = parseFixedList(fixedList);
        if (fixes.length === 0) {
            addToast("Không tìm thấy quy tắc sửa lỗi nào định dạng hợp lệ.", "error");
            return;
        }
        
        let newDict = dictionary || "";
        let addCount = 0;
        
        fixes.forEach(fix => {
            const rule = `${fix.from}:${fix.to}`;
            if (!newDict.includes(rule)) {
                newDict += (newDict && !newDict.endsWith('\n') ? '\n' : '') + rule;
                addCount++;
            }
        });
        
        if (addCount > 0 && setAdditionalDictionary) {
            setAdditionalDictionary(newDict);
            addToast(`Đã lưu thêm ${addCount} từ mới vào Từ Điển.`, "success");
        } else {
            addToast("Các từ này đã có sẵn trong Từ Điển.", "info");
        }
    };

    const handleCopy = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            addToast("Đã copy vào clipboard", "success");
        } catch (e) {
            addToast("Copy thất bại", "error");
        }
    };

    const handleUploadTxt = (e: React.ChangeEvent<HTMLInputElement>, setter: (val: string) => void) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            if (ev.target?.result) {
                setter(ev.target.result as string);
                addToast("Đã tải dữ liệu thành công", "success");
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    return (
        <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 p-6 overflow-y-auto">
            <div className="max-w-5xl mx-auto w-full space-y-6">
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-4">
                        <div className="p-4 bg-teal-50 dark:bg-teal-900/30 rounded-xl text-teal-600 dark:text-teal-400">
                            <Search className="w-8 h-8" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 font-display">Tối Ưu Hán Việt & Tiếng Anh</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                Hệ thống sẽ tự động tổng hợp đoạn dịch, chia nhỏ và quét qua thuật toán AI để tìm kiếm các cụm từ Hán Việt khó hiểu, đảo ngược và tiếng Anh lộn xộn.
                            </p>
                        </div>
                    </div>
                    
                    <label className="shrink-0 px-6 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold cursor-pointer transition-colors flex items-center justify-center gap-2">
                        <Upload className="w-5 h-5" /> Import Bản Dịch (EPUB)
                        <input type="file" accept=".epub,.zip,.txt" className="hidden" onChange={handleTranslatedFileUpload} />
                    </label>
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-6">
                    <div className="border-b border-slate-200 dark:border-slate-800 pb-6 space-y-4">
                        <div className="flex flex-col md:flex-row gap-4 items-start justify-between">
                            <div className="flex-1 space-y-2">
                                <h2 className="text-lg font-bold">1. Quét và tìm kiếm lỗi</h2>
                                <p className="text-sm text-slate-500">Tìm kiếm các lỗi Hán Việt, lỗi dịch thuật và đề xuất sửa chữa.</p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 mt-2 md:mt-0">
                                <button 
                                    onClick={handleScan}
                                    disabled={isScanning || isFixing}
                                    className="px-6 py-3 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
                                >
                                    {isScanning ? (
                                        <>
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                            <span>Đang quét ({scanProgress.current}/{scanProgress.total})...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Search className="w-5 h-5" />
                                            <span>Bắt đầu quét</span>
                                        </>
                                    )}
                                </button>
                                <button 
                                    onClick={handleFix}
                                    disabled={isFixing || !unfixedList}
                                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
                                >
                                    {isFixing ? (
                                        <>
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                            <span>Đang phân tích...</span>
                                        </>
                                    ) : (
                                        <>
                                            <PenTool className="w-5 h-5" />
                                            <span>Đề xuất (Pro)</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                        
                        <div className="pt-2">
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Quy tắc bổ sung (Tùy chọn)</label>
                            <textarea
                                value={customRules}
                                onChange={(e) => setCustomRules(e.target.value)}
                                placeholder="Ví dụ: Ưu tiên sửa các lỗi xưng hô, chỉ tìm từ Hán Việt đảo ngược, hoặc dùng văn phong hiện đại..."
                                className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm focus:ring-2 focus:ring-teal-500 outline-none transition-all resize-y min-h-[80px]"
                            />
                        </div>
                    </div>

                    <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800 mt-6">
                        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                            <div className="space-y-1">
                                <h2 className="text-lg font-bold">2. Kết quả & Áp dụng</h2>
                                <p className="text-sm text-slate-500">Kiểm tra kết quả phân tích và áp dụng. (Bạn cũng có thể dán danh sách lỗi có sẵn vào đây)</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button 
                                    onClick={handleSaveToDictionary}
                                    disabled={!fixedList || !setAdditionalDictionary}
                                    className="px-4 py-2 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 hover:bg-indigo-200 dark:hover:bg-indigo-900/60 disabled:opacity-50 rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
                                >
                                    Lưu vào Từ Điển
                                </button>
                                <button 
                                    onClick={handleApplyFixes}
                                    disabled={!fixedList}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
                                >
                                    <RefreshCw className="w-5 h-5" />
                                    Sửa lỗi vào bản dịch
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                        <FileText className="w-4 h-4 text-slate-400" /> Lỗi thô
                                    </h3>
                                    <div className="flex items-center gap-1">
                                        <label className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded cursor-pointer text-slate-500 transition-colors" title="Tải lên .txt">
                                            <Upload className="w-4 h-4" />
                                            <input type="file" className="hidden" accept=".txt" onChange={(e) => handleUploadTxt(e, setUnfixedList)} />
                                        </label>
                                        <button onClick={() => downloadTextFile('Lỗi thô - Hán Việt.txt', unfixedList)} disabled={!unfixedList} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded disabled:opacity-50 text-slate-500 transition-colors" title="Tải xuống .txt">
                                            <Download className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => handleCopy(unfixedList)} disabled={!unfixedList} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded disabled:opacity-50 text-slate-500 transition-colors" title="Copy">
                                            <Copy className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                                <textarea 
                                    value={unfixedList}
                                    onChange={(e) => setUnfixedList(e.target.value)}
                                    placeholder="Danh sách lỗi thô sẽ hiện ở đây sau khi quét..."
                                    className="w-full h-80 lg:h-[32rem] p-4 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none custom-scrollbar"
                                />
                            </div>
                            
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
                                        <CheckCircle className="w-4 h-4" /> Đã xử lý (chờ áp dụng)
                                    </h3>
                                    <div className="flex items-center gap-1">
                                        <label className="p-1.5 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded cursor-pointer text-indigo-600 dark:text-indigo-400 transition-colors" title="Tải lên .txt">
                                            <Upload className="w-4 h-4" />
                                            <input type="file" className="hidden" accept=".txt" onChange={(e) => handleUploadTxt(e, setFixedList)} />
                                        </label>
                                        <button onClick={() => downloadTextFile('Đã xử lý - Hán Việt.txt', fixedList)} disabled={!fixedList} className="p-1.5 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded disabled:opacity-50 text-indigo-600 dark:text-indigo-400 transition-colors" title="Tải xuống .txt">
                                            <Download className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => handleCopy(fixedList)} disabled={!fixedList} className="p-1.5 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded disabled:opacity-50 text-indigo-600 dark:text-indigo-400 transition-colors" title="Copy">
                                            <Copy className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                                <textarea 
                                    value={fixedList}
                                    onChange={(e) => setFixedList(e.target.value)}
                                    placeholder="Danh sách đã sửa sẽ hiện ở đây sau khi đề xuất..."
                                    className="w-full h-80 lg:h-[32rem] p-4 text-sm font-mono bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none custom-scrollbar"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

