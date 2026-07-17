
import { getAiClient, smartExecution, SAFETY_SETTINGS } from '../api/gemini';
import { StoryInfo, FileItem } from '../../types';
import { cleanRepetitiveContent, safeJsonParse, extractPotentialEntities } from '../../src/utils/text';
import { getSmartSampledFiles } from '../../utils/fileHelpers';
import { replacePromptVariables } from '../../prompts';
import { AUTO_ANALYZE_PROMPT, GLOSSARY_ANALYSIS_PROMPT, NAME_ANALYSIS_PROMPT, MERGE_CONTEXT_PROMPT } from '../../constants';

export const optimizePrompt = async (promptTemplate: string, storyInfo: StoryInfo, context: string = "", dictionary: string = "", additionalRules: string = "", enabledModels?: string[]): Promise<string> => {
  const ai = getAiClient();
  // User requested 3.1 Pro. We keep 3.0 Pro as a high-quality backup, but remove 2.5 to ensure quality.
  const candidates = ['gemini-3.1-pro-preview', 'gemini-3.5-flash'].filter(id => enabledModels?.includes(id) ?? true);
  if (candidates.length === 0) candidates.push('gemini-3.1-pro-preview', 'gemini-3.5-flash');
  const filledTemplate = replacePromptVariables(promptTemplate, storyInfo);
  const isGameOrWestern = storyInfo.genres.some(g => ['Light Novel', 'Isekai', 'Fantasy', 'Đồng Nhân', 'Võng Du', 'Game'].includes(g)) || storyInfo.worldSetting.some(s => ['Phương Tây/Magic', 'Võng Du/Game'].includes(s));
  
  // DETECT MODE STRICTLY
  const lang = storyInfo.languages.join(' ').toLowerCase();
  const isConvert = lang.includes('convert') || lang.includes('cv') || lang.includes('thô');
  const isRaw = lang.includes('trung') || lang.includes('anh') || lang.includes('nhật') || lang.includes('hàn') || lang.includes('raw') || lang.includes('chinese') || lang.includes('english');

  let modeDirective = "";
  if (isConvert) {
      modeDirective = `
### 🛑 THIẾT QUÂN LUẬT VỀ CHẾ ĐỘ (MODE LOCK):
- Dữ liệu đầu vào được xác định là: **CONVERT / TIẾNG VIỆT THÔ**.
- **YÊU CẦU BẮT BUỘC:** Hãy viết lại Prompt để **CHỈ SỬ DỤNG CHẾ ĐỘ 1 (BIÊN TẬP / REWRITE)**.
- **HÀNH ĐỘNG CỤ THỂ:** XÓA BỎ hoàn toàn các chỉ thị liên quan đến "DỊCH THUẬT" (TRANSLATE) hoặc "CHẾ ĐỘ 2".
- Prompt mới phải tập trung tuyệt đối vào việc: Đọc hiểu văn bản tiếng Việt lủng củng -> Viết lại thành văn bản tiếng Việt mượt mà, đúng ngữ pháp.`;
  } else if (isRaw) {
      modeDirective = `
### 🛑 THIẾT QUÂN LUẬT VỀ CHẾ ĐỘ (MODE LOCK):
- Dữ liệu đầu vào được xác định là: **RAW / NGOẠI NGỮ**.
- **YÊU CẦU BẮT BUỘC:** Hãy viết lại Prompt để **CHỈ SỬ DỤNG CHẾ ĐỘ 2 (DỊCH THUẬT / TRANSLATE)**.
- **HÀNH ĐỘNG CỤ THỂ:** XÓA BỎ hoàn toàn các chỉ thị liên quan đến "BIÊN TẬP" (REWRITE) hoặc "CHẾ ĐỘ 1".
- Prompt mới phải tập trung tuyệt đối vào việc: Dịch từ ngoại ngữ (Trung/Anh/Nhật...) sang tiếng Việt.`;
  } else {
      modeDirective = `
### ⚠️ CẢNH BÁO CHẾ ĐỘ:
- Không xác định rõ nguồn Convert hay Raw. Hãy giữ nguyên cơ chế "Tự động xác định" (Dual Mode) trong Prompt để AI tự quyết định khi chạy.`;
  }

  const instruction = `Bạn là một Kỹ sư Prompt và Chuyên gia Ngôn ngữ học Văn học (Series Architect).
NHIỆM VỤ: Tái thiết kế Prompt dịch thuật để nó trở thành chỉ thị hoàn hảo cho bộ truyện cụ thể này.

${modeDirective}

DỰA TRÊN NGỮ CẢNH (Series Bible) ĐƯỢC CUNG CẤP:
1. **DEEP CONTEXT ANALYSIS:** Đọc kỹ Series Bible để hiểu rõ tông giọng (Tone), phong cách (Style), và mối quan hệ nhân vật.
2. **RE-ENGINEER PERSONA:** Thay đổi "I. ĐỊNH DANH VÀ VAI TRÒ" để AI Translator nhập vai đúng linh hồn truyện. Nếu truyện hài hước, AI phải dí dỏm. Nếu truyện u tối, AI phải nghiêm túc.
3. **ORIGIN RESTORATION PROTOCOL:** ${isGameOrWestern ? `Truyện bối cảnh phương tây/game. QUY TẮC: 'KHÔNG HÁN VIỆT HÓA TÊN TIẾNG ANH'. (Goblin -> Goblin/Yêu tinh, Cấm: Ca Bố Lâm).` : `Truyện phong cách Trung Quốc. Duy trì Hán Việt chuẩn.`}
4. **RAW-TO-VIET MAPPING:** Tạo mục "V. QUY TẮC CHUYỂN ĐỔI". Liệt kê các cặp: "{Ký tự gốc} -> {Bản dịch chuẩn}" dựa trên dữ liệu tham khảo.
5. **INTEGRATE RULES:** Lồng ghép khéo léo [QUY TẮC NGƯỜI DÙNG] vào Prompt. NẾU PHÁT HIỆN TRUYỆN CÓ YẾU TỐ NHẠY CẢM HOẶC BẠO LỰC, hãy lồng ghép quy tắc chống kiểm duyệt sau vào Prompt sao cho tự nhiên và phù hợp với truyện: "DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC: Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất."

ĐẦU VÀO:
- Tên: ${storyInfo.title} | Thể loại: ${storyInfo.genres.join(', ')}
[QUY TẮC NGƯỜI DÙNG BẮT BUỘC]
${additionalRules}

[DỮ LIỆU THAM KHẢO (SERIES BIBLE)]
${dictionary.substring(0, 20000)}
${context.substring(0, 50000)}

[PROMPT GỐC CẦN TỐI ƯU]
${filledTemplate}`;

  try {
      return await smartExecution(candidates, async (modelId) => {
        const response = await ai.models.generateContent({
          model: modelId,
          contents: "Thực hiện kiến trúc lại Prompt dựa trên Series Bible.",
          config: { systemInstruction: instruction, temperature: 0.7, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 },
        });
        return response.text?.trim() || filledTemplate;
      }, "Optimize Prompt");
  } catch {
      return filledTemplate;
  }
};

