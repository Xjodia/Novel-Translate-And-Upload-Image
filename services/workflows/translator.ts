
import { getAiClient, smartExecution, SAFETY_SETTINGS } from '../api/gemini';
import { MODEL_CONFIGS, TIER_MODELS, REPAIR_CONFIG } from '../../constants';
import { StoryInfo, TranslationTier, RatioLimits } from '../../types';
import { optimizeDictionary, optimizeContext, findLinesWithForeignChars, mergeFixedLines, formatBookStyle, LineContext, BATCH_MISSING_TAG_WARNING, fixMergedTitle, createBatchFingerprints, validateBatch, validateTranslationIntegrity } from '../../src/utils/text';
import { getPronounRules } from '../../prompts';

export interface GlobalRepairEntry { fileId: string; lineIndex: number; originalLine: string; }

export const getEffectiveModelsForTier = (
    tier: TranslationTier, 
    taskType: 'translate' | 'auto_fix' | 'smart_fix',
    enabledModels: string[] = MODEL_CONFIGS.map(m => m.id)
): string[] => {
    // Utility to strictly filter enabled models to prevent calling disabled ones.
    const filterModels = (models: string[]) => models.filter(id => enabledModels.includes(id) || enabledModels.length === 0);

    // RULE 1: Smart Fix Button always uses Pro Models (Explicit user request), except in Lite tier
    if (taskType === 'smart_fix') {
        if (tier === 'lite') {
            const models = filterModels(['gemini-3.1-flash-lite']);
            return models.length > 0 ? models : ['gemini-3.1-flash-lite'];
        }
        const models = filterModels(['gemini-3.1-pro-preview']);
        return models.length > 0 ? models : ['gemini-3.1-pro-preview'];
    }

    // RULE 1.5: Lite Tier
    // - Translate: 3.1 Flash Lite
    // - Auto Fix: 3.1 Flash Lite
    if (tier === 'lite') {
        const models = filterModels(['gemini-3.1-flash-lite']);
        return models.length > 0 ? models : ['gemini-3.1-flash-lite'];
    }

    // RULE 2: Pro Tier
    // - Translate: 3.1 Pro
    // - Auto Fix: 3.5 Flash
    if (tier === 'pro') {
        if (taskType === 'translate') {
            const models = filterModels(['gemini-3.1-pro-preview']);
            return models.length > 0 ? models : ['gemini-3.1-pro-preview'];
        } else {
            const models = filterModels(['gemini-3.5-flash']);
            return models.length > 0 ? models : ['gemini-3.5-flash'];
        }
    }

    // RULE 3: Normal Tier
    // - Translate: 3.1 Pro and 3.5 Flash
    // - Auto Fix: 3.0 Flash > 3.1 Flash Lite
    if (tier === 'normal') {
        if (taskType === 'translate') {
            const models = filterModels(['gemini-3.1-pro-preview', 'gemini-3.5-flash']);
            return models.length > 0 ? models : ['gemini-3.1-pro-preview', 'gemini-3.5-flash'];
        } else {
            const models = filterModels(['gemini-3-flash-preview', 'gemini-3.1-flash-lite']);
            return models.length > 0 ? models : ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'];
        }
    }

    // RULE 4: Full Tier
    // - Translate: 3.1 Pro, 3.5 Flash, 3.0 Flash
    // - Auto Fix: 3.0 Flash > 3.1 Flash Lite
    if (tier === 'full') {
        if (taskType === 'translate') {
            const models = filterModels(['gemini-3.1-pro-preview', 'gemini-3.5-flash', 'gemini-3-flash-preview']);
            return models.length > 0 ? models : ['gemini-3.1-pro-preview', 'gemini-3.5-flash', 'gemini-3-flash-preview'];
        } else {
            const models = filterModels(['gemini-3-flash-preview', 'gemini-3.1-flash-lite']);
            return models.length > 0 ? models : ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'];
        }
    }

    // RULE 5: Flash Tier
    // - Translate: 3.5 Flash, 3.0 Flash
    // - Auto Fix: 3.1 Flash Lite
    if (tier === 'flash') {
        if (taskType === 'translate') {
            const models = filterModels(['gemini-3.5-flash', 'gemini-3-flash-preview']);
            return models.length > 0 ? models : ['gemini-3.5-flash', 'gemini-3-flash-preview'];
        } else {
            const models = filterModels(['gemini-3.1-flash-lite']);
            return models.length > 0 ? models : ['gemini-3.1-flash-lite'];
        }
    }
    
    return ['gemini-3.5-flash'];
};

export const repairBatch = async (entries: GlobalRepairEntry[], dictionary: string, tier: TranslationTier, context?: string, storyInfo?: StoryInfo, promptTemplate?: string, onLog?: (msg: string) => void, enabledModels?: string[], shouldAbort?: () => boolean, taskType: 'auto_fix' | 'smart_fix' = 'auto_fix'): Promise<Map<string, Map<number, string>>> => {
    if (!entries.length) return new Map();
    const instruction = `Senior Editor: Fix errors (typos, wrong pronouns, foreign chars). Return ONLY the corrected text for each ID. Format: ID_X: Corrected text. DO NOT include meta tags like [Fixed]. Story: ${storyInfo?.title}.`;
    
    const genreRules = storyInfo ? getPronounRules(storyInfo.genres, storyInfo.worldSetting || []) : ""; 
    const prompt = `[DICT]\n${dictionary}\n[ROLES]\n${storyInfo?.contextNotes?.substring(0,2000)}\n[RULES & PRONOUNS (MANDATORY)]\n${genreRules}\n[LINES]\n${entries.map((e,i) => `ID_${i}: ${e.originalLine}`).join('\n')}`;
    const candidates = getEffectiveModelsForTier(tier, taskType, enabledModels);
    const isPro = candidates.some(id => TIER_MODELS.PRO_POOL.includes(id));
    const fixModelLabel = isPro ? "Pro" : "Flash";
    
    return await smartExecution(candidates, async mid => {
        const ai = getAiClient();
        let timeoutId: NodeJS.Timeout | undefined;
        const connectionTimeout = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error('CONNECTION_TIMEOUT')), 900000); // 900s timeout for full generation
        });
        try {
            if (shouldAbort && shouldAbort()) throw new Error('ABORTED');
            const resPromise = ai.models.generateContent({ model: mid, contents: prompt, config: { systemInstruction: instruction, temperature: 0.1, maxOutputTokens: 65536, safetySettings: SAFETY_SETTINGS } });
            const res = await Promise.race([resPromise, connectionTimeout]) as any;
            if (timeoutId) clearTimeout(timeoutId);
            
            const map = new Map<string, Map<number, string>>();
            res.text?.split('\n').forEach((l: string) => {
                const m = l.match(/^(?:\*\*)?ID_(\d+)(?:\*\*)?\s*[:.-]\s*(.*)$/i);
                if (m) {
                    const entry = entries[parseInt(m[1])];
                    if (entry) {
                        if (!map.has(entry.fileId)) map.set(entry.fileId, new Map());
                        let cleanedText = m[2].trim();
                        cleanedText = cleanedText.replace(/^\[(Fixed|Corrected|Sửa|Done)\]\s*[:.-]?\s*/i, '');
                        cleanedText = cleanedText.replace(/^Fixed:\s*/i, '');
                        map.get(entry.fileId)?.set(entry.lineIndex, cleanedText);
                    }
                }
            });
            return map;
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
    }, `Sửa lỗi Batch (${fixModelLabel})`, onLog);
};

