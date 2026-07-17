import { RatioLimits } from '../../../types';
import { REGEX_PATTERNS } from '../../../utils/regexPatterns';

export const isVietnameseContent = (text: string): boolean => {
    if (!text || text.length < 50) return false;
    const sample = text.substring(0, 2000).toLowerCase();
    
    const cnCount = (sample.match(/[\u4e00-\u9fa5]/g) || []).length;
    if (cnCount > sample.length * 0.1) return false;

    const accentMatches = sample.match(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g);
    if ((accentMatches?.length || 0) > 5) return true;
    const viMatches = sample.match(/\b(của|là|và|những|được|người|trong|một|không|có|anh|hắn|cô|nàng)\b/g);
    return (viMatches?.length || 0) > 3; 
};

export const isEnglishContent = (text: string): boolean => {
    if (!text || text.length < 50) return false;
    const sample = text.substring(0, 1000).toLowerCase();
    const enMatches = sample.match(/\b(the|and|is|that|with|from|have|this|are|was|for|not|but|you|they|he|she)\b/g);
    const enCount = enMatches ? enMatches.length : 0;
    if (isVietnameseContent(sample)) return false;
    const viMatches = sample.match(/\b(là|và|của|những|được|trong|with|người|khi|đã|đang|sẽ|này|đó|như|còn)\b/g);
    const viCount = viMatches ? viMatches.length : 0;
    return enCount > (viCount * 2) && enCount > 5;
};