export const analyzeStoryContext = async (files: FileItem[], storyInfo: StoryInfo, dictionary: string = "", useSearch: boolean = false, additionalRules: string = "", sampling: { start: number, middle: number, end: number } = { start: 100, middle: 100, end: 100 }, enabledModels?: string[]): Promise<string> => {
    const filesToAnalyze = getSmartSampledFiles(files, sampling);

    const CHUNK_SIZE = 800000;
    const allContent = filesToAnalyze.map(f => f.content).join('\n');
    const chunks = [];
    for (let i = 0; i < allContent.length; i += CHUNK_SIZE) {
        chunks.push(allContent.substring(i, i + CHUNK_SIZE));
    }

    const results: string[] = [];
    // User requested 3 models: 3.1 Pro, 2.5 Pro, 3.5 Flash
    const targetModels = ['gemini-3.1-pro-preview', 'gemini-3.5-flash'].filter(id => enabledModels?.includes(id) ?? true);
    if (targetModels.length === 0) targetModels.push('gemini-3.1-pro-preview', 'gemini-3.5-flash'); // Fallback
    
    const CONCURRENCY = 2;
    let completedChunks = 0;
    let progressNote = "";

    try {
        for (let i = 0; i < chunks.length; i += CONCURRENCY) {
            const batch = chunks.slice(i, i + CONCURRENCY);
            const batchPromises = batch.map(async (chunk, idx) => {
                // Rotate primary model based on index to distribute load
                const primaryModel = targetModels[idx % targetModels.length];
                
                // Construct fallback list: Primary -> Others in targetModels
                const models = primaryModel === 'gemini-3.1-pro-preview' ? ['gemini-3.1-pro-preview', 'gemini-3.5-flash'] : ['gemini-3.5-flash'];
                
                try {
                    return await analyzeContextBatch(chunk, storyInfo, dictionary, useSearch, models, additionalRules, enabledModels);
                } catch (e: any) {
                    console.warn(`Primary models failed for chunk ${i + idx}, falling back to Flash for raw analysis.`, e);
                    try {
                        const flashRes = await analyzeContextBatch(chunk, storyInfo, dictionary, useSearch, ['gemini-3-flash-preview'], additionalRules + "\nLƯU Ý: ĐÂY LÀ BẢN PHÂN TÍCH THÔ DO HẾT QUOTA. CHỈ TRÍCH XUẤT NHANH CÁC DANH TỪ RIÊNG.", enabledModels);
                        progressNote = "\n\n[CẢNH BÁO: Quá trình phân tích bị gián đoạn do hết Quota/Lỗi mạng. Một số phần được lưu dưới dạng phân tích thô bằng Flash.]";
                        return flashRes + "\n[GHI CHÚ: BẢN PHÂN TÍCH THÔ BẰNG FLASH DO HẾT QUOTA]";
                    } catch (flashError) {
                        console.error(`Flash fallback also failed for chunk ${i + idx}:`, flashError);
                        progressNote = "\n\n[CẢNH BÁO: Quá trình phân tích bị gián đoạn do hết Quota/Lỗi mạng. Một số phần bị bỏ qua.]";
                        return "";
                    }
                }
            });
            
            const batchResults = await Promise.all(batchPromises);
            const validResults = batchResults.filter(r => r.length > 50);
            results.push(...validResults);
            completedChunks += validResults.length;
            
            if (i + CONCURRENCY < chunks.length) await new Promise(r => setTimeout(r, 2000));
        }
    } catch (e: any) {
        console.warn("Analysis interrupted (Quota/Network):", e);
        const percent = Math.round((completedChunks / chunks.length) * 100);
        
        // Fallback: Use 2.5 Flash to save raw progress if possible, otherwise just note it.
        // The user said: "sử dụng 2.5 flash để lưu lại thông tin phân tích theo dạng thô"
        // We will append a note saying we are saving raw data.
        progressNote = `\n\n# === [HỆ THỐNG GHI CHÚ TIẾN ĐỘ] ===\n- Trạng thái: TẠM DỪNG (Interrupted)\n- Lý do: Hết Quota API hoặc Lỗi mạng.\n- Tiến độ: Đã phân tích ${completedChunks}/${chunks.length} phần dữ liệu (~${percent}%).\n- Dữ liệu thô đã được lưu lại. Khi có Quota, hãy chạy lại Phân tích.`;
    }

    if (results.length === 0) return "Chưa phân tích được dữ liệu nào do lỗi kết nối/quota ngay từ đầu.";
    
    // Attempt merge even if interrupted
    let finalMerge = "";
    try {
        finalMerge = await mergeContexts(results, storyInfo);
    } catch {
        // Should not happen as mergeContexts now has local fallback, but safe check
        finalMerge = results.join("\n\n=== [DỮ LIỆU THÔ CHƯA HỢP NHẤT] ===\n\n");
    }

    return finalMerge + progressNote;
};