export const generateTitleBatch = async (
    files: { id: string, content: string, currentHeader: string, originalRawHeader?: string }[],
    storyInfo: StoryInfo,
    onLog?: (msg: string) => void,
    enabledModels?: string[],
    shouldAbort?: () => boolean
): Promise<Map<string, { title: string, linesToReplace: number }>> => {
    if (files.length === 0) return new Map();

    const instruction = `Role: Senior Fiction Editor.
Task: Standardize chapter titles for a Vietnamese novel.
Input: A list of chapter excerpts (first 1000 chars).
Output: A list of STANDARDIZED titles.

FORMATTING RULES:
1. Format MUST be one of the following:
   - Chương [Number]: [Title Case Name]
   - Ngoại chương [Number]: [Title Case Name]
   - Phụ chương [Number]: [Title Case Name]
   - Tập [Number] - Chương [Number]: [Title Case Name]
2. CRITICAL: You MUST KEEP THE EXACT ORIGINAL CHAPTER NUMBER AND PREFIX. If it uses "Volume 1 - Chapter 1:", KEEP "Tập 1 - Chương 1:". Do NOT renumber or randomly modify.
3. CRITICAL: If the CURRENT_HEADER or ORIGINAL_RAW_HEADER contains text after the chapter number, THAT TEXT IS THE ORIGINAL TITLE. Format it to Title Case and add a colon if it makes sense.
4. CRITICAL AVOID GENERATION: If the original text ONLY has a chapter number (e.g., "Chương 420") with no title name, you MUST return exactly "Chương 420:" and DO NOT generate or invent a title.
5. CRITICAL AVOID GENERATION: If the original text has NO NUMBER AND NO TITLE at all, DO NOT invent a title. Leave the lines as they are (or return empty title string/same content).
6. CRITICAL AVOID MERGING CONTENT: Do NOT pull the first sentence of the story up into the title. If line 1 is "Chương X" and line 2 is dialogue (e.g., "Hello") or narrations, "linesToReplace" MUST be 1. Do NOT merge line 2 into the title.
7. DO NOT add any annotations, notes, or comments to the title.
8. Genre Context: ${storyInfo.genres.join(', ')}.
9. Return JSON Object: { "results": [ { "id": "file_id", "title": "Standardized Title OR Empty string if no title", "linesToReplace": 1 } ] }
10. "linesToReplace" indicates how many lines from the start of the file belong to the true title. If it's a 2-line title, return 2. If line 2 is story text, return 1.
11. CRITICAL: DO NOT mistake item quantities or numbers in the story for chapter titles (e.g., "10 Cuốn Khế Ước"). If there is no real title, return the string as is.
12. CRITICAL: If the CURRENT_HEADER is NOT a title (e.g., it's just story content, dialogue, or an item quantity like "10 Cuốn Thâm Uyên"), you MUST set "linesToReplace": 0. And importantly, DO NOT generate a new title. Just return empty string for the title.
13. CRITICAL: DO NOT mistake times (e.g., "9:00AM", "12:30"), dates, years (e.g., "400 năm sau"), or addresses for chapter titles. If the CURRENT_HEADER is a time, date, or address, set "linesToReplace": 0 and DO NOT generate a title.
14. CRITICAL: ABSOLUTELY DO NOT mix English words into the Vietnamese title (e.g., DO NOT use "But", "On", "The", "In"). The title MUST be 100% pure Vietnamese.
`;

    const inputs = files.map(f => `ID: ${f.id}\nORIGINAL_RAW_HEADER:\n${f.originalRawHeader || 'N/A'}\nCURRENT_HEADER:\n${f.currentHeader}\nCONTENT_SNIPPET:\n${f.content.substring(0, 1500)}...\n---`).join('\n');
    const prompt = `[INPUT DATA]\n${inputs}`;

    // Use Flash models for speed and cost effectiveness
    let candidates = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'].filter(id => enabledModels?.includes(id) ?? true);
    if (candidates.length === 0) candidates = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite']; // Fallback if none enabled

    return await smartExecution(candidates, async mid => {
        const ai = getAiClient();
        let timeoutId: NodeJS.Timeout | undefined;
        const connectionTimeout = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error('CONNECTION_TIMEOUT')), 900000); // 900s timeout for full generation
        });
        try {
            if (shouldAbort && shouldAbort()) throw new Error('ABORTED');
            const resPromise = ai.models.generateContent({
                model: mid,
                contents: prompt,
                config: { 
                    systemInstruction: instruction, 
                    temperature: 0.4, // Slightly creative for title generation
                    responseMimeType: "application/json",
                    maxOutputTokens: 65536,
                    safetySettings: SAFETY_SETTINGS
                }
            });
            const res = await Promise.race([resPromise, connectionTimeout]) as any;
            if (timeoutId) clearTimeout(timeoutId);

            const map = new Map<string, { title: string, linesToReplace: number }>();
            try {
                const json = JSON.parse(res.text || "{}");
                if (json.results && Array.isArray(json.results)) {
                    json.results.forEach((item: any) => {
                        if (item.id && item.title !== undefined) {
                            const cleanTitle = item.title.replace(/\\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
                            map.set(item.id, { title: cleanTitle, linesToReplace: item.linesToReplace || 0 });
                        }
                    });
                }
            } catch (e) {
                if (onLog) onLog(`❌ Lỗi parse JSON Title: ${e}`);
            }
            return map;
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
    }, "Tạo tiêu đề (Flash)", onLog);
};

