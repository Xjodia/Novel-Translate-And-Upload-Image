const stripQueryAndFragment = (path: string): string =>
    path.split('#', 1)[0].split('?', 1)[0];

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