export const analyzeContextBatch = async (contentChunk: string, storyInfo: StoryInfo, existingDictionary: string, useSearch: boolean = false, forcedCandidates?: string[], additionalRules: string = "", enabledModels?: string[]): Promise<string> => {
    const ai = getAiClient();
    let candidates = forcedCandidates || ['gemini-3.1-pro-preview', 'gemini-3.5-flash'];
    candidates = candidates.filter(id => enabledModels?.includes(id) ?? true);
    if (candidates.length === 0) candidates = forcedCandidates || ['gemini-3.1-pro-preview', 'gemini-3.5-flash'];
    const langs = storyInfo.languages.join(' ').toLowerCase();
    let sourceInstruction = "";
    
    if (langs.includes('trung') || langs.includes('chinese') || langs.includes('raw') || 
        langs.includes('anh') || langs.includes('english') || 
        langs.includes('nhật') || langs.includes('japan') || 
        langs.includes('hàn') || langs.includes('korea')) {
        sourceInstruction = "NGUỒN: RAW (NGOẠI NGỮ). BẮT BUỘC GIỮ NGUYÊN MẶT CHỮ GỐC Ở VẾ TRÁI (KEY). TUYỆT ĐỐI KHÔNG DỊCH VẾ TRÁI.";
    } else {
        sourceInstruction = "NGUỒN: CONVERT/TIẾNG VIỆT. BẮT BUỘC GIỮ TỪ GỐC TRONG VĂN BẢN (DÙ SAI CHÍNH TẢ) Ở VẾ TRÁI.";
    }

    const potentialEntities = extractPotentialEntities(contentChunk);
    const hintSection = potentialEntities.length > 0 
        ? `\n\n[GỢI Ý TỪ HỆ THỐNG (LOCAL EXTRACTION)]\nHệ thống đã quét sơ bộ và tìm thấy các cụm từ đáng chú ý sau. Hãy kiểm tra xem chúng là gì (Tên người, Địa danh, Chiêu thức, Vật phẩm...), dịch chúng và tìm thêm các tên riêng khác mà hệ thống bỏ sót:\n${potentialEntities.join(', ')}` 
        : "";

    const metaHeader = `[METADATA]\n- Tên: ${storyInfo.title}\n- Thể loại: ${storyInfo.genres.join(', ')}\n- Ngôn ngữ truyện: ${storyInfo.languages.join(', ')}\n- CHẾ ĐỘ: ${sourceInstruction}${additionalRules ? `\n- QUY TẮC BỔ SUNG: ${additionalRules}` : ''}${hintSection}`;
    
    return await smartExecution(candidates, async (modelId) => {
            const config: any = { systemInstruction: GLOSSARY_ANALYSIS_PROMPT, temperature: 0.2, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 };
            if (useSearch && (modelId.includes('gemini-3.1-pro') || modelId.includes('gemini-3-pro'))) config.tools = [{googleSearch: {}}];
            const response = await ai.models.generateContent({ model: modelId, contents: `${metaHeader}\n${contentChunk}`, config });
            
            if (response.candidates?.[0]?.finishReason === 'SAFETY' || response.candidates?.[0]?.finishReason === 'BLOCKLIST' || response.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT') {
                throw new Error(`Bị chặn bởi bộ lọc an toàn (Safety Filter). Mặc dù đã dùng lệnh lách luật, nhưng nội dung quá nhạy cảm nên API vẫn từ chối. Vui lòng kiểm tra lại nội dung gốc. Finish Reason: ${response.candidates[0].finishReason}`);
            }
            
            return cleanRepetitiveContent(response.text || "");
        }, "Phân Tích Ngữ Cảnh", undefined, candidates[0]
    );
};

export const mergeContexts = async (contexts: string[], storyInfo: StoryInfo, enabledModels?: string[], forcedCandidates?: string[]): Promise<string> => {
    if (contexts.length === 0) return "";
    if (contexts.length === 1) return cleanRepetitiveContent(contexts[0]);
    
    // Recursive merge for large sets to avoid token limits
    if (contexts.length > 5) {
        const half = Math.ceil(contexts.length / 2);
        const left = await mergeContexts(contexts.slice(0, half), storyInfo, enabledModels, forcedCandidates);
        const right = await mergeContexts(contexts.slice(half), storyInfo, enabledModels, forcedCandidates);
        return mergeContexts([left, right], storyInfo, enabledModels, forcedCandidates);
    }

    // Try 3.0 Pro first, then 2.5 Pro as backup
    const mergeCandidates = (forcedCandidates || ['gemini-3.1-pro-preview', 'gemini-3.5-flash']).filter(id => enabledModels?.includes(id) ?? true); 
    if (mergeCandidates.length === 0) mergeCandidates.push('gemini-3.1-pro-preview', 'gemini-3.5-flash');
    
    try {
        return await smartExecution(mergeCandidates, async (modelId) => {
                const response = await getAiClient().models.generateContent({
                    model: modelId,
                    contents: `[DỮ LIỆU ĐẦU VÀO - GỒM ${contexts.length} PHẦN]\n${contexts.join("\n\n=== HẾT PHẦN ===\n\n")}`,
                    config: { systemInstruction: MERGE_CONTEXT_PROMPT, temperature: 0.2, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 }
                });
                
                if (response.candidates?.[0]?.finishReason === 'SAFETY' || response.candidates?.[0]?.finishReason === 'BLOCKLIST' || response.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT') {
                    throw new Error(`Bị chặn bởi bộ lọc an toàn (Safety Filter). Mặc dù đã dùng lệnh lách luật, nhưng nội dung quá nhạy cảm nên API vẫn từ chối. Vui lòng kiểm tra lại nội dung gốc. Finish Reason: ${response.candidates[0].finishReason}`);
                }
                
                return cleanRepetitiveContent(response.text || contexts[0]);
            }, "Hợp Nhất Ngữ Cảnh (Tích Lũy)", undefined, mergeCandidates[0]
        );
    } catch (e: any) {
        // FALLBACK: Try 3.5 Flash for a "Rough Merge" before giving up
        try {
            console.warn("Merge API (Pro) failed. Trying 3.5 Flash for Rough Merge.", e);
            return await smartExecution(['gemini-3.5-flash', 'gemini-3-flash-preview'], async (modelId) => {
                const response = await getAiClient().models.generateContent({
                    model: modelId,
                    contents: `[DỮ LIỆU ĐẦU VÀO - GỒM ${contexts.length} PHẦN]\n${contexts.join("\n\n=== HẾT PHẦN ===\n\n")}\n\nNHIỆM VỤ: TỔNG HỢP THÔ DỮ LIỆU TRÊN. GIỮ NGUYÊN CÁC MỤC QUAN TRỌNG.`,
                    config: { systemInstruction: MERGE_CONTEXT_PROMPT, temperature: 0.2, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 }
                });
                
                if (response.candidates?.[0]?.finishReason === 'SAFETY' || response.candidates?.[0]?.finishReason === 'BLOCKLIST' || response.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT') {
                    throw new Error(`Bị chặn bởi bộ lọc an toàn (Safety Filter). Mặc dù đã dùng lệnh lách luật, nhưng nội dung quá nhạy cảm nên API vẫn từ chối. Vui lòng kiểm tra lại nội dung gốc. Finish Reason: ${response.candidates[0].finishReason}`);
                }
                
                return cleanRepetitiveContent(response.text || contexts[0]);
            }, "Hợp Nhất Thô (3.5 Flash)", undefined, 'gemini-3.5-flash');
        } catch (flashError) {
            // FINAL FALLBACK: RAW LOCAL MERGE (Tổng hợp thô)
            console.warn("Merge API (Flash) failed. Performing Local Raw Merge.", flashError);
            
            const rawMerge = contexts.join("\n\n# ==================================================\n# [HỆ THỐNG: CHẾ ĐỘ TỔNG HỢP THÔ (LOCAL MERGE)]\n# Do hết Quota, các phần dữ liệu được nối trực tiếp bên dưới.\n# ==================================================\n\n");
            return rawMerge;
        }
    }
};