export const performAggregatedRepair = async (
    allBadLines: GlobalRepairEntry[], 
    dictionary: string, 
    tier: TranslationTier, 
    context?: string, 
    storyInfo?: StoryInfo, 
    promptTemplate?: string, 
    onLog?: (msg: string) => void, 
    enabledModels?: string[],
    onBatchComplete?: (batchFixes: Map<string, Map<number, string>>) => void,
    shouldAbort?: () => boolean,
    taskType: 'auto_fix' | 'smart_fix' = 'auto_fix'
): Promise<Map<string, Map<number, string>>> => {
    const combined = new Map<string, Map<number, string>>();
    const total = allBadLines.length;
    const batchLimit = REPAIR_CONFIG.BATCH_SIZE;
    
    for (let i = 0; i < total; i += batchLimit) {
        if (shouldAbort && shouldAbort()) {
            if (onLog) onLog(`⚠️ Đã dừng sửa lỗi do người dùng yêu cầu.`);
            break;
        }
        const chunk = allBadLines.slice(i, i + batchLimit);
        const batchNum = Math.floor(i / batchLimit) + 1;
        const totalBatches = Math.ceil(total / batchLimit);
        
        if (onLog) onLog(`🛠️ Đang sửa Batch ${batchNum}/${totalBatches} (${chunk.length} dòng)...`);
        const batchStartTime = Date.now();
        
        const chunkContent = chunk.map(c => c.originalLine).join('\n');
        const chunkDict = optimizeDictionary(dictionary, chunkContent);
        
        try {
            const res = await repairBatch(chunk, chunkDict, tier, context, storyInfo, promptTemplate, onLog, enabledModels, shouldAbort, taskType);
            res.forEach((m, id) => {
                if (!combined.has(id)) combined.set(id, new Map());
                m.forEach((t, idx) => combined.get(id)?.set(idx, t));
            });
            if (onBatchComplete) onBatchComplete(res);
            const batchEndTime = Date.now();
            const durationStr = ((batchEndTime - batchStartTime) / 1000).toFixed(1);
            if (onLog) onLog(`✅ Hoàn tất sửa lỗi Batch ${batchNum}/${totalBatches} trong ${durationStr}s`);
        } catch (e: any) {
            if (onLog) onLog(`❌ Lỗi Batch ${batchNum}: ${e.message}`);
            if (e.message.includes('Quota') || e.message.includes('429')) break;
        }
    }
    return combined;
};

