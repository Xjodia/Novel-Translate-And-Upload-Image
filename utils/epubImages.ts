const stripQueryAndFragment = (path: string): string =>
    path.split('#', 1)[0].split('?', 1)[0];

const decodeHtmlEntities = (value: string): string => {
    if (!value) return '';
    return value
        .replace(/&nbsp;/gi, ' ')
        .replace(/&#160;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'");
};

const stripInvisibleCharacters = (value: string): string =>
    value.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ');

const cleanTextContent = (value: string): string => {
    const decoded = decodeHtmlEntities(stripInvisibleCharacters(value));
    return decoded
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

const tokenizeForMatching = (value: string): string[] => {
    const normalized = normalizeForEpubMatching(value);
    return normalized.split(/\s+/).filter(Boolean);
};

export const normalizeForEpubMatching = (value: string): string => {
    if (!value) return '';
    return decodeHtmlEntities(stripInvisibleCharacters(value))
        .replace(/<[^>]+>/g, ' ')
        .replace(/[^\p{L}\p{N}]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
};

export const extractEpubTitle = (content: string): string => {
    const titleMatch = content.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch) {
        return cleanTextContent(titleMatch[1]);
    }
    const headingMatch = content.match(/<(h1|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/i);
    if (headingMatch) {
        return cleanTextContent(headingMatch[2]);
    }
    return '';
};

export const analyzeEpubDocument = (content: string): {
    paragraphs: string[];
    imagePositions: Array<{ src: string; paragraphIndex: number }>;
} => {
    const paragraphs: string[] = [];
    const imagePositions: Array<{ src: string; paragraphIndex: number }> = [];
    const blockRegex = /<(p|div|h[1-6]|li|tr)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    const imageRegex = /<img\b[^>]*src=(['"])(.*?)\1[^>]*>/gi;
    const imageHrefRegex = /<(?:img|image)\b[^>]*xlink:href=(['"])(.*?)\1[^>]*>/gi;

    let paragraphIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(content)) !== null) {
        const [, , blockContent] = match;
        const textContent = cleanTextContent(blockContent);
        const images = Array.from(blockContent.matchAll(imageRegex));
        const xlinkImages = Array.from(blockContent.matchAll(imageHrefRegex));
        const allImages = [...images, ...xlinkImages];

        if (allImages.length > 0) {
            for (const imageMatch of allImages) {
                const src = imageMatch[2] || imageMatch[1] || '';
                if (src) imagePositions.push({ src, paragraphIndex });
            }
        }

        if (textContent) {
            paragraphs.push(textContent);
            paragraphIndex += 1;
        }
    }

    if (paragraphs.length === 0) {
        const fallbackText = cleanTextContent(content);
        if (fallbackText) paragraphs.push(fallbackText);
    }

    return { paragraphs, imagePositions };
};

export const getEpubMatchScore = (chapterText: string, docContent: string): number => {
    const chapterTitle = extractEpubTitle(chapterText);
    const docTitle = extractEpubTitle(docContent);
    const chapterTokens = tokenizeForMatching(chapterText);
    const docTokens = tokenizeForMatching(docContent);
    const docTokenSet = new Set(docTokens);
    const overlap = chapterTokens.filter(token => docTokenSet.has(token)).length;
    const titleOverlap = chapterTitle && docTitle
        ? tokenizeForMatching(chapterTitle).filter(token => new Set(tokenizeForMatching(docTitle)).has(token)).length
        : 0;
    return overlap + titleOverlap * 2;
};

export const normalizeEpubPath = (path: string): string => {
    let decoded = stripQueryAndFragment(path).replace(/\\/g, '/');
    try {
        decoded = decodeURIComponent(decoded);
    } catch {
        // Keep the original path when an EPUB contains malformed URL encoding.
    }

    const normalizedParts: string[] = [];
    for (const part of decoded.split('/')) {
        if (!part || part === '.') continue;
        if (part === '..') normalizedParts.pop();
        else normalizedParts.push(part);
    }
    return normalizedParts.join('/');
};

export const resolveEpubResourcePath = (
    documentPath: string,
    resourcePath: string
): string => {
    if (/^(?:data:|https?:|blob:)/i.test(resourcePath)) return resourcePath;
    if (resourcePath.startsWith('/')) return normalizeEpubPath(resourcePath);

    const documentDirectory = normalizeEpubPath(documentPath)
        .split('/')
        .slice(0, -1)
        .join('/');
    return normalizeEpubPath(
        documentDirectory ? `${documentDirectory}/${resourcePath}` : resourcePath
    );
};

export const findEpubResourceEntry = <T>(
    entries: Record<string, T>,
    documentPath: string,
    resourcePath: string
): [string, T] | undefined => {
    const resolvedPath = resolveEpubResourcePath(documentPath, resourcePath);
    if (/^(?:data:|https?:|blob:)/i.test(resolvedPath)) return undefined;

    if (Object.prototype.hasOwnProperty.call(entries, resolvedPath)) {
        return [resolvedPath, entries[resolvedPath]];
    }

    // EPUB paths are case-sensitive, but accept incorrectly cased EPUBs without
    // falling back to suffix matching (which made 1.png match 11.png).
    const lowerResolvedPath = resolvedPath.toLocaleLowerCase();
    const exactCaseInsensitivePath = Object.keys(entries).find(
        path => normalizeEpubPath(path).toLocaleLowerCase() === lowerResolvedPath
    );
    return exactCaseInsensitivePath
        ? [exactCaseInsensitivePath, entries[exactCaseInsensitivePath]]
        : undefined;
};