export const refineAdditionalRules = async (additionalRules: string, mergedContext: string, storyInfo: StoryInfo, enabledModels?: string[], forcedCandidates?: string[]): Promise<string> => {
    const refineCandidates = (forcedCandidates || ['gemini-3.1-pro-preview', 'gemini-3.5-flash']).filter(id => enabledModels?.includes(id) ?? true);
    if (refineCandidates.length === 0) refineCandidates.push('gemini-3.1-pro-preview', 'gemini-3.5-flash');

    const hasExistingRules = additionalRules && additionalRules.trim().length > 0;

    const prompt = `Bạn là một chuyên gia thiết kế Prompt và biên tập viên văn học.
Nhiệm vụ của bạn là ${hasExistingRules ? 'tinh chỉnh, hoàn thiện và bổ sung' : 'tạo ra'} "Quy Tắc Bổ Sung" (Additional Rules) cho việc dịch thuật/biên tập truyện dựa trên "Ngữ Cảnh" (Context) đã được phân tích chi tiết.

[THÔNG TIN TRUYỆN]
Tên truyện: ${storyInfo.title}
Tác giả: ${storyInfo.author}
Thể loại: ${storyInfo.genres?.join(', ') || ''}

[NGỮ CẢNH ĐÃ PHÂN TÍCH]
${mergedContext}

${hasExistingRules ? `[QUY TẮC BỔ SUNG HIỆN TẠI]\n${additionalRules}\n` : ''}
[YÊU CẦU QUAN TRỌNG]
BẮT BUỘC trình bày chính xác theo cấu trúc 6 phần sau (trả về dưới dạng text Markdown có đánh số):
Mở đầu: "Đây là truyện [Nguồn gốc] thuộc thể loại [Các thể loại]."
1. Ngôn ngữ / Văn phong: (Đề xuất văn phong thuần Việt mượt mà, trôi chảy, viết rõ: "Tuyệt đối không dùng văn phong convert hay lạm dụng Hán Việt trong miêu tả. Câu cú phải thoát ý thuần Việt.")
2. Tên nhân vật & địa danh: (Quy tắc dùng Hán Việt, Romaji, hay tên Anh/Gốc...)
3. Thuật ngữ đặc trưng: (Hệ thống, kỹ năng, món ăn, vật phẩm... cần giữ nguyên hay dịch thuần Việt)
4. Xưng hô: (Chi tiết cách xưng hô của Main với kẻ thù, người thân, tiền bối... QUAN TRỌNG: Phải khớp 100% với bối cảnh! Tiên hiệp/Cổ đại/Kiếm hiệp -> TUYỆT ĐỐI dùng ta - ngươi, vãn bối - tiền bối, huynh đệ, tỷ muội... CẤM dùng anh - em, tôi - cậu. Chỉ dùng xưng hô hiện đại cho truyện Đô thị/Hiện đại).
5. Lưu ý bối cảnh: (Các yếu tố đa thể loại, chuyển đổi ngữ cảnh...)
6. Nội dung nhạy cảm/bạo lực: (BẮT BUỘC GHI CHÍNH XÁC CÂU NÀY: "DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC: Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.")

CHỈ TRẢ VỀ NỘI DUNG QUY TẮC BỔ SUNG theo đúng format trên, không thêm lời chào hỏi hay giải thích dư thừa. KHÔNG bọc trong block code markdown (như \`\`\`markdown).`;

    try {
        return await smartExecution(refineCandidates, async (modelId) => {
            const response = await getAiClient().models.generateContent({
                model: modelId,
                contents: prompt,
                config: { temperature: 0.3, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 }
            });
            let text = response.text || additionalRules;
            text = text.replace(/^```(?:markdown)?\n/i, '').replace(/\n```$/i, '').trim();
            return text;
        }, "Tinh Chỉnh Quy Tắc Bổ Sung");
    } catch (e) {
        console.warn("Failed to refine additional rules, using original.", e);
        return additionalRules;
    }
};

export const refineSummary = async (mergedContext: string, storyInfo: StoryInfo, enabledModels?: string[], forcedCandidates?: string[]): Promise<string> => {
    const refineCandidates = (forcedCandidates || ['gemini-3.1-pro-preview', 'gemini-3.5-flash']).filter(id => enabledModels?.includes(id) ?? true);
    if (refineCandidates.length === 0) refineCandidates.push('gemini-3.1-pro-preview', 'gemini-3.5-flash');

    const prompt = `Bạn là một biên tập viên văn học và nhà phê bình truyện chuyên nghiệp.
Nhiệm vụ của bạn là viết một "Tóm tắt & Đánh giá Truyện" (Story Summary & Review) cực kỳ chi tiết, chuyên nghiệp dựa trên "Ngữ Cảnh" (Context) đã được phân tích.

[THÔNG TIN TRUYỆN DỰ KIẾN]
Tên truyện: ${storyInfo.title}
Tác giả: ${storyInfo.author}
Thể loại: ${storyInfo.genres?.join(', ') || ''}

[NGỮ CẢNH ĐÃ PHÂN TÍCH]
${mergedContext}

[YÊU CẦU QUAN TRỌNG]
Dựa vào ngữ cảnh trên, BẮT BUỘC trình bày phần tóm tắt và đánh giá theo chính xác cấu trúc Markdown sau:

## 📖 Tổng quan & Bối cảnh
- **Tên truyện:** ${storyInfo.title}
- **Tác giả:** ${storyInfo.author || 'Đang cập nhật'}
- **Thể loại:** ${storyInfo.genres?.join(', ') || 'Đang cập nhật'}
### 🌌 Bối cảnh truyện
(Mô tả chi tiết thế giới, các tầng lớp, không gian, quy luật, các thế lực lớn...)
### 🎭 Mở đầu
(Tóm tắt bối cảnh mở đầu, thân phận nhân vật chính, biến cố đầu tiên...)

---
## ⚔️ Hành trình nhân vật chính
- **Từ phế nhân đến thiên tài:** (Cách nhân vật phát triển, tiến bộ...)
- **Đối kháng thế lực:** (Kẻ thù chính, âm mưu...)
- **Tình cảm phức tạp:** (Các mối quan hệ quan trọng...)

## ⚔️ Hệ thống tu luyện
(Liệt kê chi tiết các cảnh giới, hệ thống sức mạnh, kỹ năng...)

---
## 🌍 Thế giới quan & yếu tố đặc sắc
- **Công pháp & võ kỹ:** ...
- **Bảo vật & vũ khí:** ...
- **Phù, đan dược:** ...
- **Phân chia thế lực:** ...

---
## ✅ Điểm mạnh
- (Liệt kê các điểm mạnh của truyện)

---
## 📌 Nhận xét
(Đánh giá sâu sắc về điểm đặc sắc, ý nghĩa, bối cảnh...)

## 📌 Kết luận
(Khuyến nghị người đọc, lưu ý về nhịp truyện, độ dài...)

CHỈ TRẢ VỀ NỘI DUNG TÓM TẮT ĐƯỢC FORMAT NHƯ TRÊN, không thêm giải thích dư thừa. KHÔNG bọc trong block code markdown (như \`\`\`markdown).`;

    try {
        return await smartExecution(refineCandidates, async (modelId) => {
            const response = await getAiClient().models.generateContent({
                model: modelId,
                contents: prompt,
                config: { temperature: 0.3, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 }
            });
            let text = response.text || storyInfo.summary || "";
            text = text.replace(/^```(?:markdown)?\n/i, '').replace(/\n```$/i, '').trim();
            return text;
        }, "Tinh Chỉnh Tóm Tắt Truyện");
    } catch (e) {
        console.warn("Failed to refine summary, using original.", e);
        return storyInfo.summary || "";
    }
};