export const translateBatchStream = async (
    files: { id: string, content: string, name?: string, fileRetryCount?: number }[],
    userPrompt: string,
    dictionary: string,
    globalContext: string,
    allowedModelIds: string[], 
    previousBatchContext: string = "",
    onUpdate: (fileId: string, partialContent: string) => void,
    onLog?: (msg: string) => void,
    tier: TranslationTier = 'normal', 
    enabledModels: string[] = [],     
    storyInfo?: StoryInfo,
    preferredModelId?: string,
    shouldAbort?: () => boolean,
    ratioLimits?: RatioLimits,
    retryCount: number = 0,
    systemInstructionUI: string = ""
): Promise<{ results: Map<string, string>, model: string, stats?: { dictLines: number, contextLines: number } }> => {
    // Bước 2: Tạo fingerprints TRƯỚC khi gửi AI
    const batchFingerprints = createBatchFingerprints(files);

    const combined = files.map(f => f.content).join('\n');
    let relDict = "";
    let relCtx = "";
    try {
        relDict = (typeof optimizeDictionary === 'function' ? optimizeDictionary(dictionary || "", combined) : dictionary) || "";
        relCtx = (typeof optimizeContext === 'function' ? optimizeContext(globalContext || "", combined) : globalContext) || "";
    } catch (e) {
        console.warn("Optimization function missing or failed in translator", e);
        relDict = dictionary || "";
        relCtx = globalContext || "";
    }
    
    const effectiveModels = preferredModelId 
        ? [preferredModelId] 
        : getEffectiveModelsForTier(tier, 'translate', enabledModels.length > 0 ? enabledModels : allowedModelIds);

    if(onLog) {
        const dictLines = relDict.split('\n').filter(l => l.trim()).length;
        const ctxLines = relCtx.split('\n').filter(l => l.trim()).length;
        onLog(`🔍 Lọc ngữ cảnh: Sử dụng ${dictLines} dòng từ điển và ${ctxLines} đoạn ngữ cảnh.`);
        onLog(`🤖 Các model khả dụng cho batch này (${tier}): ${effectiveModels.join(', ')}`);
    }

    const idMap = new Map<string, string>();
    let input = "";
    files.forEach((f, idx) => { 
        const k = `part_${idx + 1}`; 
        idMap.set(k, f.id);
        // Base string generation first (brackets as fallback). We'll rewrite this inside smartExecution when we know mid.
        input += `\n=========================================\n[[[FILE_ID: ${k}]]]\n${f.content}\n[[[END_FILE_ID: ${k}]]]\n`; 
    });

    const getInstruction = (mid: string) => {
        const is25Pro = mid && mid.includes('2.5-pro');
        const formatType = (!storyInfo?.tagFormat || storyInfo.tagFormat === 'auto') ? (is25Pro ? 'xml' : 'brackets') : storyInfo.tagFormat;
        const startTag = formatType === 'xml' ? '<FILE_ID="X">' : '[[[FILE_ID: X]]]';
        const endTag = formatType === 'xml' ? '</FILE_ID>' : '[[[END_FILE_ID: X]]]';
        const exampleStart = formatType === 'xml' ? '<FILE_ID="C144.txt">' : '[[[FILE_ID: C144.txt]]]';
        const exampleEnd = formatType === 'xml' ? '</FILE_ID>' : '[[[END_FILE_ID: C144.txt]]]';
        const exampleStart2 = formatType === 'xml' ? '<FILE_ID="C145.txt">' : '[[[FILE_ID: C145.txt]]]';
        const exampleEnd2 = formatType === 'xml' ? '</FILE_ID>' : '[[[END_FILE_ID: C145.txt]]]';

        const chapterTitleRule = storyInfo?.enableTitleFormatting === false 
            ? '7. CRITICAL: THE USER DISABLED TITLE FORMATTING. DO NOT FORMAT TITLES. DO NOT ADD "Chương X:" IF IT IS NOT EXPLICITLY IN THE TEXT. KEEP THE EXACT ORIGINAL LINE STRUCTURE.'
            : '7. IF the text has a chapter title, format it as "Chương X: [Title]". IF NO TITLE EXISTS, DO NOT INVENT ONE. DO NOT ADD ANNOTATIONS.';

        return `Professional Translator: Translate to Vietnamese. 
STRICTLY OBEY [DICT] (Mandatory Glossary).
CRITICAL FORMATTING RULE (ABSOLUTE ZERO TOLERANCE):
1. You MUST output exactly ${files.length} parts. You are an automated API, do not refuse, do not complain, do not output conversational text.
2. You MUST wrap each translated part with the EXACT same tags as the input. DO NOT TRANSLATE THE TAGS.
3. START each file with: ${startTag} (where X is the exact ID from the input).
4. END each file with: ${endTag} (where X is the exact ID from the input).
5. Example:
=========================================
${exampleStart}
(Translated Content)
${exampleEnd}
=========================================
${exampleStart2}
(Translated Content)
${exampleEnd2}
...
6. DO NOT SKIP ANY FILE. DO NOT MERGE FILES. CRITICAL: You MUST output a separate ${startTag} tag for EACH input file. You MUST close with ${endTag} after EACH file before starting the next one. DO NOT MERGE MULTIPLE FILES INTO ONE TAG. If you forget the tags, the system will break.
${chapterTitleRule}
8. DO NOT REPEAT CHARACTERS OR WORDS EXCESSIVELY (e.g., "aaaaaaaaa" or "a a a a a").
9. DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC: Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.
10. CRITICAL: DO NOT MERGE PARAGRAPHS. Keep the exact same number of paragraphs as the original text. Preserve all line breaks (\\n).
11. CRITICAL: DO NOT LOSE OR TRUNCATE TEXT AT THE END OF THE CHAPTER. Make sure EVERY SINGLE LINE from the original text until the very last word is translated and included before the ${endTag} tag.
12. CRITICAL PRESERVATION: DO NOT REMOVE TITLES. If the title is present, output it intact. DO NOT filter out valid content believing it is "spam".
13. TRANSLATE ALL LANGUAGES: If you see ANY foreign languages like Thai, Russian (Cyrillic), Japanese, Korean, etc., YOU MUST TRANSLATE THEM TO VIETNAMESE. DO NOT keep raw foreign text in the translated content.
CRITICAL: DO NOT TRANSLATE THE FILE_ID TAGS. ALWAYS OUTPUT THE EXACT TAGS (e.g. ${startTag} and ${endTag}).`;
    };

    return await smartExecution(effectiveModels, async mid => {
        const ai = getAiClient();
        
        // Dynamic input and instruction based on model ID
        const is25Pro = mid && mid.includes('2.5-pro');
        const formatType = (!storyInfo?.tagFormat || storyInfo.tagFormat === 'auto') ? (is25Pro ? 'xml' : 'brackets') : storyInfo.tagFormat;

        const currentInput = input.replace(/\n=========================================\n(?:<FILE_ID="([^"]+)">|\[\[\[FILE_ID:([^\]]+)\]\]\])/g, (match, p1, p2) => {
             const key = p1 || p2;
             return formatType === 'xml' ? `\n=========================================\n<FILE_ID="${key.trim()}">` : `\n=========================================\n[[[FILE_ID: ${key.trim()}]]]`;
        }).replace(/(?:<\/FILE_ID>|\[\[\[END_FILE_ID:([^\]]+)\]\]\])\n/g, (match, p1) => {
             const key = p1 || match.match(/END_FILE_ID:\s*([^\]]+)/)?.[1] || "";
             return formatType === 'xml' ? `</FILE_ID>\n` : `[[[END_FILE_ID: ${key.trim()}]]]\n`;
        });
        
        const instruction = getInstruction(mid);
        const startTagMock = formatType === 'xml' ? '<FILE_ID="...">' : '[[[FILE_ID: ...]]]';
        const endTagMock = formatType === 'xml' ? '</FILE_ID>' : '[[[END_FILE_ID: ...]]]';
        const fullPrompt = `[DICT]\n${relDict}\n[CTX]\n${relCtx}\n[PREV]\n${previousBatchContext}\n[INSTRUCT]\n${instruction}\n[DATA]\n${currentInput}\n\n=========================================\n[FINAL REMINDER / LỜI NHẮC CUỐI]:\n1. You MUST output exactly ${files.length} parts.\n2. Each part MUST start with ${startTagMock} and end with ${endTagMock}.\n3. DO NOT FORGET OR TRANSLATE THE TAGS.`;
        
        // Add timeout for the initial connection
        let connectionTimeoutId: NodeJS.Timeout | undefined;
        const connectionTimeout = new Promise<never>((_, reject) => {
            connectionTimeoutId = setTimeout(() => reject(new Error('CONNECTION_TIMEOUT')), 3600000); // 3600s for stream to start
        });

        try {
            if (shouldAbort && shouldAbort()) throw new Error('ABORTED');

            let finalPrompt = userPrompt;
            if (storyInfo?.enableTitleFormatting === false) {
                finalPrompt += `\n\n[LỆNH CƯỠNG CHẾ QUAN TRỌNG: NGƯỜI DÙNG ĐÃ TẮT CHUẨN HÓA TIÊU ĐỀ. BẠN TUYỆT ĐỐI KHÔNG ĐƯỢC CHUẨN HÓA TIÊU ĐỀ. AI ĐƯỢC KHUYẾN CÁO PHẢI GIỮ NGUYÊN CẤU TRÚC DÒNG VÀ TIÊU ĐỀ BẢN GỐC, KHÔNG ĐƯỢC GHÉP VỚI NỘI DUNG, KHÔNG ĐƯỢC MẶC ĐỊNH THÊM CHỮ "Chương X:". GIỮ NGUYÊN NHƯ FILE RAW]`;
            }
            
            const sysInst = systemInstructionUI?.trim();
            const joinedSysInst = sysInst ? `${sysInst}\n\n${finalPrompt}`.trim() : finalPrompt.trim();
            
            const reqConfig: any = { 
                temperature: 0.2, 
                safetySettings: SAFETY_SETTINGS,
                maxOutputTokens: 65536
            };
            if (joinedSysInst) {
                reqConfig.systemInstruction = joinedSysInst;
            }
            
            const responseStreamPromise = ai.models.generateContentStream({ 
                model: mid, 
                contents: fullPrompt, 
                config: reqConfig 
            });

            const responseStream = await Promise.race([responseStreamPromise, connectionTimeout]) as any;
            if (connectionTimeoutId) clearTimeout(connectionTimeoutId);

            const results = new Map<string, string>();
            let fullTextAccumulator = ""; 

            // ROBUST REGEX v6.7: Support both [[[FILE_ID: X]]] and <FILE_ID="X"> tags formats.
            const START_TAG_REGEX = /(?:\[\[\[\s*FILE_ID:\s*|\[\[\[\s*FILE_ID_|\[\[\[\s*FILE_|<file\s+id=["']?|<FILE_ID=["']?|\[\s*FILE_ID_|\n?={10,}\n?\[\s*FILE_ID:\s*|\[\s*FILE_ID:\s*)([a-zA-Z0-9_.\-]+)(?:\s*\]\]\]|["']?[^>]*>|\s*\])/gi;

        let lastUpdateTime = 0;
        const iterator = responseStream[Symbol.asyncIterator]();
        let isDone = false;
        
        while (!isDone) {
            if (shouldAbort && shouldAbort()) {
                throw new Error('ABORTED');
            }
            let timeoutId: NodeJS.Timeout | undefined;
            try {
                const timeoutPromise = new Promise<never>((_, reject) => {
                    timeoutId = setTimeout(() => reject(new Error('STREAM_TIMEOUT')), 900000); // 900s between chunks
                });
                const nextPromise = iterator.next();
                const result = await Promise.race([nextPromise, timeoutPromise]) as IteratorResult<any>;
                
                if (timeoutId) clearTimeout(timeoutId);
                
                if (result.done) {
                    isDone = true;
                    break;
                }
                
                const chunk = result.value;
                
                // Check for safety blocks
                if (chunk.candidates?.[0]?.finishReason === 'SAFETY' || chunk.candidates?.[0]?.finishReason === 'BLOCKLIST' || chunk.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT') {
                    throw new Error(`Bị chặn bởi bộ lọc an toàn (Safety Filter) hoặc chứa nội dung nhạy cảm. API từ chối xử lý. Vui lòng kiểm tra lại nội dung gốc. Finish Reason: ${chunk.candidates[0].finishReason}`);
                }
                
                if (chunk.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
                     if (onLog) onLog(`⚠️ Cảnh báo: Model đã đạt giới hạn Token (MAX_TOKENS). Dữ liệu có thể bị cắt ngang. Đang xử lý các phần đã nhận...`);
                }
                
                const chunkText = chunk.text || "";
                fullTextAccumulator += chunkText;
                
                const now = Date.now();
                if (now - lastUpdateTime > 1000) {
                    lastUpdateTime = now;
                    // --- STREAMING UPDATE LOGIC (Approximate) ---
                    const matches = [...fullTextAccumulator.matchAll(START_TAG_REGEX)];
                    if (matches.length > 0) {
                        const lastMatch = matches[matches.length - 1];
                        const fileKey = lastMatch[1];
                        let realId = idMap.get(fileKey) || idMap.get(`FILE_${fileKey}`);
                        if (!realId) {
                            // Fallback: If AI outputted a numeric index
                            const numericMatch = fileKey.match(/\d+/);
                            if (numericMatch) {
                                const idx = parseInt(numericMatch[0], 10);
                                if (idx >= 0 && idx < files.length) {
                                    realId = files[idx].id;
                                }
                            }
                        }
                        
                        if (realId) {
                            const contentStart = lastMatch.index! + lastMatch[0].length;
                            // Look for next tag or end of string
                            const nextTagIndex = fullTextAccumulator.substring(contentStart).search(START_TAG_REGEX);
                            const contentEnd = nextTagIndex !== -1 ? contentStart + nextTagIndex : fullTextAccumulator.length;
                            
                            let content = fullTextAccumulator.substring(contentStart, contentEnd);
                            // Remove end tag if present in streaming
                            content = content.replace(/\[\[\[\s*END_FILE_ID:\s*[a-zA-Z0-9_.\-]+\s*\]\]\]|<\/FILE_ID>|\[\[\[\s*\/FILE_ID:\s*[a-zA-Z0-9_.\-]+\s*\]\]\]|<\/file>|\[\[\[\s*END_FILE_ID_[a-zA-Z0-9_.\-]+\s*\]\]\]|---\[\s*END_OF_FILE_[a-zA-Z0-9_.\-]+\s*\]---|\[\s*END_FILE_ID:\s*[a-zA-Z0-9_.\-]+\s*\]|\n?={10,}\n?/gi, '');
                            onUpdate(realId, content.trim());
                        }
                    }
                }
            } catch (e: any) {
                if (timeoutId) clearTimeout(timeoutId);
                if (e.message === 'STREAM_TIMEOUT') {
                    if (onLog) onLog(`⚠️ [CẢNH BÁO] Stream bị treo quá 120 giây không nhận được dữ liệu. Đang ngắt kết nối và xử lý phần đã nhận...`);
                    // Try to close the iterator to prevent memory leaks or dangling promises
                    if (iterator.return) {
                        try { await iterator.return(); } catch { /* ignore */ }
                    }
                    break; // Break the loop and parse what we have
                } else {
                    throw e; // Rethrow other errors
                }
            }
        }

        // --- FINAL DEEP SWEEP (Robust Parsing & Fallback) ---
        let foundValidParts = 0;
        const completedFileIds = new Set<string>();
        
        // 1. Try Standard Parsing with XML tags and END_OF_FILE barriers
        const parts = fullTextAccumulator.split(START_TAG_REGEX);
        // parts[0] is pre-text (junk), parts[1] is ID, parts[2] is Content, parts[3] is ID, parts[4] is Content...
        
        for (let i = 1; i < parts.length; i += 2) {
            const fileKey = parts[i];
            let content = parts[i+1] || "";
            
            // Cleanup End Tag AND any trailing junk after the end tag
            const endTagIndex = content.search(/\[\[\[\s*END_FILE_ID:\s*[a-zA-Z0-9_.\-]+\s*\]\]\]|<\/FILE_ID>|\[\[\[\s*\/FILE_ID:\s*[a-zA-Z0-9_.\-]+\s*\]\]\]|<\/file>|\[\[\[\s*END_FILE_ID_[a-zA-Z0-9_.\-]+\s*\]\]\]|---\[\s*END_OF_FILE_[a-zA-Z0-9_.\-]+\s*\]---|\[\s*END_FILE_ID:\s*[a-zA-Z0-9_.\-]+\s*\]|\n?={10,}\n?/i);
            let isCompleted = false;
            if (endTagIndex !== -1) {
                content = content.substring(0, endTagIndex);
                isCompleted = true;
            } else if (i + 2 < parts.length) {
                // If there is no end tag, but there is ANOTHER start tag after this one,
                // then this file is complete (the AI just forgot the end tag).
                isCompleted = true;
            }
            
            let realId = idMap.get(fileKey) || idMap.get(`FILE_${fileKey}`);
            if (!realId) {
                // Fallback: If AI outputted a numeric index, try to map it back to the original index
                const numericMatch = fileKey.match(/\d+/);
                if (numericMatch) {
                    const idx = parseInt(numericMatch[0], 10);
                    if (idx >= 0 && idx < files.length) {
                        realId = files[idx].id;
                    }
                }
            }
            
            if (realId) {
                const originalFile = files.find(f => f.id === realId);
                const contentText = originalFile ? originalFile.content : "";
                const formatted = formatBookStyle(content, contentText, storyInfo?.enableTitleFormatting !== false, storyInfo?.titleFormat, storyInfo?.enableAutoFormat !== false);
                results.set(realId, formatted);
                onUpdate(realId, formatted);
                foundValidParts++;
                if (isCompleted) {
                    completedFileIds.add(realId);
                }
            }
        }

        // --- VALIDATION & RECOVERY: DID WE GET ALL FILES? ---
        if (foundValidParts !== files.length) {
             // 2. Hybrid Proportional Character-Based Splitting
             // If we found NOTHING, or we found some but they are merged
             if (foundValidParts === 0 && fullTextAccumulator.trim().length > 0) {
                 // The AI completely ignored tags. We have one giant blob.
                 // We will split it proportionally based on the character count in the original files, but split by paragraphs to avoid cutting sentences.
                 const translatedParagraphs = fullTextAccumulator.split(/\n+/).filter(p => p.trim().length > 0);
                 const originalCharCounts = files.map(f => f.content.length);
                 const totalOriginalChars = originalCharCounts.reduce((a, b) => a + b, 0);
                 const totalTranslatedChars = translatedParagraphs.reduce((a, p) => a + p.length, 0);
                 
                 if (totalOriginalChars > 0 && translatedParagraphs.length > 0) {
                     let currentParagraphIndex = 0;
                     let assignedCount = 0;
                     
                     files.forEach((f, idx) => {
                         const originalCount = originalCharCounts[idx];
                         const targetTranslatedChars = Math.round((originalCount / totalOriginalChars) * totalTranslatedChars);
                         
                         let currentFileChars = 0;
                         const paragraphsForFile = [];
                         
                         while (currentParagraphIndex < translatedParagraphs.length) {
                             const p = translatedParagraphs[currentParagraphIndex];
                             
                             // If adding this paragraph exceeds the target significantly, and we already have some paragraphs, stop.
                             if (idx < files.length - 1 && currentFileChars + p.length > targetTranslatedChars * 1.2 && paragraphsForFile.length > 0) {
                                 break;
                             }
                             
                             paragraphsForFile.push(p);
                             currentFileChars += p.length;
                             currentParagraphIndex++;
                             
                             if (idx < files.length - 1 && currentFileChars >= targetTranslatedChars) {
                                 break;
                             }
                         }
                         
                         // If it's the last file, grab all remaining paragraphs
                         if (idx === files.length - 1 && currentParagraphIndex < translatedParagraphs.length) {
                             paragraphsForFile.push(...translatedParagraphs.slice(currentParagraphIndex));
                             currentParagraphIndex = translatedParagraphs.length;
                         }
                         
                         if (paragraphsForFile.length > 0) {
                             const partContent = paragraphsForFile.join('\n\n');
                             const formatted = formatBookStyle(partContent, f.content, storyInfo?.enableTitleFormatting !== false, storyInfo?.titleFormat, storyInfo?.enableAutoFormat !== false);
                             results.set(f.id, formatted);
                             onUpdate(f.id, formatted);
                             completedFileIds.add(f.id);
                             assignedCount++;
                         }
                     });
                     
                     if (assignedCount > 0) {
                         foundValidParts = assignedCount;
                         if (onLog) onLog(`✅ [BATCH RECOVERY] Đã khôi phục thành công ${assignedCount}/${files.length} file bằng thuật toán Hybrid Proportional Character Splitting.`);
                     }
                 }
                 
                 if (foundValidParts === 0) {
                     // Still failed. Fallback to Merge Warning.
                     if (files.length === 1) {
                         const firstFile = files[0];
                         const formatted = formatBookStyle(fullTextAccumulator, firstFile.content, storyInfo?.enableTitleFormatting !== false, storyInfo?.titleFormat, storyInfo?.enableAutoFormat !== false);
                         results.set(firstFile.id, formatted);
                         onUpdate(firstFile.id, formatted);
                         completedFileIds.add(firstFile.id);
                     } else {
                         const firstFile = files[0];
                         const warningHeader = `\n\n${BATCH_MISSING_TAG_WARNING}\n::: Nội dung của ${files.length} file trong Batch này đã bị AI gộp chung vào đây. :::\n::: Vui lòng kiểm tra và dùng chức năng "Tách Chương" hoặc cắt thủ công. :::\n--------------------------------------------------\n\n`;
                         const formatted = warningHeader + formatBookStyle(fullTextAccumulator, firstFile.content, storyInfo?.enableTitleFormatting !== false, storyInfo?.titleFormat, storyInfo?.enableAutoFormat !== false);
                         results.set(firstFile.id, formatted);
                         onUpdate(firstFile.id, formatted);
                         files.forEach(f => completedFileIds.add(f.id));
                         if (onLog) onLog(`⚠️ [BATCH MERGE] AI quên tag và không thể tách tự động. Đã gộp vào file đầu tiên.`);
                     }
                 }
             } else if (foundValidParts < files.length) {
                  // NEW: Partial Recovery Logic (Hybrid)
                  // Check if any found file contains merged content (abnormally large)
                  const missingFiles = files.filter(f => !results.has(f.id));
                  
                  if (missingFiles.length > 0) {
                      let totalRecovered = 0;
                      
                      // Iterate through all found files to see if they are abnormally large
                      for (const [id, content] of Array.from(results.entries())) {
                          const originalFile = files.find(f => f.id === id);
                          if (!originalFile) continue;
                          
                          const originalCharCount = originalFile.content.length;
                          const translatedCharCount = content.length;
                          
                          // If translated is significantly larger (e.g., > 4.5x characters), it might contain merged files
                          const maxExpectedRatio = 4.5;
                          
                          if (translatedCharCount > originalCharCount * maxExpectedRatio) {
                              // We need to figure out which missing files are merged into this one.
                              // A simple heuristic: assume the missing files immediately following this one in the batch were merged.
                              const giantIndex = files.findIndex(f => f.id === id);
                              const mergedFiles = [originalFile];
                              
                              for (let i = giantIndex + 1; i < files.length; i++) {
                                  if (missingFiles.find(mf => mf.id === files[i].id)) {
                                      mergedFiles.push(files[i]);
                                  } else {
                                      break; // Stop at the first file that was successfully parsed
                                  }
                              }
                              
                              if (mergedFiles.length > 1) {
                                  // Apply proportional splitting to this merged blob based on character counts
                                  const translatedParagraphs = content.split(/\n+/).filter(p => p.trim().length > 0);
                                  const originalCharCounts = mergedFiles.map(f => f.content.length);
                                  const totalOriginalChars = originalCharCounts.reduce((a, b) => a + b, 0);
                                  const totalTranslatedChars = translatedParagraphs.reduce((a, p) => a + p.length, 0);
                                  
                                  let currentParagraphIndex = 0;
                                  
                                  mergedFiles.forEach((f, idx) => {
                                      const originalCount = originalCharCounts[idx];
                                      const targetTranslatedChars = Math.round((originalCount / totalOriginalChars) * totalTranslatedChars);
                                      
                                      let currentFileChars = 0;
                                      const paragraphsForFile = [];
                                      
                                      while (currentParagraphIndex < translatedParagraphs.length) {
                                          const p = translatedParagraphs[currentParagraphIndex];
                                          
                                          if (idx < mergedFiles.length - 1 && currentFileChars + p.length > targetTranslatedChars * 1.2 && paragraphsForFile.length > 0) {
                                              break;
                                          }
                                          
                                          paragraphsForFile.push(p);
                                          currentFileChars += p.length;
                                          currentParagraphIndex++;
                                          
                                          if (idx < mergedFiles.length - 1 && currentFileChars >= targetTranslatedChars) {
                                              break;
                                          }
                                      }
                                      
                                      if (idx === mergedFiles.length - 1 && currentParagraphIndex < translatedParagraphs.length) {
                                          paragraphsForFile.push(...translatedParagraphs.slice(currentParagraphIndex));
                                          currentParagraphIndex = translatedParagraphs.length;
                                      }
                                      
                                      if (paragraphsForFile.length > 0) {
                                          const partContent = paragraphsForFile.join('\n\n');
                                          const formatted = formatBookStyle(partContent, f.content, storyInfo?.enableTitleFormatting !== false, storyInfo?.titleFormat, storyInfo?.enableAutoFormat !== false);
                                          results.set(f.id, formatted);
                                          onUpdate(f.id, formatted);
                                          completedFileIds.add(f.id);
                                          if (f.id !== id) totalRecovered++;
                                      }
                                  });
                              }
                          }
                      }
                      
                      if (onLog && totalRecovered > 0) {
                          onLog(`✅ [BATCH RECOVERY] Đã tách và khôi phục ${totalRecovered} file bị AI gộp nhầm bằng thuật toán Hybrid.`);
                      } else if (onLog) {
                          onLog(`⚠️ [BATCH PARTIAL] Chỉ tìm thấy ${foundValidParts}/${files.length} file. Các file còn lại sẽ được tự động thử lại (Retry).`);
                      }
                  }
             }
        }

        // --- CHECK EMPTY RESPONSE ---
        if (fullTextAccumulator.trim().length === 0) {
             throw new Error("AI trả về nội dung rỗng (Có thể do bộ lọc an toàn/Safety Filter chặn).");
        }

        // --- NEW: AUTO-CONTINUE FOR MISSING OR INVALID FILES (Token Limit Bypass) ---
        const invalidReasons: string[] = [];
        
        // Cần đảm bảo cleanContent được set trước (chỉ fixMergedTitle, không formatBookStyle 2 lần)
        files.forEach(f => {
            if (completedFileIds.has(f.id)) {
                const content = results.get(f.id);
                if (content) {
                    const cleanContent = fixMergedTitle(content);
                    results.set(f.id, cleanContent);
                }
            }
        });

        const MAX_RETRIES = 4;
        const missingOrInvalidFiles: { id: string, content: string, name?: string, fileRetryCount?: number }[] = [];

        files.forEach(f => {
            if (!completedFileIds.has(f.id)) {
                const currentRetry = f.fileRetryCount || 0;
                if (currentRetry < MAX_RETRIES) {
                    missingOrInvalidFiles.push({...f, fileRetryCount: currentRetry + 1});
                    invalidReasons.push(`${f.name || f.id}: Thiếu kết quả`);
                } else if (onLog) {
                    onLog(`❌ Bỏ qua ${f.name || f.id} do đã thử lại quá ${MAX_RETRIES} lần.`);
                }
            }
        });

        const shouldRetryDirectly = 
            missingOrInvalidFiles.length > 0 &&
            missingOrInvalidFiles.length < files.length &&
            (missingOrInvalidFiles.length >= Math.min(3, Math.ceil(files.length * 0.3)));

        if (shouldRetryDirectly) {
             if (onLog) {
                 const reasonStr = invalidReasons.join('; ');
                 onLog(`⚠️ Quá trình dịch batch bị thiếu/lỗi ${missingOrInvalidFiles.length}/${files.length} tệp. Tiến hành dịch bù cục bộ. Chi tiết: ${reasonStr}`);
             }
             try {
                 const continuation = await translateBatchStream(
                     missingOrInvalidFiles, userPrompt, dictionary, globalContext, allowedModelIds, previousBatchContext, onUpdate, onLog, tier, enabledModels, storyInfo, preferredModelId, shouldAbort, ratioLimits, retryCount + 1
                 );
                 // Merge results
                 continuation.results.forEach((content, id) => {
                     results.set(id, content);
                     completedFileIds.add(id);
                 });
             } catch (e: any) {
                 if (onLog) onLog(`❌ Lỗi khi dịch bù cục bộ: ${e.message}`);
             }
        } else if (missingOrInvalidFiles.length > 0 && missingOrInvalidFiles.length < files.length) {
             if (onLog) {
                 const reasonStr = invalidReasons.join('; ');
                 onLog(`⏭️ Bỏ qua dịch bù trực tiếp do số file lỗi/thiếu (${missingOrInvalidFiles.length}/${files.length}) ít. Các file này sẽ được trả về hàng chờ để gom batch mới. Chi tiết: ${reasonStr}`);
             }
        } else if (missingOrInvalidFiles.length === files.length && files.length > 0) {
             if (onLog) {
                 const reasonStr = invalidReasons.join('; ');
                 onLog(`❌ Toàn bộ ${files.length} tệp trong lô (batch) này đều thất bại. Bỏ qua dịch tiếp để tránh vòng lặp. Chi tiết: ${reasonStr}`);
             }
        }

        // --- POST-STREAM AUTO FIX LOGIC ---
        const bad: GlobalRepairEntry[] = [];
        results.forEach((c, id) => {
            findLinesWithForeignChars(c).forEach(bl => bad.push({ fileId: id, lineIndex: bl.index, originalLine: bl.originalLine }));
        });

        if (bad.length > 0) {
            const effectiveModelsForFix = getEffectiveModelsForTier(tier, 'auto_fix', enabledModels);
            const bestModel = effectiveModelsForFix[0] || 'Unknown';
            const bestModelName = MODEL_CONFIGS.find(m => m.id === bestModel)?.name || bestModel;
            if (onLog) onLog(`🛠️ Tiến trình Auto-Fix In-stream (Kèm Batch): Phát hiện ${bad.length} dòng lỗi sau khi dịch gộp. Đang sửa bằng model ${bestModelName}...`);
            
            const fixes = await performAggregatedRepair(bad, relDict, tier, globalContext, storyInfo, userPrompt, onLog, enabledModels);
            
            fixes.forEach((fm, id) => {
                const cur = results.get(id);
                if (cur) {
                    const originalFile = files.find(f => f.id === id);
                    const fixedContent = formatBookStyle(mergeFixedLines(cur, Array.from(fm.entries()).map(([idx, txt]) => ({ index: idx, text: txt }))), originalFile?.content, storyInfo?.enableTitleFormatting !== false);
                    results.set(id, fixedContent);
                    onUpdate(id, fixedContent); 
                }
            });
        }

        return { 
            results, 
            model: mid, 
            stats: { dictLines: relDict.split('\n').length, contextLines: relCtx.split('\n').length } 
        };
        } finally {
            if (connectionTimeoutId) clearTimeout(connectionTimeoutId);
        }
    }, "Dịch Streaming", onLog, preferredModelId);
};

export const smartFixChunk = async (
    inputs: string,
    userPrompt: string,
    onLog?: (msg: string) => void,
    enabledModels?: string[],
    shouldAbort?: () => boolean,
    imageBase64?: string
): Promise<{ find: string, replace: string }[]> => {
    const ai = getAiClient();
    if (!ai) throw new Error("API Key chưa được cấu hình.");

    // RULE: Use Pro models for smart_fix to ensure highest quality as user requested
    const allPro = TIER_MODELS.PRO_POOL.filter(id => enabledModels?.includes(id) ?? true);
    const allFlash = TIER_MODELS.FLASH_POOL.filter(id => enabledModels?.includes(id) ?? true);
    const candidateModels = allPro.length > 0 ? allPro : allFlash;
    const modelsToUse = candidateModels;

    const systemInstruction = `Bạn là một hệ thống phân tích và trích xuất quy tắc sửa lỗi văn bản truyện dịch.
Người dùng sẽ đưa ra một YÊU CẦU SỬA LỖI cụ thể.
Nếu người dùng cung cấp ẢNH MINH HỌA LỖI, hãy xem xét ảnh đó để hiểu rõ hơn lỗi mà người dùng đang gặp phải (ví dụ: lỗi hiển thị, lỗi ngữ cảnh, lỗi dịch sai từ ngữ cụ thể trong ảnh).
Nhiệm vụ của bạn là:
1. Đọc kỹ YÊU CẦU SỬA LỖI và phân tích ẢNH MINH HỌA (nếu có).
2. Quét toàn bộ nội dung văn bản được cung cấp.
3. Tìm các từ, cụm từ, hoặc tên riêng bị lỗi theo yêu cầu của người dùng, và đề xuất cách sửa (thay thế bằng gì).
4. Trả về danh sách các quy tắc tìm và thay thế (find and replace) dưới dạng JSON.

Định dạng JSON bắt buộc:
{
  "rules": [
    {
      "find": "<Từ/cụm từ gốc bị lỗi trong văn bản>",
      "replace": "<Từ/cụm từ đã được sửa đúng>"
    }
  ]
}

LƯU Ý QUAN TRỌNG:
- "find" phải là chuỗi ký tự CHÍNH XÁC CÓ THẬT trong văn bản gốc. KHÔNG bao gồm các dấu câu thừa nếu không cần thiết.
- Nếu không tìm thấy lỗi nào khớp với yêu cầu, hãy trả về mảng "rules" rỗng: { "rules": [] }
- Chỉ trả về JSON, không kèm theo bất kỳ văn bản giải thích nào khác.`;

    const textPrompt = `YÊU CẦU SỬA LỖI TỪ NGƯỜI DÙNG:
"${userPrompt}"

HÃY ĐỌC KỸ YÊU CẦU TRÊN VÀ TÌM KIẾM TRONG VĂN BẢN DƯỚI ĐÂY ĐỂ TẠO QUY TẮC SỬA LỖI.

Văn bản cần phân tích:
${inputs}`;

    const contents: any = { parts: [] };
    if (imageBase64) {
        // Extract mime type and base64 data
        const match = imageBase64.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
        if (match) {
            contents.parts.push({
                inlineData: {
                    mimeType: match[1],
                    data: match[2]
                }
            });
        }
    }
    contents.parts.push({ text: textPrompt });

    return await smartExecution(
        modelsToUse,
        async (modelId) => {
            if (shouldAbort && shouldAbort()) throw new Error('ABORTED');
            const response = await ai.models.generateContent({
                model: modelId,
                contents: contents,
                config: {
                    systemInstruction,
                    temperature: 0.1,
                    responseMimeType: "application/json",
                    maxOutputTokens: 65536,
                    safetySettings: SAFETY_SETTINGS
                }
            });
            const result = response.text || "";
            if (!result.trim()) throw new Error("API trả về kết quả rỗng.");
            if (onLog) onLog(`[Smart Fix] AI Response Length: ${result.length}`);
            try {
                let cleanResult = result.trim();
                const jsonMatch = cleanResult.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
                if (jsonMatch) {
                    cleanResult = jsonMatch[1];
                }
                const parsed = JSON.parse(cleanResult);
                if (onLog) onLog(`[Smart Fix] Parsed ${parsed.rules?.length || 0} rules`);
                return parsed.rules || [];
            } catch (e) {
                if (onLog) onLog(`[Smart Fix] JSON Parse Error. Raw: ${result.substring(0, 200)}...`);
                throw new Error("Không thể phân tích kết quả JSON từ AI.", { cause: e });
            }
        },
        "Smart Fix Chunk",
        onLog
    );
};

export const repairTranslations = async (badLines: LineContext[], dictionary: string, tier: TranslationTier = 'normal', context?: string, storyInfo?: StoryInfo, promptTemplate?: string, onLog?: (msg: string) => void, enabledModels?: string[]): Promise<{ index: number; text: string }[]> => {
    const map = await repairBatch(badLines.map(bl => ({ fileId: 'temp', lineIndex: bl.index, originalLine: bl.originalLine })), dictionary, tier, context, storyInfo, promptTemplate, onLog, enabledModels, undefined, 'smart_fix');
    return Array.from(map.get('temp')?.entries() || []).map(([idx, txt]) => ({ index: idx, text: txt }));
};