export function normalizeForRatioCheck(text: string): string {
    return text
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{2,}/g, '\n')
        .replace(/\n/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

export function detectFragmentationMultiplier(sourceText: string): number {
    const lines = sourceText.split('\n').filter(l => l.trim().length > 0);
    if (lines.length < 5) return 1.0;
    const contentLines = lines.filter(l => l.trim().length > 3);
    if (contentLines.length === 0) return 1.0;
    const avgLineLen = contentLines.reduce((sum, l) => sum + l.trim().length, 0) / contentLines.length;
    
    // Calculate ratio of lines that don't end with typical sentence-ending punctuation
    const linesWithoutEndingPunct = contentLines.filter(l => !/[.!?…\"'»\])]\s*$/.test(l.trim())).length;
    const noPunctuationRatio = linesWithoutEndingPunct / contentLines.length;

    // A typical fragmented PDF or convert file will have average line length < 80 
    // and a high number of lines that don't end in punctuation.
    if (avgLineLen < 25 && noPunctuationRatio > 0.4) return 1.4;
    if (avgLineLen < 45 && noPunctuationRatio > 0.3) return 1.25;
    if (avgLineLen < 80 && noPunctuationRatio > 0.3) return 1.15; // Typical PDF line wrapping
    
    return 1.0;
}

export const detectJunkChapter = (title: string, content: string): boolean => {
    const len = content.length;
    if (len < 1200 && REGEX_PATTERNS.JUNK_KEYWORDS.test(title)) return true;
    const sample = content.substring(0, 500); 
    if (REGEX_PATTERNS.JUNK_KEYWORDS.test(sample) && len < 2000) return true;
    return false;
};

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Đếm "đơn vị ngữ nghĩa" — tức là câu hoàn chỉnh.
 * Dựa trên dấu câu kết thúc, KHÔNG dựa trên \n.
 * Hoạt động đúng dù raw bị wrap dòng hay AI ghép lại.
 */
const countSemanticUnits = (text: string): number => {
    // Kết thúc câu: . ! ? … và các dạng CJK tương ứng
    // Thêm điều kiện: phải có ít nhất 1 khoảng trắng hoặc ký tự chữ sau
    // để tránh đếm nhầm dấu chấm trong số (3.14), URL, v.v.
    const endings = text.match(
        /[.!?。！？…]+(?=\s|["'"'»」』】》\n]|$)/g
    ) || [];
    return endings.length;
};

/**
 * Ước tính số "từ/token" — robust hơn đếm ký tự đơn.
 * Với CJK: mỗi ký tự = 1 từ. Với Latin: split theo space.
 */
const estimateWordCount = (text: string): number => {
    const cjkChars = (text.match(/[\u4e00-\u9fa5\uac00-\ud7af\u3040-\u30ff]/g) || []).length;
    const latinWords = (text.match(/[a-zA-ZÀ-ỹ]{2,}/g) || []).length;
    return cjkChars + latinWords;
};

/**
 * Lấy N câu cuối cùng của văn bản (không phụ thuộc dòng).
 * Tách theo dấu câu kết thúc, lấy phần sau cùng.
 */
const getLastNSentences = (text: string, n: number): string => {
    const parts = text.split(/(?<=[.!?。！？…]["'"'»」』】》]?\s)/);
    return parts.slice(-n).join(' ').trim();
};

export const validateTranslationIntegrity = (source: string, target: string, limits?: RatioLimits, sourceLanguage?: string): { isValid: boolean; reason?: string; ratio: number; isFragmentedSource?: boolean } => {
    if (!source || !target) return { isValid: false, reason: "Nội dung rỗng", ratio: 0 };
    
    const normSource = normalizeForRatioCheck(source);
    const normTarget = normalizeForRatioCheck(target);
    const srcLen = normSource.length;
    const tgtLen = normTarget.length;

    if (srcLen < 400) return { isValid: true, ratio: 1 };

    const ratio = tgtLen / Math.max(1, srcLen);
    const roundedRatio = Number(ratio.toFixed(2));
    
    // Detect fragmented source
    const fragmentMultiplier = detectFragmentationMultiplier(source);
    const isFragmentedSource = fragmentMultiplier > 1.05;

    const sample = source.substring(0, 3000); 
    const cnMatches = sample.match(/[\u4e00-\u9fa5]/g) || [];
    const jpMatches = sample.match(/[\u3040-\u30ff]/g) || []; 
    const krMatches = sample.match(/[\uac00-\ud7af]/g) || []; 
    
    const totalSampleLen = Math.max(1, sample.length);
    const cnDensity = cnMatches.length / totalSampleLen;
    const jpDensity = jpMatches.length / totalSampleLen;
    const krDensity = krMatches.length / totalSampleLen;

    let detectedLang = 'vn';
    const metaLang = (sourceLanguage || '').toLowerCase();

    const isLatinContent = cnDensity < 0.05 && jpDensity < 0.01 && krDensity < 0.01;

    if (isLatinContent) {
        if (isEnglishContent(sample)) {
            detectedLang = 'en';
        } else {
            detectedLang = 'vn';
        }
    } else {
        if (metaLang.includes('trung') || metaLang.includes('chinese')) {
            detectedLang = 'cn';
        } else if (metaLang.includes('nhật') || metaLang.includes('japan') || metaLang.includes('hàn') || metaLang.includes('korea')) {
            detectedLang = 'krjp';
        } else if (metaLang.includes('anh') || metaLang.includes('english')) {
            detectedLang = 'en';
        } else if (metaLang.includes('convert')) {
            detectedLang = 'vn';
        } else {
            if (cnDensity > 0.15) {
                detectedLang = 'cn'; 
            } else if (jpDensity > 0.05 || (jpDensity > 0.01 && cnDensity > 0.05)) {
                detectedLang = 'krjp'; 
            } else if (krDensity > 0.05) {
                detectedLang = 'krjp'; 
            } else if (isEnglishContent(sample)) {
                detectedLang = 'en'; 
            }
        }
    }

    let min = 0.7, max = 1.4;
    let langName = 'VN/Convert';

    if (limits) {
        switch (detectedLang) {
            case 'cn': min = limits.cn.min; max = limits.cn.max; langName = 'Trung Raw'; break;
            case 'krjp': min = limits.krjp.min; max = limits.krjp.max; langName = 'Hàn/Nhật'; break;
            case 'en': min = limits.en.min; max = limits.en.max; langName = 'Anh/Western'; break;
            case 'vn': min = limits.vn.min; max = limits.vn.max; langName = 'VN/Convert'; break;
        }
    } else {
        // Defaults if no limits provided
        switch (detectedLang) {
            case 'cn': min = 2.7; max = 4.4; langName = 'Trung Raw'; break; 
            case 'krjp': min = 0.7; max = 3.5; langName = 'Hàn/Nhật'; break;
            case 'en': min = 0.7; max = 1.4; langName = 'Anh/Western'; break; 
            default: min = 0.7; max = 1.4; langName = 'VN/Convert'; break; 
        }
    }

    const isJunkOrShort = source.length < 200;
    
    if (isJunkOrShort) {
        min = 0.1;
    }

    const effectiveMin = min / fragmentMultiplier;
    const effectiveMax = max * (isFragmentedSource ? 1.1 : 1.0);
    
    // [A] CHECK RATIO KÝ TỰ
    if (roundedRatio < effectiveMin || roundedRatio > effectiveMax) {
        const errorType = roundedRatio < effectiveMin ? 'thiếu nội dung' : 'bịa đặt nội dung';
        return { 
            isValid: false, 
            reason: `Ngôn ngữ truyện: ${langName} - Áp dụng ratio ${langName} - Lỗi ratio (${roundedRatio}) nghi vấn ${errorType}.`, 
            ratio: roundedRatio,
            isFragmentedSource
        };
    }

    // [B] CHECK KÝ TỰ GỐC SÓT — Raw chưa dịch hết
    if (detectedLang !== 'vn' && target.length > 200) {
        const foreignInTarget = (target.match(/[\u4e00-\u9fa5\uac00-\ud7af\u3040-\u30ff]/g) || []).length;
        const foreignDensity = foreignInTarget / target.length;
        if (foreignDensity > 0.05) {
            return {
                isValid: false,
                reason: `Bản dịch còn ${Math.round(foreignDensity * 100)}% ký tự gốc — nghi vấn chưa dịch hết (trả nhầm kết quả)`,
                ratio: roundedRatio,
                isFragmentedSource
            };
        }
    }

    // [C] CHECK RÁC AI — Lời giao tiếp lẫn vào nội dung hoặc trả nhầm (check tương đối đoạn đầu)
    const AI_GARBAGE_RX = /^(?:Dưới đây là|Đây là bản dịch|Chào bạn,|Tôi đã (dịch|xử lý|biên tập)|Here is the translation|Below is|Không có)/im;
    if (AI_GARBAGE_RX.test(target.substring(0, 250))) {
        return {
            isValid: false,
            reason: `Phát hiện lời giao tiếp AI lẫn vào bản dịch — nghi vấn trả nhầm kết quả`,
            ratio: roundedRatio,
            isFragmentedSource
        };
    }

    // [D] CHECK MẤT ĐẦU HOẶC KHÔNG KHỚP TIÊU ĐỀ (Tương đối dòng đầu) -> Trả nhầm kết quả
    const CHAPTER_HEADER_RX = /^(?:第\s*[\d\u4e00-\u9fa5]+\s*[章話節回幕卷部]|Chương\s+\d+|Chapter\s+\d+|Hồi\s+\d+|\d+\s*화|제\s*\d+\s*[장화])/im;
    const srcHasHeader = CHAPTER_HEADER_RX.test(source.substring(0, 400));
    const tgtHasHeader = CHAPTER_HEADER_RX.test(target.substring(0, 400));

    if (srcHasHeader && !tgtHasHeader && target.length > 500) {
        // Chỉ check tương đối, nếu lệch tiêu đề trầm trọng
        return {
            isValid: false,
            reason: `Lệch cấu trúc dòng đầu so với bản gốc — nghi vấn trả nhầm kết quả.`,
            ratio: roundedRatio,
            isFragmentedSource
        };
    }

    // [E] CHECK MẤT ĐUÔI TƯƠNG ĐỐI
    const srcLastLine = source.trim().split('\n').pop() || '';
    const tgtLastLine = target.trim().split('\n').pop() || '';
    if (srcLastLine.length > 10 && tgtLastLine.length < 2) {
         // Quá ngắn ở dịch so với dòng cuối raw có thể là nhầm
    }

    return { isValid: true, ratio: roundedRatio, isFragmentedSource };
};