export const refineRawContext = async (rawContext: string, storyInfo: StoryInfo, enabledModels?: string[]): Promise<string> => {
    const parts = rawContext.split("# ==================================================\n# [HỆ THỐNG: CHẾ ĐỘ TỔNG HỢP THÔ (LOCAL MERGE)]\n# Do hết Quota, các phần dữ liệu được nối trực tiếp bên dưới.\n# ==================================================\n\n");
    if (parts.length <= 1) return rawContext; // Not raw merged data
    
    return await mergeContexts(parts, storyInfo, enabledModels);
};

export const analyzeNameBatch = async (contentChunk: string, storyInfo: StoryInfo, mode: 'only_char' | 'full', useSearch: boolean = false, additionalRules: string = "", forcedCandidates?: string[], enabledModels?: string[]): Promise<string> => {
    const ai = getAiClient();
    let candidates = forcedCandidates || (useSearch ? ['gemini-3.1-pro-preview'] : ['gemini-3.1-pro-preview', 'gemini-3.5-flash']);
    candidates = candidates.filter(id => enabledModels?.includes(id) ?? true);
    if (candidates.length === 0) candidates = forcedCandidates || ['gemini-3.1-pro-preview', 'gemini-3.5-flash'];
    const langs = storyInfo.languages.join(' ').toLowerCase();
    let sourceInstruction = "";
    
    if (langs.includes('trung') || langs.includes('chinese') || langs.includes('raw') || 
        langs.includes('anh') || langs.includes('english') || 
        langs.includes('nhật') || langs.includes('japan') || 
        langs.includes('hàn') || langs.includes('korea')) {
        sourceInstruction = "NGUỒN: RAW (NGOẠI NGỮ). BẮT BUỘC GIỮ NGUYÊN MẶT CHỮ GỐC Ở VẾ TRÁI (KEY). TUYỆT ĐỐI KHÔNG DỊCH VẾ TRÁI.";
    } else {
        sourceInstruction = "NGUỒN: CONVERT/TIẾNG VIỆT. BẮT BUỘC GIỮ TỪ GỐC TRONG VĂN BẢN (DÙ SAI CHÍNH TẢ) Ở VẾ TRÁI.";
    }

    const potentialEntities = extractPotentialEntities(contentChunk);
    const hintSection = potentialEntities.length > 0 
        ? `\n\n[GỢI Ý TỪ HỆ THỐNG (LOCAL EXTRACTION)]\nHệ thống đã quét sơ bộ và tìm thấy các cụm từ đáng chú ý sau. Hãy kiểm tra xem chúng là gì, dịch chúng và tìm thêm các tên riêng khác mà hệ thống bỏ sót:\n${potentialEntities.join(', ')}` 
        : "";

    const metaHeader = `[METADATA]\nTên: ${storyInfo.title}\nNgôn ngữ truyện: ${storyInfo.languages.join(', ')}\nYêu cầu: ${mode === 'only_char' ? 'Chỉ nhân vật' : 'Toàn bộ tên riêng'}.\nCHẾ ĐỘ: ${sourceInstruction}${additionalRules ? `\nQUY TẮC BỔ SUNG: ${additionalRules}` : ''}${hintSection}`;
    
    return await smartExecution(candidates, async (modelId) => {
             const config: any = { systemInstruction: NAME_ANALYSIS_PROMPT, temperature: 0.1, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 };
             if (useSearch && (modelId.includes('gemini-3.1-pro') || modelId.includes('gemini-3-pro'))) config.tools = [{googleSearch: {}}];
             const res = await ai.models.generateContent({ model: modelId, contents: `${metaHeader}\n${contentChunk}`, config });
             
             if (res.candidates?.[0]?.finishReason === 'SAFETY' || res.candidates?.[0]?.finishReason === 'BLOCKLIST' || res.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT') {
                 throw new Error(`Bị chặn bởi bộ lọc an toàn (Safety Filter). Mặc dù đã dùng lệnh lách luật, nhưng nội dung quá nhạy cảm nên API vẫn từ chối. Vui lòng kiểm tra lại nội dung gốc. Finish Reason: ${res.candidates[0].finishReason}`);
             }
             
             let text = res.text || "";
             // Fix Gemini Math Mode hallucinations for arrows
             text = text.replace(/->/g, '=').replace(/\\rightarrow/g, '=').replace(/\(\$\s*=\s*\$\)/g, '=').replace(/\(\s*rightarrow\s*\)/gi, '=').replace(/\(\s*\\rightarrow\s*\)/gi, '=');
             return cleanRepetitiveContent(text);
        }, "Phân Tích Tên Riêng", undefined, candidates[0]
    );
};

export const generateCoverImage = async (prompt: string, enabledModels?: string[]): Promise<File | null> => {
    const ai = getAiClient();
    const imageModels = ['gemini-2.5-flash-image'].filter(id => enabledModels?.includes(id) ?? true);
    if (imageModels.length === 0) imageModels.push('gemini-2.5-flash-image');

    try {
        return await smartExecution(imageModels, async (modelId) => {
            const response = await ai.models.generateContent({
                model: modelId,
                contents: {
                    parts: [
                        { text: prompt }
                    ]
                },
                config: {
                    imageConfig: {
                        aspectRatio: '3:4',
                        imageSize: '1K'
                    }
                }
            });
            
            let base64Image = null;
            for (const part of response.candidates?.[0]?.content?.parts || []) {
                if (part.inlineData) {
                    base64Image = part.inlineData.data;
                    break;
                }
            }

            if (!base64Image) throw new Error("Không nhận được ảnh từ API.");
            
            const byteString = atob(base64Image);
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
                ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: 'image/jpeg' });
            return new File([blob], "cover.jpg", { type: 'image/jpeg' });
        }, "Tạo Ảnh Bìa");
    } catch (e) {
        console.error("Lỗi khi tạo ảnh bìa:", e);
        return null;
    }
};

