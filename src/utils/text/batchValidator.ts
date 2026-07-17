import { FileItem, RatioLimits, StoryInfo } from '../../../types';
import { validateTranslationIntegrity } from './validation';

export interface ChapterFingerprint {
    chapterNumber: string | null;   // "123" từ "Chương 123"
    openingKeywords: string[];      // tên nhân vật/địa danh mở đầu
    openingHash: string;            // hash 3 câu đầu
    lineCount: number;
    charCount: number;
}

export interface BatchValidationConfig {
    limits?: RatioLimits;
    sourceLanguage?: string;
    fingerprints: Map<string, ChapterFingerprint>;
}

export interface BatchValidationResult {
    isValid: boolean;
    reason?: string;
    contentConfidence: number; // 0 to 1
    warnings: string[];
}

export interface BatchValidationReport {
    details: Map<string, BatchValidationResult>;
}

function extractChapterNumber(text: string): string | null {
    const match = text.match(/(?:Chương|第)\s*(\d+)/i);
    return match ? match[1] : null;
}

function extractKeywords(text: string): string[] {
    const words = text.split(/[\s,.;:!?]+/).filter(w => w.length > 2);
    // return first 10 significant words
    return words.slice(0, 10);
}

function computeHash(text: string): string {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
        const char = text.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString(16);
}

export const createBatchFingerprints = (files: { id: string; content: string }[]): Map<string, ChapterFingerprint> => {
    const map = new Map<string, ChapterFingerprint>();
    files.forEach(f => {
        const content = f.content || '';
        const opening = content.substring(0, 500);
        map.set(f.id, {
            chapterNumber: extractChapterNumber(opening),
            openingKeywords: extractKeywords(opening),
            openingHash: computeHash(opening),
            lineCount: content.split('\n').filter(l => l.trim().length > 0).length,
            charCount: content.length
        });
    });
    return map;
};

export const validateBatch = (
    files: FileItem[],
    results: Map<string, string>,
    config: BatchValidationConfig
): BatchValidationReport => {
    const report: BatchValidationReport = { details: new Map() };

    files.forEach(file => {
        const targetContent = results.get(file.id);
        if (!targetContent) {
            report.details.set(file.id, {
                isValid: false,
                reason: "Không có nội dung dịch",
                contentConfidence: 0,
                warnings: ["Lỗi: Trống nội dung (0%)"]
            });
            return;
        }

        const sourceConfig = config.fingerprints.get(file.id);
        const translatedChapterNum = extractChapterNumber(targetContent);
        const warnings: string[] = [];
        let confidence = 1.0;

        // Cơ bản: Kiểm tra Ratio
        const baseValidation = validateTranslationIntegrity(file.content, targetContent, config.limits, config.sourceLanguage);
        if (!baseValidation.isValid) {
            confidence -= 0.5;
            warnings.push(`Ratio Error: ${baseValidation.reason}`);
        }

        // Căn bản: Kiểm tra Cross-contamination
        if (sourceConfig) {
            if (sourceConfig.chapterNumber && translatedChapterNum) {
                if (sourceConfig.chapterNumber !== translatedChapterNum) {
                    // Có khả năng nhầm chương
                    // Check xem chapter này có map với file khác không
                    let matchOtherFile = false;
                    config.fingerprints.forEach((f, id) => {
                        if (id !== file.id && f.chapterNumber === translatedChapterNum) {
                            matchOtherFile = true;
                        }
                    });

                    if (matchOtherFile) {
                        confidence -= 0.8;
                        warnings.push(`Nghi vấn nhầm chương: Gốc là chương ${sourceConfig.chapterNumber}, nhưng dịch trả về chương ${translatedChapterNum}`);
                    } else {
                        confidence -= 0.2;
                        warnings.push(`Số chương không khớp (Gốc: ${sourceConfig.chapterNumber}, Dịch: ${translatedChapterNum})`);
                    }
                }
            } else if (!sourceConfig.chapterNumber && translatedChapterNum) {
                // Gốc không có chương, nhưng dịch trả về có chương -> coi chừng bị chập nội dung
                let matchOtherFile = false;
                config.fingerprints.forEach((f, id) => {
                    if (id !== file.id && f.chapterNumber === translatedChapterNum) {
                        matchOtherFile = true;
                    }
                });
                
                if (matchOtherFile) {
                    confidence -= 0.8;
                    warnings.push(`Nghi vấn nhảy nội dung: Gốc không có số chương, nhưng bản dịch trả về kết quả chương ${translatedChapterNum} (thuộc file khác)`);
                } else {
                    confidence -= 0.3;
                    warnings.push(`Gốc không có số chương nhưng bản dịch có số chương ${translatedChapterNum}`);
                }
            } else if (sourceConfig.chapterNumber && !translatedChapterNum) {
                confidence -= 0.2;
                warnings.push(`Gốc có số chương ${sourceConfig.chapterNumber} nhưng bản dịch không có.`);
            }
        }

        report.details.set(file.id, {
            isValid: confidence > 0.4,
            contentConfidence: confidence,
            warnings
        });
    });

    return report;
};
