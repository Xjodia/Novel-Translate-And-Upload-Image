
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from '@google/genai';
import { quotaManager } from '../../utils/quotaManager';
import { MODEL_CONFIGS } from '../../constants';

export const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Không tìm thấy API Key. Vui lòng kiểm tra biến môi trường.");
  }
  return new GoogleGenAI({ apiKey });
};

const SAFETY_SETTINGS = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

export { SAFETY_SETTINGS };

export const testCurrentKey = async (): Promise<{ success: boolean; message: string }> => {
    const ai = getAiClient();
    try {
        await ai.models.generateContent({
            model: 'gemini-3.5-flash',
            contents: "Hi",
            config: { safetySettings: SAFETY_SETTINGS }
        });
        return { success: true, message: "Key hợp lệ và còn Quota!" };
    } catch (error: any) {
        const msg = (error.message || error.toString()).toLowerCase();
        if (msg.includes("resource exhausted") || msg.includes("quota")) {
            return { success: false, message: "Key này đã hết Quota (Resource Exhausted)." };
        }
        if (msg.includes("api key not valid") || msg.includes("api_key_invalid") || (error.status === 400 && msg.includes('key'))) {
            return { success: false, message: "API Key không hợp lệ hoặc đã bị khóa." };
        }
        return { success: false, message: error.message };
    }
};

export const testModelConnection = async (modelId: string): Promise<{ success: boolean; message: string }> => {
    const ai = getAiClient();
    try {
        const response = await ai.models.generateContent({
            model: modelId,
            contents: "Hi",
            config: { safetySettings: SAFETY_SETTINGS }
        });
        return response ? { success: true, message: "Kết nối thành công! Model sẵn sàng." } : { success: false, message: "Không có phản hồi." };
    } catch (error: any) {
        const msg = (error.message || error.toString()).toLowerCase();
        if (msg.includes("resource exhausted") || msg.includes("quota")) {
            quotaManager.markAsDepleted(modelId);
            return { success: false, message: "Model đã hết Quota (Resource Exhausted)." };
        }
        return { success: false, message: error.message };
    }
};

/**
 * SMART EXECUTION ENGINE v3.1 (Retry Strategy)
 * - 2 Consecutive Errors -> Depleted.
 * - 1 Error -> Wait 1 minute -> Retry.
 * - Success -> Reset error count.
 */