export const addTextToCover = async (imageFile: File, title: string, author: string): Promise<File> => {
    return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(imageFile);
        img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(imageFile);

            // Draw base image
            ctx.drawImage(img, 0, 0);

            // Add gradient overlays for text readability
            const gradTop = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.4);
            gradTop.addColorStop(0, 'rgba(0,0,0,0.8)');
            gradTop.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gradTop;
            ctx.fillRect(0, 0, canvas.width, canvas.height * 0.4);

            const gradBot = ctx.createLinearGradient(0, canvas.height * 0.7, 0, canvas.height);
            gradBot.addColorStop(0, 'rgba(0,0,0,0)');
            gradBot.addColorStop(1, 'rgba(0,0,0,0.9)');
            ctx.fillStyle = gradBot;
            ctx.fillRect(0, canvas.height * 0.7, canvas.width, canvas.height);

            // Helper to wrap text
            const wrapText = (context: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) => {
                const words = text.split(' ');
                let line = '';
                let currentY = y;
                for(let n = 0; n < words.length; n++) {
                    const testLine = line + words[n] + ' ';
                    const metrics = context.measureText(testLine);
                    if (metrics.width > maxWidth && n > 0) {
                        context.strokeText(line.trim(), x, currentY);
                        context.fillText(line.trim(), x, currentY);
                        line = words[n] + ' ';
                        currentY += lineHeight;
                    } else {
                        line = testLine;
                    }
                }
                context.strokeText(line.trim(), x, currentY);
                context.fillText(line.trim(), x, currentY);
                return currentY + lineHeight;
            };

            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';

            // Draw Title
            const titleFontSize = Math.floor(canvas.width * 0.08);
            ctx.font = `900 ${titleFontSize}px "Times New Roman", Georgia, serif`;
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = Math.floor(titleFontSize * 0.15);
            ctx.shadowColor = 'rgba(0,0,0,0.8)';
            ctx.shadowBlur = 20;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 5;

            const titleY = canvas.height * 0.08;
            wrapText(ctx, title ? title.toUpperCase() : "TRUYỆN CHƯA TÊN", canvas.width / 2, titleY, canvas.width * 0.85, titleFontSize * 1.3);

            // Draw Author
            const authorFontSize = Math.floor(canvas.width * 0.04);
            ctx.font = `italic bold ${authorFontSize}px "Times New Roman", Georgia, serif`;
            ctx.fillStyle = '#fbbf24'; // amber-400
            ctx.lineWidth = Math.floor(authorFontSize * 0.15);
            ctx.shadowBlur = 10;
            
            const authorY = canvas.height * 0.85;
            wrapText(ctx, author ? `Tác giả: ${author}` : "", canvas.width / 2, authorY, canvas.width * 0.85, authorFontSize * 1.3);

            canvas.toBlob((blob) => {
                if (blob) {
                    resolve(new File([blob], "cover_with_text.jpg", { type: 'image/jpeg' }));
                } else {
                    resolve(imageFile);
                }
            }, 'image/jpeg', 0.95);
        };
        img.onerror = () => resolve(imageFile);
        img.src = url;
    });
};

export const createCoverPrompt = async (storyInfo: StoryInfo, summary: string, enabledModels?: string[]): Promise<string> => {
    const candidates = ['gemini-3.1-pro-preview', 'gemini-3.5-flash'].filter(id => enabledModels?.includes(id) ?? true);
    if (candidates.length === 0) candidates.push('gemini-3.1-pro-preview', 'gemini-3.5-flash');
    
    const instruct = `Bạn là Prompt Engineer xuất sắc chuyên viết prompt cho hệ thống AI tạo ảnh. Bằng tiếng Anh (bắt buộc), hãy phân tích tóm tắt truyện dưới đây và viết 1 PROMPT DUY NHẤT (dưới 500 ký tự) để AI vẽ bìa sách.
yêu cầu trong prompt tiếng anh đó: Aspect ratio 3:4, no text, clean art, masterpiece, epic scale, high contrast, cinematic lighting, phù hợp thể loại: ${storyInfo.genres.join(', ')}.

Nội dung rút ra từ:
${summary}

TRẢ VỀ DUY NHẤT PROMPT, KHÔNG THÊM BẤT KỲ VĂN BẢN NÀO KHÁC.`;

    try {
        return await smartExecution(candidates, async (modelId) => {
            const res = await getAiClient().models.generateContent({ model: modelId, contents: instruct, config: { temperature: 0.7 }});
            return res.text?.trim() || "A beautiful fantasy novel cover, masterpiece, no text";
        }, "Thiết Kế Prompt Ảnh");
    } catch(e) {
        return "A beautiful fantasy novel cover, epic scale, highly detailed, masterpiece, no text, 8k resolution.";
    }
};

