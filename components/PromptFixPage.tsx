import React, { useState, useRef } from 'react';
import { FileItem } from '../types';
import { getAiClient, SAFETY_SETTINGS, smartExecution } from '../services/api/gemini';
import { Search, Loader2, FileText, FileDown, CheckCircle, Upload, RefreshCw, Copy, Download, Image as ImageIcon, X } from 'lucide-react';
import { downloadTextFile } from '../utils/fileHelpers';
import { cleanRepetitiveContent } from '../src/utils/text/optimization';

interface PromptFixPageProps {
    files: FileItem[];
    setFilesSafe: (files: FileItem[] | ((prev: FileItem[]) => FileItem[])) => void;
    handleTranslatedFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    addToast: (msg: string, type: 'success' | 'error' | 'info') => void;
    state: any;
    setState: any;
    storyInfo?: any;
    addLog?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const PromptFixPage: React.FC<PromptFixPageProps> = ({ files, setFilesSafe, handleTranslatedFileUpload, addToast, state, setState, storyInfo, addLog }) => {
    const [isScanning, setIsScanning] = useState(false);
    const [isFixing, setIsFixing] = useState(false);
    const [scanProgress, setScanProgress] = useState({ current: 0, total: 0 });
    const fileInputRef = useRef<HTMLInputElement>(null);

    const setRawErrors = (val: string) => setState((prev: any) => ({ ...(prev || {}), rawErrors: val }));
    const setProcessedFixes = (val: string) => setState((prev: any) => ({ ...(prev || {}), processedFixes: val }));
    const setPrompt = (val: string) => setState((prev: any) => ({ ...(prev || {}), prompt: val }));
    const setImages = (val: string[]) => setState((prev: any) => ({ ...(prev || {}), fixImages: val }));
    
    const rawErrors = state?.rawErrors || '';
    const processedFixes = state?.processedFixes || '';
    const fixPrompt = state?.prompt || '';
    const fixImages = state?.fixImages || [];

    const CHUNK_SIZE = 800000;

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (files && files.length > 0) {
            const newImages = [...fixImages];
            Array.from(files).forEach(file => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    newImages.push(reader.result as string);
                    setImages(newImages);
                };
                reader.readAsDataURL(file);
            });
        }
    };

    const removeImage = (index: number) => {
        const newImages = [...fixImages];
        newImages.splice(index, 1);
        setImages(newImages);
    };

    const handleScan = async () => {
        if (!fixPrompt.trim() && fixImages.length === 0) {
            addToast("Vui lòng nhập yêu cầu sửa lỗi hoặc tải lên hình ảnh minh họa!", 'error');
            return;
        }

        setIsScanning(true);
        setProcessedFixes('');
        addLog?.("Bắt đầu thực hiện quét lỗi... Đang thu thập nội dung bản dịch.", "info");

        try {
            const allText = files
                .filter(f => f.translatedContent || f.content)
                .map(f => f.translatedContent || f.content)
                .join('\n\n');

            if (!allText.trim()) {
                addToast("Không có văn bản nào để quét. Vui lòng tải file hoặc dịch file trước.", 'error');
                return;
            }

            const chunks = [];
            let currentIdx = 0;
            while(currentIdx < allText.length) {
                chunks.push(allText.substring(currentIdx, currentIdx + CHUNK_SIZE));
                currentIdx += CHUNK_SIZE;
            }

            setScanProgress({ current: 0, total: chunks.length });
            
            // Create the multimodal prompt
            const promptContent: any[] = [
                { text: `[METADATA]\nTên truyện: ${storyInfo?.title || 'Unknown'}\n[YÊU CẦU SỬA LỖI TỪ NGƯỜI DÙNG]\n${fixPrompt}\n\n[NHIỆM VỤ]\nDựa vào yêu cầu sửa lỗi (và hình ảnh đính kèm nếu có), hãy quét đoạn text sau và trích xuất ra các đoạn bị lỗi tương tự. Chỉ trả về các trích dẫn lỗi KHÔNG BAO GỒM BẤT KỲ CÂU GIAO TIẾP NÀO. Vui lòng liệt kê theo dạng gạch đầu dòng các lỗi tìm thấy.\n\n[ĐOẠN TEXT CẦN QUÉT]\n` }
            ];

            if (fixImages.length > 0) {
                fixImages.forEach((imgBase64: string) => {
                    const mimeType = imgBase64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/)?.[1] || "image/jpeg";
                    const data = imgBase64.split(',')[1];
                    promptContent.push({
                         inlineData: { data, mimeType }
                    });
                });
            }

            let collectedRaw = rawErrors ? rawErrors + "\n" : "";
            setRawErrors(collectedRaw);
            const ai = getAiClient();

            // Batches of 2 chunks for parallel scanning
            for (let i = 0; i < chunks.length; i += 2) {
                const batch = chunks.slice(i, i + 2);
                
                const promises = batch.map(chunk => {
                    const localPrompt = [...promptContent, { text: chunk }];
                    return smartExecution(['gemini-3.5-flash'], async (modelId) => {
                        const res = await ai.models.generateContent({
                            model: modelId,
                            contents: localPrompt,
                            config: { temperature: 0.1, maxOutputTokens: 8192, safetySettings: SAFETY_SETTINGS }
                        });
                        return res.text || "";
                    }, "Quét Lỗi Nhanh", undefined, 'gemini-3.5-flash');
                });

                const results = await Promise.all(promises);
                for (const txt of results) {
                    if (txt.trim()) {
                        collectedRaw += "\n" + txt.trim();
                        setRawErrors(cleanRepetitiveContent(collectedRaw));
                    }
                }
                setScanProgress({ current: Math.min(i + 2, chunks.length), total: chunks.length });
            }

            addLog?.("Quét xong. Bắt đầu dùng 3.1 Pro để đề xuất quy tắc sửa...", "info");
            
            // Generate proposal using 3.1 Pro
            let proposalPrompt: any[] = [
                 { text: `[METADATA: ${storyInfo?.title || ''}]\n[YÊU CẦU GỐC]\n${fixPrompt}\n\n[CÁC LỖI THÔ TÌM THẤY TRONG TRUYỆN]\n${collectedRaw}\n\n[NHIỆM VỤ]\nHãy phân tích các lỗi thô trên kết hợp với yêu cầu gốc (và hình ảnh nếu có). Hãy đề xuất bộ quy tắc CHỈNH SỬA TOÀN BỘ lỗi đó.\n
BẢO TỒN VĂN PHONG TIÊN HIỆP / HUYỀN HUYỄN (TỐI QUAN TRỌNG) - NHỮNG TỪ/CỤM TỪ NÊN GIỮ NGUYÊN (KHÔNG PHẢI LỖI):
- Cấu trúc "Phẩm cấp + Danh từ": VD: Hạ/Trung/Thượng/Cực phẩm linh khí, Hạ/Trung/Thượng/Cực phẩm thần binh, Đệ nhất/Đệ nhị linh mạch. (Giữ nguyên cấu trúc này).
- Cấu trúc Tên riêng / Địa danh / Chiêu thức: VD: Thời Gian Trường Hà, Bạo Đồ Học Viện, Thập Phương Luyện Ngục, Nhân Hoàng Thư... (Giữ nguyên, không đảo).
- Thuật ngữ Tiên Hiệp tiêu chuẩn: VD: Triệu hoán, Tạo nghệ, Yên diệt, Phục tô, Thuấn sát, Tập sát, Bản mệnh linh vũ, Thân ngoại hóa thân, Thối thể/thối luyện, Khởi thủ, Thổ trứ, Bản miêu, Bản hổ, Bản tọa...
- Thành ngữ Hán Việt quen thuộc: VD: Thân tử đạo tiêu, Lưỡng bại câu thương, Hậu tích bạc phát, Tả hữu phùng nguyên, Hãn bất úy tử, Mục hạ vô nhân, Hoàn khố tử đệ.

CHỖ BẮT BUỘC PHẢI CHỈNH SỬA (LỖI THỰC SỰ):
1. Lỗi hệ thống Convert: Lỗi số (1 1 1 ngàn vạn -> 1 ngàn vạn, 1 1 trăm mét -> 1 trăm mét), nhận diện sai chữ (0 tỷ -> Linh tỷ, Thần 0 -> Thần Linh), lỗi dính chữ (bátThời -> bát Thời), ký hiệu rác (￥%&, MMP, Woc). 
2. Chữ "Nhất/Nhị" đi với lượng từ: Nhất vòng -> Một vòng, Nhị đoạn -> Hai đoạn, Tầng thứ nhị -> Tầng thứ hai.
3. Từ lóng Mạng Trung Quốc (Slang): Thiểm cẩu/Liếm cẩu -> simp/kẻ nịnh bợ, Học tra/Học bá -> Học sinh dốt/Học giỏi, Vuốt mông ngựa -> Nịnh bợ, Đổ nồi -> Đổ vỏ, Mộng bức/Phát mông -> Ngơ ngác/Choáng váng, Ngưu bức/Bức cách/Trang bức -> Trâu bò/Đẳng cấp/Làm màu, Hốt du -> Lòe bịp/Chém gió, Đánh xì dầu -> Kẻ qua đường. Tố chất ba câu hỏi -> Câu hỏi muôn thuở. Lương Tĩnh Như -> Ai cho ngươi dũng khí.
4. Dịch thô sai nghĩa đen / ngữ cảnh / chức vị: Khu khu -> Chỉ là, Tằm ăn rỗi -> Gặm nhấm/Thôn tính, Chớp nhoáng/Nhấp nháy -> Tốc biến (nếu trong combat), Thế tử thuật -> Thế thân thuật, Đại Nhục Quy -> Cự Nhục Quy, Tiểu tể tử -> Thằng ranh con, Đại gia -> Lão gia/cụ nội, Say sưa chiến đấu -> Huyết chiến, Bạch hít -> Hút chùa, Nấu Nướng Sư -> Đầu bếp/Linh Trù Sư, Nhiên nhi -> Nhưng mà. Bất quá -> nhưng mà/có điều. Tử đệ tinh anh -> Đệ tử tinh anh. Thiên kiêu tử đệ -> Đệ tử thiên kiêu. Tử đệ chân truyền -> Đệ tử chân truyền. Ngô danh -> Tên ta là. Ngô -> ta/lão tử. Nhĩ đẳng -> Các ngươi. Ác đồ nhĩ đẳng -> Lũ ác đồ các ngươi. Ba Vương Giải / Ba Hoàng Giải -> Bá Vương Giải / Bá Hoàng Giải. Ác Chủ Bài -> Át chủ bài. Chớ Chết -> Chờ chết. Gõ ni mã -> khốn kiếp/ta kháo.
5. Code-mixing (Lạm dụng Tiếng Anh): Hello, who cares, BOSS -> Trùm cuối, BUG -> Vô lý/Nghịch thiên, top 10 -> Hạng 10.
6. Lỗi đảo từ ngữ pháp ngược: Chằm chằm nhìn -> Nhìn chằm chằm, Mười mấy hơi thở thời gian -> Thời gian mười mấy hơi thở, Thị dân tố chất cao tiêu chuẩn -> Tiêu chuẩn thị dân tố chất cao. Sơ cấp Huyền Điếu Giả -> Huyền Điếu Giả sơ cấp.
7. Lỗi gõ máy / Typo: nhấp tay -> nhấc tay, vãng bối -> vãn bối, giạt giạt khóe miệng -> giật giật khóe miệng.
\nYÊU CẦU ĐỊNH DẠNG NGHIÊM NGẶT ĐỂ MÁY ĐỌC:\nMỗi nguyên tắc nằm trên 1 dòng theo cấu trúc: Lỗi sai gốc = Nội dung đã sửa đúng.\n\nĐẶC BIỆT CHÚ Ý TRÁNH LỖI:\n- BẠN CHỈ ĐƯỢC CHỌN 1 PHƯƠNG ÁN ĐÚNG NHẤT, TỐI ƯU NHẤT. \n- NGHIÊM CẤM VIỆC DÙNG DẤU GẠCH CHÉO "/" ĐỂ GỢI Ý NHIỀU PHƯƠNG ÁN CÙNG LÚC (ví dụ cấm trả về kiểu: Bản lĩnh / Có chí khí). \n\nVí dụ CHUẨN:\nLâm Phong = Lâm Phàm\nhoàn toàn 0 = hoàn toàn không\nngạnh sinh sinh = sống sờ sờ\n\nKHÔNG GIAO TIẾP. KHÔNG GIẢI THÍCH. CHỈ TRẢ VỀ CÁC DÒNG QUY TẮC "TỪ SAI = TỪ ĐÚNG".` }
            ];
            if (fixImages.length > 0) {
                fixImages.forEach((imgBase64: string) => {
                    const mimeType = imgBase64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/)?.[1] || "image/jpeg";
                    const data = imgBase64.split(',')[1];
                    proposalPrompt.push({ inlineData: { data, mimeType } });
                });
            }

            const proposalRes = await smartExecution(['gemini-3.1-pro-preview'], async (modelId) => {
                 const p = await ai.models.generateContent({
                      model: modelId,
                      contents: proposalPrompt,
                      config: { temperature: 0.1, safetySettings: SAFETY_SETTINGS }
                 });
                 return p.text || "";
            }, "Đề Xuất Sửa Lỗi", undefined, 'gemini-3.1-pro-preview');

            setProcessedFixes(cleanRepetitiveContent(proposalRes));
            addLog?.("Đã tạo đề xuất sửa lỗi thành công.", "success");
            addToast("Đã phân tích xong! Vui lòng kiểm tra màn hình bên phải.", "success");
            
        } catch (e: any) {
            addToast(`Lỗi quét: ${e.message}`, 'error');
            addLog?.(`Lỗi trong quá trình quét Hán Việt / Sửa lỗi: ${e.message}`, "error");
        } finally {
            setIsScanning(false);
            setScanProgress({ current: 0, total: 0 });
        }
    };

    const applyFixesToTranslation = async () => {
        if (!processedFixes || !processedFixes.trim()) {
            addToast("Không có quy tắc nào để sửa.", "error");
            return;
        }

        setIsFixing(true);
        addLog?.("Bắt đầu áp dụng quy tắc sửa vào bản dịch...", "info");

        try {
            const rules: {wrong: string, right: string}[] = [];
            processedFixes.split('\n').forEach(line => {
                const trimmed = line.trim();
                if (!trimmed) return;
                const match = trimmed.match(/^[-*\d.]*\s*(.+?)\s+[-–—➔=>→=]+\s+(.+?)(?:\s+\(|$)/);
                if (match) {
                    let wrong = match[1].trim();
                    let right = match[2].trim();
                    
                    wrong = wrong.replace(/^\[(.*)\]$/, '$1').replace(/^["'](.*)["']$/, '$1').replace(/^\*\*(.*?)\*\*$/, '$1').replace(/^\*(.*?)\*$/, '$1');
                    right = right.replace(/^\[(.*)\]$/, '$1').replace(/^["'](.*)["']$/, '$1').replace(/^\*\*(.*?)\*\*$/, '$1').replace(/^\*(.*?)\*$/, '$1');
                    
                    // Fallback aggressive replace if still wrapped
                    wrong = wrong.replace(/^\*\*|\*\*$/g, '').replace(/^\*|\*$/g, '').trim();
                    right = right.replace(/^\*\*|\*\*$/g, '').replace(/^\*|\*$/g, '').trim();
                    
                    wrong = wrong.replace(/\\n/g, '\n');
                    right = right.replace(/\\n/g, '\n');
                    
                    if (wrong && wrong !== right) {
                        rules.push({ wrong, right });
                    }
                }
            });

            if (rules.length === 0) {
                 addToast("Không tìm thấy quy tắc nào hợp lệ (cấu trúc Sai = Đúng).", "error");
                 return;
            }

            // Xếp theo độ dài giảm dần để ưu tiên thay thế cụm từ dài trước
            rules.sort((a, b) => b.wrong.length - a.wrong.length);

            let totalReplacedFiles = 0;
            let totalOccurrences = 0;
            const newFiles = [...files];

            for (let i = 0; i < newFiles.length; i++) {
                 if (newFiles[i].translatedContent || newFiles[i].content) {
                     let text = (newFiles[i].translatedContent || newFiles[i].content) as string;
                     let fileChanged = false;

                     let changedInThisIteration = false;
                     let iterations = 0;

                     do {
                         changedInThisIteration = false;
                         rules.forEach(rule => {
                              const escaped = rule.wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

                              // 1. Exact match with Vietnamese word boundaries
                              const regexExact = new RegExp(`(?<![A-Za-zÀ-ỹ0-9_])` + escaped + `(?![A-Za-zÀ-ỹ0-9_])`, 'g');
                              let matches = text.match(regexExact);
                              if (matches && matches.length > 0) {
                                  totalOccurrences += matches.length;
                                  text = text.replace(regexExact, () => rule.right);
                                  changedInThisIteration = true;
                                  fileChanged = true;
                              }
                              
                              // 2. Case-insensitive fallback match
                              const regexIg = new RegExp(`(?<![A-Za-zÀ-ỹ0-9_])` + escaped + `(?![A-Za-zÀ-ỹ0-9_])`, 'gi');
                              matches = text.match(regexIg);
                              if (matches && matches.length > 0) {
                                  totalOccurrences += matches.length;
                                  text = text.replace(regexIg, () => rule.right);
                                  changedInThisIteration = true;
                                  fileChanged = true;
                              }
                         });
                         iterations++;
                     } while (changedInThisIteration && iterations < 3);

                     if (fileChanged) {
                         totalReplacedFiles++;
                         // Clone to trigger React re-renders properly
                         newFiles[i] = { ...newFiles[i] };
                         if (newFiles[i].translatedContent) newFiles[i].translatedContent = text;
                         else newFiles[i].content = text;
                     }
                 }
            }

            setFilesSafe(newFiles);
            const successMsg = `Đã áp dụng thành công ${rules.length} quy tắc, thay thế ${totalOccurrences} vị trí trong ${totalReplacedFiles} bản dịch!`;
            addLog?.(successMsg, "success");
            addToast(successMsg, "success");

        } catch (e: any) {
            addLog?.(`Lỗi khi sửa vào bản dịch: ${e.message}`, "error");
            addToast(`Lỗi sửa dịch: ${e.message}`, "error");
        } finally {
            setIsFixing(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-900 rounded-2xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
            {/* Header */}
            <div className="bg-white dark:bg-slate-900 p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between z-10 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-orange-600 dark:text-orange-400">
                        <Search className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="font-bold text-lg text-slate-800 dark:text-slate-100">AI Quét & Sửa Lỗi Hàng Loạt</h2>
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                             Quét theo ngữ cảnh (1M char) {'->'} 3.5 Flash tìm lỗi {'->'} 3.1 Pro đề xuất xử lý.
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <input type="file" multiple accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
                    <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-medium text-sm transition-all flex items-center gap-2" title="Up nhiều ảnh minh họa">
                        <ImageIcon className="w-4 h-4" /> Thêm Ảnh
                    </button>
                    <button onClick={handleScan} disabled={isScanning || isFixing} className="px-6 py-2 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold text-sm shadow-md shadow-orange-500/20 active:scale-95 transition-all flex items-center gap-2">
                        {isScanning ? <><Loader2 className="w-4 h-4 animate-spin" /> Đang quét {scanProgress.total > 0 ? `(${scanProgress.current}/${scanProgress.total})` : '...'}</> : <><Search className="w-4 h-4" /> Quét Ngữ Cảnh</>}
                    </button>
                </div>
            </div>

            <div className="flex flex-col md:flex-row gap-6 p-4 flex-1 h-0">
                <div className="w-full md:w-1/2 flex flex-col gap-4">
                     {/* Input form */}
                     <div className="shrink-0 flex flex-col gap-2">
                         <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Yêu Cầu Sửa Lỗi:</label>
                         <textarea value={fixPrompt} onChange={e => setPrompt(e.target.value)} placeholder="Ví dụ: Tìm các đoạn bị lỗi xưng hô từ Ta thành Ngươi, hoặc tên nhân vật bị sai..." className="w-full h-24 p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:ring-2 focus:ring-orange-500 outline-none resize-none" />
                         {fixImages.length > 0 && (
                              <div className="flex gap-2 overflow-x-auto py-2">
                                  {fixImages.map((img, i) => (
                                      <div key={i} className="relative shrink-0">
                                           <img src={img} className="h-16 w-16 object-cover rounded-lg border border-slate-300" />
                                           <button onClick={() => removeImage(i)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"><X className="w-3 h-3" /></button>
                                      </div>
                                  ))}
                              </div>
                         )}
                     </div>

                     {/* Raw errors pane */}
                     <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                         <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/50 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 rounded-t-2xl">
                             <div className="font-semibold text-slate-700 dark:text-slate-200 text-sm flex items-center gap-2">
                                  <FileText className="w-4 h-4 text-rose-500" />
                                  Các lỗi thô (AI 3.5 Flash tìm thấy)
                             </div>
                             <div className="flex gap-2">
                                <button className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors text-rose-500" title="Xóa lỗi thô (Reset Scan)" onClick={() => setRawErrors('')}><X className="w-4 h-4" /></button>
                                <button className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-500" title="Tải xuống" onClick={() => downloadTextFile("Lỗi thô - Sửa lỗi.txt", rawErrors)}><Download className="w-4 h-4" /></button>
                             </div>
                         </div>
                         <div className="flex-1 p-0 relative">
                             <textarea value={rawErrors} onChange={(e) => setRawErrors(e.target.value)} className="absolute inset-0 w-full h-full p-4 bg-transparent border-none text-sm text-slate-700 dark:text-slate-300 focus:ring-0 outline-none resize-none custom-scrollbar font-mono leading-relaxed" placeholder="Lỗi thô xuất hiện sau khi quét..." spellCheck={false} />
                         </div>
                     </div>
                </div>

                <div className="w-full md:w-1/2 flex flex-col h-full bg-white dark:bg-slate-800 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 shadow-sm relative overflow-hidden">
                    <div className="px-4 py-3 border-b border-indigo-100 dark:border-indigo-900/30 flex justify-between items-center bg-indigo-50/50 dark:bg-indigo-900/10">
                        <div className="font-semibold gap-2 items-center flex text-indigo-700 dark:text-indigo-400 text-sm">
                            <CheckCircle className="w-4 h-4" />
                            Danh sách quy tắc ĐÃ XỬ LÝ (Sẵn sàng áp dụng)
                        </div>
                        <div className="flex gap-2">
                             <button className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-500" title="Tải xuống" onClick={() => downloadTextFile("Đã xử lý - Sửa lỗi.txt", processedFixes)}><Download className="w-4 h-4" /></button>
                        </div>
                    </div>
                    
                    <div className="flex-1 p-0 relative">
                        <textarea value={processedFixes} onChange={(e) => setProcessedFixes(e.target.value)} className="absolute inset-0 w-full h-full p-4 bg-transparent border-none text-sm text-slate-700 dark:text-slate-300 focus:ring-0 outline-none resize-none custom-scrollbar font-mono leading-relaxed" placeholder="Định dạng: Lỗi cũ = Đoạn mới sửa" spellCheck={false} />
                    </div>

                    <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 shrink-0">
                        <button onClick={applyFixesToTranslation} disabled={isFixing || !processedFixes.trim()} className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold text-sm shadow-md transition-all active:scale-95 flex items-center justify-center gap-2">
                             {isFixing ? <Loader2 className="w-5 h-5 animate-spin" /> : <RefreshCw className="w-5 h-5" />}
                             Sửa lỗi vào bản dịch ({files.length} chap)
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