export const smartExecution = async <T>(
    candidateModels: string[],
    operation: (modelId: string) => Promise<T>,
    taskName: string = "Tác vụ",
    onLog?: (msg: string) => void,
    preferredModelId?: string
): Promise<T> => {
    const validCandidates = candidateModels.filter(id => MODEL_CONFIGS.some(c => c.id === id));
    const temporaryBlacklist: string[] = []; // Models that completely failed in this execution
    
    if (validCandidates.length === 0) {
        throw new Error(`[${taskName}] Không có model nào khả dụng. Vui lòng kiểm tra lại cài đặt.`);
    }

    while (true) {
        // 1. Get Best Model
        const selectedId = quotaManager.getBestModelForTask(validCandidates, temporaryBlacklist, preferredModelId);

        if (!selectedId) {
            // All exhausted or temporary blacklisted
            const allDepletedOrBlacklisted = validCandidates.every(id => 
                quotaManager.isModelDepleted(id) || !quotaManager.isModelEnabled(id) || temporaryBlacklist.includes(id)
            );

            if (allDepletedOrBlacklisted) {
                 if (temporaryBlacklist.length > 0 && temporaryBlacklist.length === validCandidates.length) {
                     throw new Error(`[${taskName}] Tất cả model đã thử đều gặp lỗi. Dừng tác vụ.`);
                 }
                 throw new Error(`[${taskName}] Tất cả model khả dụng đã hết Quota hoặc bị tắt.`);
            }

            // Waiting logic (Cooldown)
            const activeCandidates = validCandidates.filter(id => !temporaryBlacklist.includes(id));
            const waitTimes = activeCandidates.map(id => quotaManager.getWaitTimeForModel(id));
            const minWaitTime = Math.min(...waitTimes);
            
            const actualWait = minWaitTime > 0 && minWaitTime !== Infinity ? minWaitTime : 2000;
            const waitSeconds = (actualWait / 1000).toFixed(1);

            if (onLog) onLog(`💤 Hệ thống đang điều phối tải (Chờ xen kẽ). Đợi ${waitSeconds}s...`);
            await new Promise(resolve => setTimeout(resolve, actualWait));
            continue; // Retry loop
        }

        // --- MODEL SELECTED ---
        quotaManager.recordRequest(selectedId);

        try {
            if (onLog) onLog(`🚀 [${taskName}] Đang chạy trên model: ${selectedId}...`);
            await new Promise(r => setTimeout(r, 600)); // Nhỏ giọt chống 429
            const result = await operation(selectedId);
            
            // SUCCESS: Reset consecutive errors
            quotaManager.recordSuccess(selectedId);
            return result;
        } catch (error: any) {
            let msg = (error.message || error.toString()).toLowerCase();
            if (error.statusText) msg += " " + error.statusText.toLowerCase();
            
            const isQuotaError = msg.includes('429') || msg.includes('exceeded quota') || msg.includes('quota exceeded');
            const isInvalidKey = msg.includes('api key not valid') || msg.includes('api_key_invalid') || (error.status === 400 && msg.includes('key'));
            const isSafetyError = msg.includes('bộ lọc an toàn') || msg.includes('safety') || msg.includes('blocklist') || msg.includes('prohibited_content');
            
            if (isInvalidKey) {
                 throw new Error("API Key không hợp lệ hoặc đã bị khóa.", { cause: error });
            }
            
            if (isSafetyError) {
                if (onLog) onLog(`⚠️ Model ${selectedId} báo lỗi Safety Filter. Trả về lỗi ngay để chia nhỏ batch...`);
                throw error; // Throw immediately so useTranslator can split the batch
            }
            
            if (isQuotaError) {
                if (msg.includes('per day') || msg.includes('daily')) {
                    if (onLog) onLog(`⛔ Model ${selectedId} hết Quota ngày (Daily Limit). Đánh dấu hết Quota.`);
                    quotaManager.markAsDepleted(selectedId);
                    temporaryBlacklist.push(selectedId);
                    continue; // Skip the 3-strike rule
                }
                if (onLog) onLog(`⚠️ Model ${selectedId} báo lỗi Quota (429). Ghi nhận lỗi...`);
                // Do not immediately deplete, let recordError handle the 3-strike rule
            }

            if (error.status === 400 || msg.includes('400')) {
                // If it's a 400 bad request (often unknown like 400 with 500 error message), we just treat it as a normal error and retry instead of immediately disabling it.
                if (onLog) onLog(`⚠️ CẢNH BÁO LỖI trên model ${selectedId}: ${msg.substring(0, 150)}. Sẽ thử lại...`);
            }

            if (msg.includes('500') || error.status >= 500) {
                if (onLog) onLog(`🚨 Lỗi máy chủ (500) từ Google trên model ${selectedId}: ${msg.substring(0, 150)}. Tạm thời bỏ qua ghi nhận lỗi kịch trần để thử lại...`);
                // Thay vì cấm hoàn toàn thì chỉ delay 5 giây rồi thử lại. Không gọi recordError để tránh cạn model
                quotaManager.recordRateLimit(selectedId, 5000);
                continue;
            }

            if (error.status === 403 || msg.includes('403') || msg.includes('permission_denied')) {
                if (onLog) onLog(`⛔ CẢNH BÁO 403 FORBIDDEN trên model ${selectedId}: ${msg.substring(0, 150)}. API Key hiện tại không có quyền truy cập model này. Loại bỏ model này khỏi danh sách.`);
                quotaManager.markAsDepleted(selectedId);
                temporaryBlacklist.push(selectedId);
                continue;
            }

            // Record error
            quotaManager.recordError(selectedId);
            
            const usage = quotaManager.getModelUsage(selectedId);
            const errorCount = usage.consecutiveErrors || 0;
            
            const maxRetries = 3;

            if (errorCount < maxRetries) {
                // STRIKE: Exponential Backoff (2s, 4s, 8s)
                const backoffSeconds = Math.pow(2, errorCount); // 2^1=2s, 2^2=4s, 2^3=8s
                const waitTime = backoffSeconds * 1000;
                
                if (onLog) onLog(`⚠️ Lỗi lần ${errorCount}/${maxRetries} trên ${selectedId}. Đợi ${backoffSeconds}s trước khi thử lại... (${msg.substring(0, 50)}...)`);
                
                // Set explicit cooldown on the model to prevent 'getBestModelForTask' from picking it immediately without wait
                quotaManager.recordRateLimit(selectedId, waitTime);
                
                // Wait physically here to ensure safety
                await new Promise(r => setTimeout(r, waitTime));
                
                // Do NOT add to temporaryBlacklist yet, give it another chance
            } else {
                // MAX STRIKES: Depleted
                if (onLog) onLog(`⛔ Model ${selectedId} lỗi ${maxRetries} lần liên tiếp. Đánh dấu hết Quota/Lỗi nặng.`);
                quotaManager.markAsDepleted(selectedId);
                temporaryBlacklist.push(selectedId);
            }
            
            // Short pause
            await new Promise(r => setTimeout(r, 500));
        }
    }
};