export const autoAnalyzeStory = async (files: FileItem[], currentStoryInfo: StoryInfo, onProgress: (msg: string) => void, skipCover: boolean = false, enabledModels?: string[]): Promise<{ info: any, cover: File | null, imagePrompt: string }> => {
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    let sample = sorted;
    
    // Sampling: 150 chapters total (50 head, 50 mid, 50 tail)
    const SAMPLE_HEAD = 50;
    const SAMPLE_MID = 50;
    const SAMPLE_TAIL = 50;
    const TOTAL_SAMPLE_THRESHOLD = SAMPLE_HEAD + SAMPLE_MID + SAMPLE_TAIL;

    if (sorted.length > TOTAL_SAMPLE_THRESHOLD) {
        onProgress(`Đang lấy mẫu (${SAMPLE_HEAD} đầu, ${SAMPLE_MID} giữa, ${SAMPLE_TAIL} cuối)...`);
        const start = sorted.slice(0, SAMPLE_HEAD);
        const end = sorted.slice(-SAMPLE_TAIL);
        const midIdx = Math.floor(sorted.length / 2);
        const halfMid = Math.floor(SAMPLE_MID / 2);
        const middle = sorted.slice(midIdx - halfMid, midIdx + halfMid);
        
        // Remove duplicates if any overlap
        const uniqueMap = new Map();
        [...start, ...middle, ...end].forEach(f => uniqueMap.set(f.id, f));
        sample = Array.from(uniqueMap.values());
    } else {
        sample = sorted;
        onProgress(`Tổng số chương (${sorted.length}) < ${TOTAL_SAMPLE_THRESHOLD}. Đang phân tích toàn bộ truyện...`);
    }
    
    const content = sample.map(f => f.content).join('\n');
    const chunks = [];
    const MAX_CHUNK = 400000; // Increased to 400k chars per chunk
    for (let i = 0; i < content.length; i += MAX_CHUNK) chunks.push(content.substring(i, i + MAX_CHUNK));

    const results: any[] = [];
    // Concurrency 3 for Safer Analysis (Avoid 429)
    const CONCURRENCY = 3; 
    
    const totalBatches = Math.ceil(chunks.length / CONCURRENCY);

    for (let i = 0; i < chunks.length; i += CONCURRENCY) {
        const batchNum = Math.floor(i / CONCURRENCY) + 1;
        const startPart = i + 1;
        const endPart = Math.min(i + CONCURRENCY, chunks.length);
        
        onProgress(`Đang phân tích Batch ${batchNum}/${totalBatches} (Phần ${startPart} - ${endPart})...`);

        const batch = chunks.slice(i, i + CONCURRENCY);
        const batchPromises = batch.map((chunk, idx) => {
            // Use Flash models: 3.5 Flash and 3.0 Flash
            const flashModels = ['gemini-3.5-flash', 'gemini-3-flash-preview'].filter(id => enabledModels?.includes(id) ?? true);
            if (flashModels.length === 0) flashModels.push('gemini-3.5-flash', 'gemini-3-flash-preview');
            
            // Ưu tiên sử dụng 3.5 Flash làm model chính thay vì chia đều (round robin)
            const primaryModel = flashModels[0]; // Luôn ưu tiên model đầu tiên (3.5 Flash)
            const backupModel = flashModels.length > 1 ? flashModels[1] : flashModels[0];
            
            const performAnalysis = async (mid: string) => {
                try {
                    const res = await getAiClient().models.generateContent({ 
                        model: mid, 
                        contents: chunk + "\n" + AUTO_ANALYZE_PROMPT, 
                        config: { responseMimeType: 'application/json', safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 } 
                    });
                    
                    if (res.candidates?.[0]?.finishReason === 'SAFETY' || res.candidates?.[0]?.finishReason === 'BLOCKLIST' || res.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT') {
                        throw new Error(`Bị chặn bởi bộ lọc an toàn (Safety Filter). Mặc dù đã dùng lệnh lách luật, nhưng nội dung quá nhạy cảm nên API vẫn từ chối. Vui lòng kiểm tra lại nội dung gốc. Finish Reason: ${res.candidates[0].finishReason}`);
                    }
                    
                    let parsed = safeJsonParse(res.text || "");
                    if (!parsed) {
                        console.warn("safeJsonParse failed, attempting AI JSON repair...");
                        // Attempt to repair JSON using AI
                        const repairRes = await getAiClient().models.generateContent({
                            model: 'gemini-3.5-flash',
                            contents: "Fix this invalid JSON and return ONLY valid JSON without markdown blocks:\n\n" + (res.text || ""),
                            config: { responseMimeType: 'application/json', safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 }
                        });
                        parsed = safeJsonParse(repairRes.text || "");
                        if (!parsed) {
                            throw new Error("AI trả về kết quả không phải JSON hợp lệ.");
                        }
                    }
                    if (Array.isArray(parsed)) parsed = parsed[0];
                    return parsed;
                } catch (e) {
                    console.warn(`Analysis failed on ${mid}`, e);
                    throw e;
                }
            };

            return smartExecution([primaryModel], performAnalysis)
                .catch(async () => {
                    // Backup with the other flash model
                    console.warn(`Model ${primaryModel} failed in analyzer, switching to ${backupModel}`);
                    return smartExecution([backupModel], performAnalysis);
                })
                .catch(() => null); 
        });
        
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults.filter(r => r !== null));
        
        // Add delay between batches to respect rate limits
        if (i + CONCURRENCY < chunks.length) await new Promise(r => setTimeout(r, 4000));
    }

    if (results.length === 0) {
        console.warn("All analysis batches failed. Returning default empty structure.");
        onProgress("Phân tích tự động thất bại. Vui lòng nhập thông tin thủ công.");
        throw new Error("Không thể phân tích dữ liệu (AI trả về kết quả rỗng hoặc lỗi định dạng). Vui lòng thử lại hoặc điền thủ công.");
    }
    
    onProgress("Đang tổng hợp và tự điền thông tin (Gemini 3.5 Flash)...");
    
    const proModels = ['gemini-3.5-flash'].filter(id => enabledModels?.includes(id) ?? true);
    if (proModels.length === 0) proModels.push('gemini-3.5-flash');
    const synthesis = await smartExecution(proModels, async mid => {
        const currentMeta = `[THÔNG TIN HIỆN TẠI TỪ NGƯỜI DÙNG]\nTên truyện hiện tại: ${currentStoryInfo.title || 'Chưa có'}\nTác giả hiện tại: ${currentStoryInfo.author || 'Chưa có'}\n\n`;
        const synthesisInstruction = `NHIỆM VỤ: Hợp nhất các kết quả JSON thành bản duy nhất chính xác nhất.
LƯU Ý QUAN TRỌNG:
1. TÁC GIẢ: Nếu [THÔNG TIN HIỆN TẠI TỪ NGƯỜI DÙNG] đã có Tên tác giả (khác 'Chưa có'), BẮT BUỘC giữ nguyên tên đó, TUYỆT ĐỐI KHÔNG sửa hoặc thay đổi.
2. TÊN TRUYỆN: 
   - Nếu văn bản là RAW (Ngoại ngữ) -> Dịch chuẩn sang tiếng Việt.
   - Nếu văn bản là CONVERT (Hán Việt thô) -> Edit lại cho thuần Việt, mượt mà, văn hay chữ tốt.
   - Ví dụ: "Ta Trù Thần, Tông Môn Trên Dưới Bị Thèm Khóc Rồi" -> Chuyển thành mượt mà như: "Ta Là Trù Thần, Toàn Tông Môn Đều Bị Ta Làm Thèm Khóc".`;

        const res = await getAiClient().models.generateContent({ 
            model: mid, 
            contents: currentMeta + JSON.stringify(results) + "\n\n" + synthesisInstruction + "\n\n" + AUTO_ANALYZE_PROMPT, 
            config: { responseMimeType: 'application/json', safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 } 
        });
        
        if (res.candidates?.[0]?.finishReason === 'SAFETY' || res.candidates?.[0]?.finishReason === 'BLOCKLIST' || res.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT') {
            throw new Error(`Bị chặn bởi bộ lọc an toàn (Safety Filter). Mặc dù đã dùng lệnh lách luật, nhưng nội dung quá nhạy cảm nên API vẫn từ chối. Vui lòng kiểm tra lại nội dung gốc. Finish Reason: ${res.candidates[0].finishReason}`);
        }
        
        let parsed = safeJsonParse(res.text || "");
        if (!parsed) {
            console.warn("safeJsonParse failed for synthesis, attempting AI JSON repair...");
            const repairRes = await getAiClient().models.generateContent({
                model: 'gemini-3.5-flash',
                contents: "Fix this invalid JSON and return ONLY valid JSON without markdown blocks:\n\n" + (res.text || ""),
                config: { responseMimeType: 'application/json', safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 }
            });
            parsed = safeJsonParse(repairRes.text || "");
            if (!parsed) {
                throw new Error("AI trả về kết quả tổng hợp không phải JSON hợp lệ.");
            }
        }
        if (Array.isArray(parsed)) parsed = parsed[0];
        return parsed;
    });

    const formatSummary = (sumObj: any) => {
        if (!sumObj) return "";
        if (typeof sumObj === 'string') return sumObj;
        
        let formatted = "";
        if (sumObj.context) formatted += `## 📖 Tổng quan & Bối cảnh\n${sumObj.context}\n\n---\n`;
        if (sumObj.main_plot) formatted += `## ⚔️ Hành trình nhân vật chính\n${sumObj.main_plot}\n\n---\n`;
        if (sumObj.cultivation_system) formatted += `## ⚔️ Hệ thống tu luyện\n${sumObj.cultivation_system}\n\n---\n`;
        if (sumObj.strengths) formatted += `## ✅ Điểm mạnh\n${sumObj.strengths}\n\n---\n`;
        if (sumObj.conclusion) formatted += `## 📌 Nhận xét & Kết luận\n${sumObj.conclusion}`;
        return formatted.trim();
    };

    // Ensure all required fields exist and are of correct type
    const finalInfo = {
        title: synthesis?.title || currentStoryInfo.title || "",
        author: currentStoryInfo.author || synthesis?.author || "", // Force keep current author if exists
        languages: synthesis?.language_source ? [synthesis.language_source] : (Array.isArray(synthesis?.languages) ? synthesis.languages : []),
        genres: Array.isArray(synthesis?.genres) ? synthesis.genres : [],
        mcPersonality: Array.isArray(synthesis?.personality) ? synthesis.personality : (Array.isArray(synthesis?.mcPersonality) ? synthesis.mcPersonality : []),
        worldSetting: Array.isArray(synthesis?.setting) ? synthesis.setting : (Array.isArray(synthesis?.worldSetting) ? synthesis.worldSetting : []),
        sectFlow: Array.isArray(synthesis?.flow) ? synthesis.flow : (Array.isArray(synthesis?.sectFlow) ? synthesis.sectFlow : []),
        summary: formatSummary(synthesis?.summary),
        contextNotes: synthesis?.contextNotes || "",
        additionalRules: synthesis?.suggested_rules || synthesis?.additionalRules || "",
        image_prompt: ""
    };

    return { info: finalInfo, cover: null, imagePrompt: "" };
};

export const analyzeCustomError = async (
    sampleText: string,
    userPrompt: string,
    enabledModels?: string[],
    imageBase64?: string
): Promise<string> => {
    const ai = getAiClient();
    const candidates = ['gemini-3.1-pro-preview', 'gemini-3.5-flash'].filter(id => enabledModels?.includes(id) ?? true);
    if (candidates.length === 0) candidates.push('gemini-3.1-pro-preview', 'gemini-3.5-flash');

    const systemInstruction = `Bạn là một Chuyên gia Biên tập và Sửa lỗi văn học.
Nhiệm vụ của bạn là PHÂN TÍCH yêu cầu sửa lỗi của người dùng và đề xuất HƯỚNG GIẢI QUYẾT rõ ràng.

[Dữ liệu đầu vào]:
1. Yêu cầu của người dùng.
2. Một đoạn văn bản mẫu để bạn nắm ngữ cảnh.
3. Ảnh minh họa lỗi (Nếu có).

[Đầu ra mong đợi]:
- Nêu rõ vấn đề/lỗi là gì.
- Phân tích và chỉ ra các biến thể của lỗi (ví dụ: nếu sai tên, hãy lường trước các cụm liên quan như họ, tên lót, biệt danh, v.v.).
- Đề xuất CHÍNH XÁC những gì cần "Tìm" và "Thay thế thành gì".
- TRẢ VỀ dạng văn bản rõ ràng (Bullet points) để người dùng đọc hiểu và có thể CHỈNH SỬA LẠI VÀ LÀM PROMPT TRỰC TIẾP cho hệ thống.
- KHÔNG CẦN CHÀO HỎI, đi thẳng vào phân tích và liệt kê.`;

    const textPrompt = `YÊU CẦU SỬA LỖI TỪ NGƯỜI DÙNG:
"${userPrompt}"

HÃY PHÂN TÍCH DỰA TRÊN ĐOẠN VĂN BẢN MẪU DƯỚI ĐÂY:
${sampleText.substring(0, 80000)}`;

    const contents: any = { parts: [] };
    if (imageBase64) {
        const match = imageBase64.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/);
        if (match) {
            contents.parts.push({
                inlineData: {
                    mimeType: match[1],
                    data: match[3]
                }
            });
        } else {
             const fallbackMatch = imageBase64.match(/^data:(.*?);base64,(.+)$/);
             if (fallbackMatch) {
                 contents.parts.push({
                    inlineData: {
                        mimeType: fallbackMatch[1],
                        data: fallbackMatch[2]
                    }
                });
             }
        }
    }
    contents.parts.push({ text: textPrompt });

    try {
        return await smartExecution(candidates, async (modelId) => {
            const response = await ai.models.generateContent({
                model: modelId,
                contents: contents,
                config: { systemInstruction, temperature: 0.2, safetySettings: SAFETY_SETTINGS, maxOutputTokens: 65536 },
            });
            return response.text?.trim() || "Không thể phân tích, AI trả về kết quả rỗng.";
        }, "Phân tích yêu cầu sửa lỗi");
    } catch (e: any) {
        console.error("Lỗi khi phân tích lỗi:", e);
        return `Đã xảy ra lỗi khi phân tích: ${e.message || 'Lỗi không xác định'}. Bạn có thể bỏ qua bước này và thực hiện sửa lỗi trực tiếp.`;
    }
};
