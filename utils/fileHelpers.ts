
import JSZip from 'jszip';
import { FileItem, FileStatus, StoryInfo } from '../types';
import { formatBookStyle } from '../src/utils/text';
import * as pdfjsLib from 'pdfjs-dist';
import { REGEX_PATTERNS } from './regexPatterns';

// Configure PDF Worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs';

const padNumber = (num: number, size: number = 3): string => {
    let s = String(num);
    while (s.length < size) s = "0" + s;
    return s;
};

const sanitizeFilename = (name: string): string => {
    return name.replace(/[:/\\?%*|"<>]/g, ' ').replace(/\s+/g, ' ').trim();
};

const resolvePath = (base: string, relative: string) => {
    try { relative = decodeURIComponent(relative); } catch { /* ignore */ }
    const parts = base.split('/');
    parts.pop(); // remove filename
    const relParts = relative.split('/');
    for (const p of relParts) {
        if (p === '.') continue;
        if (p === '..') parts.pop();
        else parts.push(p);
    }
    return parts.join('/');
};

export const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};

export const base64ToFile = (base64: string, filename: string): File => {
    try {
        const arr = base64.split(',');
        const mimeMatch = arr[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'image/png';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) u8arr[n] = bstr.charCodeAt(n);
        return new File([u8arr], filename, { type: mime });
    } catch (e) {
        console.error("Lỗi chuyển đổi ảnh từ backup:", e);
        return new File([""], "error.png", { type: "image/png" });
    }
};

export const generateExportFileName = (title: string, author: string, extension: string = ""): string => {
    const safeTitle = title ? title.trim() : "Truyen_Moi";
    const safeAuthor = author ? author.trim() : "";
    let baseName = safeAuthor ? `${safeTitle}_${safeAuthor}` : safeTitle;
    baseName = baseName.replace(/[\\/:*?"<>|]/g, "").trim();
    if (!baseName) baseName = "Exported_Story";
    return extension ? `${baseName}${extension}` : baseName;
};

const cleanContentArtifacts = (content: string, enableTitleFormatting: boolean = true, enableAutoFormat: boolean = true): string => {
    if (!content) return "";
    let clean = content;
    clean = clean.replace(/^(?:###)?\s*EPUB_CHAPTER_SPLIT\s*.*$/gim, '');
    clean = clean.replace(/^Part \d+ \(Split\)$/gim, '');
    clean = clean.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    clean = formatBookStyle(clean, undefined, enableTitleFormatting, 'colon', enableAutoFormat);
    return clean.trim();
};

export const renumberFiles = (files: FileItem[], startIndex: number): FileItem[] => {
    return files.map((file, index) => {
        const currentIndex = startIndex + index;
        const paddedIndex = padNumber(currentIndex);
        const cleanName = file.name.replace(/^\d{5}\s+/, '');
        return { ...file, name: `${paddedIndex} ${cleanName}` };
    });
};

export const sortFiles = (list: FileItem[]) => { 
    const re = /(\d+)/; 
    return [...list].sort((a, b) => { 
        const aParts = a.name.split(re); 
        const bParts = b.name.split(re); 
        const len = Math.min(aParts.length, bParts.length); 
        for (let i = 0; i < len; i++) { 
            const aPart = aParts[i]; 
            const bPart = bParts[i]; 
            if (aPart === bPart) continue; 
            const aNum = parseInt(aPart, 10); 
            const bNum = parseInt(bPart, 10); 
            if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum; 
            return aPart.localeCompare(bPart); 
        } 
        return aParts.length - bParts.length; 
    }); 
};

export const getSmartSampledFiles = (files: FileItem[], sampling: { start: number, middle: number, end: number }): FileItem[] => {
    const sortedFiles = sortFiles([...files]);
    const totalFiles = sortedFiles.length;
    const requiredTotal = sampling.start + sampling.middle + sampling.end;
    
    if (totalFiles <= requiredTotal) {
        return sortedFiles;
    }

    const startBatch = sortedFiles.slice(0, sampling.start);
    const endBatch = sortedFiles.slice(-sampling.end);
    
    const midIndex = Math.floor(totalFiles / 2);
    const midStart = Math.max(sampling.start, midIndex - Math.floor(sampling.middle / 2));
    const midEnd = Math.min(totalFiles - sampling.end, midStart + sampling.middle);
    const middleBatch = sortedFiles.slice(midStart, midEnd);
    
    const uniqueMap = new Map<string, FileItem>();
    [...startBatch, ...middleBatch, ...endBatch].forEach(f => uniqueMap.set(f.id, f));
    
    return Array.from(uniqueMap.values()).sort((a, b) => {
        // Re-sort to ensure order
        const idxA = sortedFiles.findIndex(f => f.id === a.id);
        const idxB = sortedFiles.findIndex(f => f.id === b.id);
        return idxA - idxB;
    });
};

export const parseFilenameMetadata = (filename: string): { title: string, author: string } => {
    let cleanName = filename.replace(/\.(epub|zip|docx|doc|txt|rar|pdf|xhtml|html|xml)$/i, '');
    cleanName = cleanName.replace(/\s*\(\d+\)$/, '');
    const suffixRegex = /([_\-\s]+(part|tap|tập|quyen|quyển|vol|book|phan|phần|chuong|chương)[_\-\s]*\d+.*$)|([_\-\s]+(full|prc|epub|mobi|azw3|text|convert|vp|vpro).*$)/i;
    cleanName = cleanName.replace(suffixRegex, '');
    cleanName = cleanName.trim();
    let title = cleanName;
    let author = "";
    if (cleanName.includes('_')) {
        const parts = cleanName.split('_');
        if (parts.length >= 2) {
            author = parts.pop()?.trim() || "";
            title = parts.join(' ').trim();
        }
    } else if (cleanName.includes(' - ')) {
        const parts = cleanName.split(' - ');
        if (parts.length >= 2) {
            author = parts.pop()?.trim() || "";
            title = parts.join(' - ').trim();
        }
    }
    title = title.replace(/_/g, ' ').trim();
    author = author.replace(/_/g, ' ').trim();
    return { title, author };
};

export const unzipFiles = async (file: File, onProgress?: (current: number, total: number, percent: number) => void): Promise<FileItem[]> => {
  const zip = new JSZip();
  if (onProgress) onProgress(0, 0, 5);
  const loadedZip = await zip.loadAsync(file);
  const files: FileItem[] = [];
  const filePaths = Object.keys(loadedZip.files).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  const total = filePaths.length;
  const BATCH_SIZE = 50; 

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batchPaths = filePaths.slice(i, i + BATCH_SIZE);
    const batchPromises = batchPaths.map(async (relativePath) => {
        const zipEntry = loadedZip.files[relativePath];
        if (!zipEntry.dir) {
            const lowerName = zipEntry.name.toLowerCase();
            if (lowerName.endsWith('.txt') || lowerName.endsWith('.xml') || lowerName.endsWith('.html') || lowerName.endsWith('.md') || lowerName.endsWith('.xhtml')) {
                let content = await zipEntry.async('string');
                if (lowerName.endsWith('.html') || lowerName.endsWith('.xhtml') || lowerName.endsWith('.xml')) {
                    try {
                        const parser = new DOMParser();
                        const doc = parser.parseFromString(content, "text/html");
                        const scripts = doc.getElementsByTagName('script');
                        const styles = doc.getElementsByTagName('style');
                        for (let j = scripts.length - 1; j >= 0; j--) scripts[j].parentNode?.removeChild(scripts[j]);
                        for (let j = styles.length - 1; j >= 0; j--) styles[j].parentNode?.removeChild(styles[j]);
                        const text = doc.body ? doc.body.innerText : (doc.documentElement.textContent || content);
                        content = text.trim();
                    } catch (e) { console.warn("Failed to parse HTML/XHTML in zip", e); }
                }
                const pureName = zipEntry.name.split('/').pop() || zipEntry.name;
                return { id: crypto.randomUUID(), name: pureName, content: content, translatedContent: null, status: FileStatus.IDLE, retryCount: 0, originalCharCount: content.length, remainingRawCharCount: 0 } as FileItem;
            }
        }
        return null;
    });
    const batchResults = await Promise.all(batchPromises);
    batchResults.forEach(res => { if (res) files.push(res); });
    if (onProgress) {
        const currentCount = Math.min(i + BATCH_SIZE, total);
        const percent = 10 + Math.round((currentCount / total) * 90);
        onProgress(currentCount, total, percent);
    }
    await new Promise(r => setTimeout(r, 0));
  }
  if (onProgress) onProgress(total, total, 100);
  return files;
};

export const parseDocx = async (file: File): Promise<{ content: string, title?: string, author?: string }> => {
    try {
        const zip = new JSZip();
        const loadedZip = await zip.loadAsync(file);
        const xmlContent = await loadedZip.file("word/document.xml")?.async("string");
        if (!xmlContent) throw new Error("File DOCX không hợp lệ");
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlContent, "text/xml");
        const paragraphs = xmlDoc.getElementsByTagName("w:p");
        let fullText = "";
        for (let i = 0; i < paragraphs.length; i++) {
            const p = paragraphs[i];
            let pText = "";
            const runs = p.getElementsByTagName("w:r");
            for (let j = 0; j < runs.length; j++) {
                const r = runs[j];
                for (let k = 0; k < r.childNodes.length; k++) {
                    const node = r.childNodes[k];
                    if (node.nodeName === "w:t") {
                        pText += node.textContent;
                    } else if (node.nodeName === "w:br" || node.nodeName === "w:cr") {
                        pText += "\n";
                    } else if (node.nodeName === "w:tab") {
                        pText += "\t";
                    }
                }
            }
            if (pText) fullText += pText + "\n";
        }
        let title = undefined;
        let author = undefined;
        const coreXml = await loadedZip.file("docProps/core.xml")?.async("string");
        if (coreXml) {
            const coreDoc = parser.parseFromString(coreXml, "text/xml");
            const titleNode = coreDoc.getElementsByTagName("dc:title")[0] || coreDoc.getElementsByTagName("title")[0];
            const creatorNode = coreDoc.getElementsByTagName("dc:creator")[0] || coreDoc.getElementsByTagName("creator")[0];
            if (titleNode && titleNode.textContent) title = titleNode.textContent.trim();
            if (creatorNode && creatorNode.textContent) author = creatorNode.textContent.trim();
        }
        return { content: fullText.trim(), title, author };
    } catch (e: any) { throw new Error(`Lỗi đọc file DOCX: ${e.message}`, { cause: e }); }
};

export const parsePdf = async (file: File, onProgress?: (percent: number, msg: string) => void): Promise<{ content: string, files: FileItem[], title?: string, author?: string }> => {
    try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        const totalPages = pdf.numPages;
        let metaTitle = undefined;
        let metaAuthor = undefined;
        try {
            const metadata = await pdf.getMetadata();
            if (metadata.info) {
                if ((metadata.info as any).Title) metaTitle = (metadata.info as any).Title;
                if ((metadata.info as any).Author) metaAuthor = (metadata.info as any).Author;
            }
        } catch { /* ignore */ }
        const pageCache: string[] = new Array(totalPages + 1).fill("");
        const BATCH_SIZE = 10;
        for (let i = 1; i <= totalPages; i += BATCH_SIZE) {
            const end = Math.min(i + BATCH_SIZE - 1, totalPages);
            const promises = [];
            if (onProgress) onProgress(Math.round(((i - 1) / totalPages) * 70), `Đang đọc trang ${i}-${end}/${totalPages}...`);
            for (let p = i; p <= end; p++) {
                promises.push(pdf.getPage(p).then(async (page) => {
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.map((item: any) => item.str).join(' ');
                    page.cleanup();
                    if (pageText.length < 50 && textContent.items.length < 5) return `\n\n[TRANG ${p}: KHÔNG TÌM THẤY VĂN BẢN]\n`;
                    else return pageText + "\n\n";
                }));
            }
            const results = await Promise.all(promises);
            results.forEach((txt, idx) => { pageCache[i + idx] = txt; });
            await new Promise(r => setTimeout(r, 10));
        }
        if (onProgress) onProgress(80, "Đang kiểm tra mục lục...");
        const outline = await pdf.getOutline();
        const splitFiles: FileItem[] = [];
        let fullText = "";
        if (outline && outline.length > 0) {
            if (onProgress) onProgress(90, "Phát hiện mục lục! Đang chia chương...");
            const getPageIndex = async (dest: any): Promise<number> => {
                if (typeof dest === 'string') {
                    const destArray = await pdf.getDestination(dest);
                    return destArray ? await pdf.getPageIndex(destArray[0]) : -1;
                }
                else if (Array.isArray(dest)) return await pdf.getPageIndex(dest[0]);
                return -1;
            };
            const chapters: { title: string, startPage: number }[] = [];
            for (const item of outline) {
                if (item.dest) {
                    try {
                        const pageIdx = await getPageIndex(item.dest);
                        if (pageIdx >= 0) chapters.push({ title: item.title, startPage: pageIdx + 1 });
                    } catch { /* ignore */ }
                }
            }
            chapters.sort((a, b) => a.startPage - b.startPage);
            const uniqueChapters = chapters.filter((c, index, self) => index === 0 || c.startPage > self[index - 1].startPage);
            for (let i = 0; i < uniqueChapters.length; i++) {
                const current = uniqueChapters[i];
                const next = uniqueChapters[i + 1];
                const startPage = current.startPage;
                const endPage = next ? next.startPage - 1 : totalPages;
                let chapterContent = "";
                for (let p = startPage; p <= endPage; p++) chapterContent += pageCache[p] || "";
                if (chapterContent.trim().length > 0) {
                    const chapterIndex = splitFiles.length + 1;
                    let safeTitle = sanitizeFilename(current.title);
                    if (safeTitle.length > 80) safeTitle = safeTitle.substring(0, 80);
                    splitFiles.push({ id: crypto.randomUUID(), name: `${padNumber(chapterIndex)} ${safeTitle}`, content: chapterContent.trim(), translatedContent: null, status: FileStatus.IDLE, retryCount: 0, originalCharCount: chapterContent.length, remainingRawCharCount: 0 });
                }
            }
        }
        if (splitFiles.length === 0) fullText = pageCache.join("");
        if (onProgress) onProgress(100, "Hoàn tất.");
        return { content: fullText.trim(), files: splitFiles, title: metaTitle, author: metaAuthor };
    } catch (e: any) { throw new Error(`Lỗi đọc PDF: ${e.message}`, { cause: e }); }
};

export const readDocumentContent = async (file: File): Promise<string> => {
    const fileName = file.name.toLowerCase();
    if (fileName.endsWith('.docx')) {
        const result = await parseDocx(file);
        return result.content;
    } else if (fileName.endsWith('.pdf')) {
        const result = await parsePdf(file);
        if (result.files.length > 0) return result.files.map(f => f.content).join("\n\n");
        return result.content;
    } else {
        return await readFileAsText(file);
    }
};

export const splitContentByRegex = (content: string, customRegex?: string): FileItem[] => {
    // UPDATED: Use Universal Regex Pattern if custom is not provided
    const regex = customRegex ? new RegExp(customRegex, 'im') : REGEX_PATTERNS.UNIVERSAL_CHAPTER_MATCH;
    const inlineRegex = customRegex ? new RegExp(customRegex, 'i') : REGEX_PATTERNS.INLINE_CHAPTER_MATCH;
    
    const cleanSource = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const rawLines = cleanSource.split('\n');
    const preprocessedLines: string[] = [];
    
    // Tiền xử lý: Bẻ tách tiêu đề bị dính inline với văn bản đoạn trước
    for (const rawLine of rawLines) {
        const trimmed = rawLine.trim();
        if (!trimmed) {
            preprocessedLines.push(rawLine);
            continue;
        }
        
        // Nếu đã là một dòng ngắn báo hiệu chương hoặc khớp chính xác thì kệ nó
        if (regex.test(trimmed) && trimmed.length < 120) {
            preprocessedLines.push(rawLine);
            continue;
        }
        
        // Dính inline
        const match = trimmed.match(inlineRegex);
        if (match && match.index && match.index > 0) {
            // Check to avoid breaking quotes or brackets if possible, optional logic
            const before = rawLine.substring(0, rawLine.indexOf(match[0])).trimEnd();
            const chapterPart = rawLine.substring(rawLine.indexOf(match[0]));
            if (before) {
                preprocessedLines.push(before);
            }
            preprocessedLines.push(chapterPart);
        } else {
            preprocessedLines.push(rawLine);
        }
    }
    
    const lines = preprocessedLines;
    const files: FileItem[] = [];
    let currentBuffer: string[] = [];
    let currentTitle = "Mở đầu / Giới thiệu";
    
    const finalizeChapter = (title: string, buffer: string[]) => {
        if (buffer.length === 0) return;
        if (buffer.length > 0 && /^(?:###)?\s*EPUB_CHAPTER_SPLIT/.test(buffer[0])) buffer.shift();
        const rawContent = buffer.join('\n').trim();
        if (rawContent.length < 30) return; // Skip ghost chapters
        let safeTitle = sanitizeFilename(title).replace(/^###EPUB_CHAPTER_SPLIT###\s*/, '').replace(/^[\*\->=\s]+/, '').trim();
        // Add space after chapter if missing (for Chinese/Vietnamese)
        safeTitle = safeTitle.replace(/^(第\s*[0-9０-９零一二三四五六七八九十百千万萬兩两]+\s*[章話節回幕卷部]|Chương\s*\d+|Hồi\s*\d+|Tiết\s*\d+|Quyển\s*\d+|Tập\s*\d+|Phần\s*\d+)(?=[^\s:：\-])/i, '$1 ');
        
        if (safeTitle.length > 80) safeTitle = safeTitle.substring(0, 80) + "...";
        // Index is files.length + 1
        const index = files.length + 1;
        if (!safeTitle) safeTitle = `Chương ${index}`;
        files.push({ id: crypto.randomUUID(), name: `${padNumber(index)} ${safeTitle}`, content: rawContent, translatedContent: null, status: FileStatus.IDLE, retryCount: 0, originalCharCount: rawContent.length, remainingRawCharCount: 0 });
    };
    
    for (const line of lines) {
        const trimmedLine = line.trim();
        if (!trimmedLine) { currentBuffer.push(line); continue; }
        const cleanLine = trimmedLine.replace(/^[\s\*\->=\+]+/, '');
        if (regex.test(cleanLine)) {
            if (currentBuffer.length > 0) {
                finalizeChapter(currentTitle, currentBuffer);
            }
            currentTitle = cleanLine;
            currentBuffer = [line]; 
        } else {
            currentBuffer.push(line);
        }
    }
    finalizeChapter(currentTitle, currentBuffer);
    
    if (files.length === 0 && cleanSource.length > 0) {
         files.push({ id: crypto.randomUUID(), name: "00001 Toàn Văn (Không tách được)", content: cleanSource, translatedContent: null, status: FileStatus.IDLE, retryCount: 0, originalCharCount: cleanSource.length, remainingRawCharCount: 0 });
    }
    return files;
};

export const splitContentByLength = (content: string, charLimit: number = 6000, mode: 'preserve' | 'reindex' = 'preserve', embedTitleAnchor: boolean = false): FileItem[] => {
    let cleanSource = content.replace(/^(?:###)?\s*EPUB_CHAPTER_SPLIT\s*.*$/gim, '');
    
    if (embedTitleAnchor && mode === 'preserve') {
        const regex = REGEX_PATTERNS.UNIVERSAL_CHAPTER_MATCH;
        const lines = cleanSource.split('\n');
        cleanSource = lines.map(line => {
            if (line.trim() && regex.test(line.replace(/^[\s\*\->=\+]+/, ''))) {
                return `__TITLE_ANCHOR__: ${line.trim()}`;
            }
            return line;
        }).join('\n');
    }

    const files: FileItem[] = [];
    let currentIndex = 0;
    let partCount = 1;
    const totalLen = cleanSource.length;
    while (currentIndex < totalLen) {
        let endIndex = Math.min(currentIndex + charLimit, totalLen);
        if (endIndex < totalLen) {
            const nextNewline = cleanSource.indexOf('\n', endIndex);
            if (nextNewline !== -1 && (nextNewline - endIndex) < 500) endIndex = nextNewline + 1; 
            else {
                 const prevNewline = cleanSource.lastIndexOf('\n', endIndex);
                 if (prevNewline > currentIndex) endIndex = prevNewline + 1;
            }
        }
        const chunkText = cleanSource.substring(currentIndex, endIndex).trim(); 
        if (chunkText.length > 0) {
             let finalContent = chunkText;
             let finalName = "";
             if (mode === 'reindex') {
                 const header = `Chương ${partCount}`;
                 finalName = `${padNumber(partCount)} ${header}`;
                 finalContent = `${header}\n\n${chunkText}`;
             } else {
                 finalName = `${padNumber(partCount)} Part ${partCount} (Split)`;
             }
             files.push({ id: crypto.randomUUID(), name: finalName, content: finalContent, translatedContent: null, status: FileStatus.IDLE, retryCount: 0, originalCharCount: chunkText.length, remainingRawCharCount: 0 });
            partCount++;
        }
        currentIndex = endIndex;
    }
    return files;
};

export const parseEpub = async (file: File, onProgress?: (current: number, total: number, percent: number) => void): Promise<{ files: FileItem[], info: Partial<StoryInfo>, coverBlob: Blob | null, needsSplit: boolean }> => {
  const zip = new JSZip();
  if (onProgress) onProgress(0, 0, 5);
  const loadedZip = await zip.loadAsync(file);
  if (onProgress) onProgress(0, 0, 15);
  const containerXml = await loadedZip.file("META-INF/container.xml")?.async("string");
  if (!containerXml) throw new Error("File EPUB lỗi: Không tìm thấy META-INF/container.xml");
  const parser = new DOMParser();
  const containerDoc = parser.parseFromString(containerXml, "text/xml");
  const rootFileNode = containerDoc.getElementsByTagName("rootfile")[0];
  const opfPath = rootFileNode?.getAttribute("full-path");
  if (!opfPath) throw new Error("File EPUB lỗi: Không tìm thấy file gốc (rootfile)");
  const opfContent = await loadedZip.file(opfPath)?.async("string");
  if (!opfContent) throw new Error(`File EPUB lỗi: Không tìm thấy file OPF`);
  const opfDoc = parser.parseFromString(opfContent, "text/xml");
  const { title: fnTitle, author: fnAuthor } = parseFilenameMetadata(file.name);
  const getMetaText = (tag: string) => {
      const el = opfDoc.getElementsByTagNameNS("http://purl.org/dc/elements/1.1/", tag)[0] || opfDoc.getElementsByTagName("dc:" + tag)[0] || opfDoc.getElementsByTagName(tag)[0];
      return el ? el.textContent?.trim() || "" : "";
  };
  let metadataTitle = getMetaText("title");
  let metadataAuthor = getMetaText("creator");
  const isGeneric = (s: string) => !s || s.trim() === "" || /^(unknown|untitled|ebook|sách|truyện|no title|generated by|calibre|author)$/i.test(s.trim());
  if (isGeneric(metadataTitle)) metadataTitle = fnTitle;
  if (isGeneric(metadataAuthor)) metadataAuthor = fnAuthor;
  const opfDir = opfPath.substring(0, opfPath.lastIndexOf('/'));
  const getFullPath = (href: string) => opfDir ? `${opfDir}/${href}` : href;
  const manifestItems = opfDoc.getElementsByTagName("item");
  const manifest: Record<string, string> = {};
  let coverHref: string | null = null;
  let metaCoverId: string | null = null;
  const metaElements = opfDoc.getElementsByTagName("meta");
  for(let i=0; i<metaElements.length; i++) { if(metaElements[i].getAttribute("name") === "cover") { metaCoverId = metaElements[i].getAttribute("content"); break; } }
  const imageCandidates: {href: string, id: string}[] = [];
  for (let i = 0; i < manifestItems.length; i++) {
    const item = manifestItems[i];
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    if (id && href) {
        manifest[id] = href;
        if (/\.(jpg|jpeg|png|webp|gif)$/i.test(href)) imageCandidates.push({ href, id });
        if (item.getAttribute("properties")?.includes("cover-image")) coverHref = href;
    }
  }
  if (!coverHref && metaCoverId && manifest[metaCoverId]) coverHref = manifest[metaCoverId];
  if (!coverHref && imageCandidates.length > 0) coverHref = imageCandidates[0].href;
  let coverBlob: Blob | null = null;
  if (coverHref) {
      const coverFile = loadedZip.file(getFullPath(coverHref));
      if (coverFile) coverBlob = await coverFile.async("blob");
  }
  const spineItems = opfDoc.getElementsByTagName("itemref");
  
  // Parse TOC
  const tocItems: { title: string, href: string, barePath: string, fragment: string | null }[] = [];
  let tocHref: string | null = null;
  const tocId = opfDoc.getElementsByTagName("spine")[0]?.getAttribute("toc");
  if (tocId && manifest[tocId]) {
      tocHref = manifest[tocId];
  } else {
      for (let i = 0; i < manifestItems.length; i++) {
          if (manifestItems[i].getAttribute("properties")?.includes("nav")) {
              tocHref = manifestItems[i].getAttribute("href");
              break;
          }
      }
  }

  if (tocHref) {
      const tocContent = await loadedZip.file(getFullPath(tocHref))?.async("string");
      if (tocContent) {
          const tocFullPath = getFullPath(tocHref);
          if (tocHref.endsWith('.ncx')) {
              const ncxDoc = parser.parseFromString(tocContent, "text/xml");
              const navPoints = ncxDoc.getElementsByTagName("navPoint");
              const pointsArray = Array.from(navPoints);
              pointsArray.sort((a, b) => {
                  const orderA = parseInt(a.getAttribute("playOrder") || "0");
                  const orderB = parseInt(b.getAttribute("playOrder") || "0");
                  return orderA - orderB;
              });
              for (const np of pointsArray) {
                  const text = np.getElementsByTagName("text")[0]?.textContent?.trim() || `Chương ${tocItems.length + 1}`;
                  const src = np.getElementsByTagName("content")[0]?.getAttribute("src");
                  if (src) {
                      const fullSrc = resolvePath(tocFullPath, src);
                      const [barePath, fragment] = fullSrc.split('#');
                      tocItems.push({ title: text, href: fullSrc, barePath, fragment: fragment || null });
                  }
              }
          } else {
              const navDoc = parser.parseFromString(tocContent, "text/html");
              const aTags = navDoc.querySelectorAll("nav[epub\\:type='toc'] a, nav[type='toc'] a, .toc a, #toc a");
              for (let i = 0; i < aTags.length; i++) {
                  const a = aTags[i];
                  const text = a.textContent?.trim() || `Chương ${tocItems.length + 1}`;
                  const href = a.getAttribute("href");
                  if (href) {
                      const fullSrc = resolvePath(tocFullPath, href);
                      const [barePath, fragment] = fullSrc.split('#');
                      tocItems.push({ title: text, href: fullSrc, barePath, fragment: fragment || null });
                  }
              }
          }
      }
  }

  const tocByFile = new Map<string, typeof tocItems>();
  for (const item of tocItems) {
      if (!tocByFile.has(item.barePath)) tocByFile.set(item.barePath, []);
      tocByFile.get(item.barePath)!.push(item);
  }

  const rawFiles: FileItem[] = [];
  const processedPaths = new Set<string>();
  const totalSpine = spineItems.length;
  const BATCH_SIZE = 50; 
  for (let i = 0; i < totalSpine; i += BATCH_SIZE) {
    const batchSpine = Array.from(spineItems).slice(i, i + BATCH_SIZE);
    const itemsToProcess: { barePath: string, index: number }[] = [];
    for(const itemRef of batchSpine) {
        const idref = itemRef.getAttribute("idref");
        if (!idref || !manifest[idref]) continue;
        const fullPath = getFullPath(manifest[idref]);
        const barePath = fullPath.split('#')[0];
        if (!processedPaths.has(barePath)) {
            processedPaths.add(barePath);
            itemsToProcess.push({ barePath, index: 0 }); 
        }
    }
    const contentPromises = itemsToProcess.map(async (item) => {
        const fileContent = await loadedZip.file(item.barePath)?.async("string");
        if (!fileContent) return null;
        
        const fileToc = tocByFile.get(item.barePath);
        
        // Pre-process HTML to ensure block elements are separated by newlines
        const processedContent = fileContent
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n</$1>')
            .replace(/<(p|div|h[1-6]|li|tr)[^>]*>/gi, '\n<$1>');
            
        const htmlDoc = parser.parseFromString(processedContent, "text/html");
        const scripts = htmlDoc.getElementsByTagName('script');
        const styles = htmlDoc.getElementsByTagName('style');
        for (let j = scripts.length - 1; j >= 0; j--) scripts[j].parentNode?.removeChild(scripts[j]);
        for (let j = styles.length - 1; j >= 0; j--) styles[j].parentNode?.removeChild(styles[j]);
        
        if (fileToc && fileToc.length > 0) {
            const MARKER = "___EPUB_CHAPTER_SPLIT_MARKER___";
            let hasMarkers = false;
            for (let i = 0; i < fileToc.length; i++) {
                const t = fileToc[i];
                if (t.fragment) {
                    const el = htmlDoc.getElementById(t.fragment) || htmlDoc.querySelector(`[name="${t.fragment}"]`);
                    if (el) {
                        const markerNode = htmlDoc.createTextNode(`\n\n${MARKER}\n\n${t.title}\n\n${MARKER}\n\n`);
                        el.parentNode?.insertBefore(markerNode, el);
                        hasMarkers = true;
                    }
                }
            }
            
            let rawText = htmlDoc.body ? htmlDoc.body.textContent : (htmlDoc.documentElement.textContent || "");
            rawText = rawText?.replace(/\n\s*\n/g, '\n\n').trim() || "";
            
            if (hasMarkers) {
                const parts = rawText.split(MARKER);
                const extracted: { rawText: string, extractedTitle: string }[] = [];
                
                if (parts[0].trim()) {
                    const title = fileToc[0].fragment ? "Phần đầu" : fileToc[0].title;
                    extracted.push({ rawText: parts[0].trim(), extractedTitle: title });
                }
                
                for (let i = 1; i < parts.length; i += 2) {
                    const title = parts[i];
                    const text = parts[i+1]?.trim() || "";
                    if (text) {
                        extracted.push({ rawText: text, extractedTitle: title });
                    }
                }
                return extracted;
            } else {
                const extractedTitle = fileToc[0]?.title || htmlDoc.querySelector("title")?.textContent?.trim() || htmlDoc.querySelector("h1")?.textContent?.trim();
                return [{ rawText, extractedTitle }];
            }
        } else {
            let rawText = htmlDoc.body ? htmlDoc.body.textContent : (htmlDoc.documentElement.textContent || "");
            rawText = rawText?.replace(/\n\s*\n/g, '\n\n').trim() || "";
            if (!rawText) return null;
            let extractedTitle = htmlDoc.querySelector("title")?.textContent?.trim();
            if (!extractedTitle) extractedTitle = htmlDoc.querySelector("h1")?.textContent?.trim();
            return [{ rawText, extractedTitle }];
        }
    });
    const contents = await Promise.all(contentPromises);
    contents.forEach((dataArray) => {
        if (dataArray) {
            dataArray.forEach(data => {
                if (data && data.rawText) {
                    const chapterIndex = rawFiles.length + 1;
                    let displayTitle = data.extractedTitle ? sanitizeFilename(data.extractedTitle) : `Chương ${chapterIndex}`;
                    if (displayTitle.length > 60) displayTitle = displayTitle.substring(0, 60) + "...";
                    rawFiles.push({ id: crypto.randomUUID(), name: `${padNumber(chapterIndex)} ${displayTitle}`, content: data.rawText, translatedContent: null, status: FileStatus.IDLE, retryCount: 0, originalCharCount: data.rawText.length, remainingRawCharCount: 0 });
                }
            });
        }
    });
    if (onProgress) {
        const currentCount = Math.min(i + BATCH_SIZE, totalSpine);
        const percent = 20 + Math.round((currentCount / totalSpine) * 80);
        onProgress(currentCount, totalSpine, percent);
    }
    await new Promise(r => setTimeout(r, 0));
  }
  const hasHugeFile = rawFiles.some(f => f.content.length > 10000);
  const avgChars = rawFiles.length > 0 ? rawFiles.reduce((a,b)=>a+b.content.length,0)/rawFiles.length : 0;
  const needsSplit = hasHugeFile || (rawFiles.length > 10 && avgChars < 300);
  if (onProgress) onProgress(totalSpine, totalSpine, 100);
  return { files: rawFiles, info: { title: metadataTitle, author: metadataAuthor }, coverBlob, needsSplit };
};

export const createMergedFile = (files: FileItem[], enableTitleFormatting: boolean = true, enableAutoFormat: boolean = true): string => {
  const sortedFiles = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  return sortedFiles.filter((f) => !!f.translatedContent)
    .map((f) => cleanContentArtifacts(f.translatedContent || "", enableTitleFormatting, enableAutoFormat).trim())
    .join('\n\n'); 
};

export const downloadRawAsZip = async (files: FileItem[], filename: string, splitCount: number = 1, onProgress?: (percent: number, msg: string) => void, enableTitleFormatting: boolean = true, enableAutoFormat: boolean = true) => {
    const sortedFiles = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    if (onProgress) onProgress(0, "Đang chuẩn bị dữ liệu...");
    
    if (splitCount <= 1) {
        const zip = new JSZip();
        sortedFiles.forEach((f, index) => {
            let safeName = sanitizeFilename(f.name);
            if (!safeName.toLowerCase().endsWith('.txt')) safeName += '.txt';
            zip.file(safeName, cleanContentArtifacts(f.content, enableTitleFormatting, enableAutoFormat));
            if (onProgress && index % 10 === 0) onProgress(Math.round((index / sortedFiles.length) * 20), `Đang thêm file: ${safeName}`);
        });
        if (onProgress) onProgress(20, "Đang nén file Zip...");
        const blob = await zip.generateAsync({ type: "blob" }, (metadata) => { if (onProgress) onProgress(20 + Math.round(metadata.percent * 0.8), `Đang nén: ${Math.round(metadata.percent)}%`); });
        if (onProgress) onProgress(100, "Tải xuống...");
        const element = document.createElement('a');
        const url = URL.createObjectURL(blob);
        element.href = url;
        element.download = filename.endsWith('.zip') ? filename : `${filename}.zip`;
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
        URL.revokeObjectURL(url);
    } else {
        const masterZip = new JSZip();
        const filesPerPart = Math.ceil(sortedFiles.length / splitCount);
        
        for (let i = 0; i < splitCount; i++) {
            const startIdx = i * filesPerPart;
            const endIdx = Math.min((i + 1) * filesPerPart, sortedFiles.length);
            if (startIdx >= sortedFiles.length) break;
            
            const partFiles = sortedFiles.slice(startIdx, endIdx);
            const partZip = new JSZip();
            
            partFiles.forEach(f => {
                let safeName = sanitizeFilename(f.name);
                if (!safeName.toLowerCase().endsWith('.txt')) safeName += '.txt';
                partZip.file(safeName, cleanContentArtifacts(f.content, enableTitleFormatting, enableAutoFormat));
            });
            
            if (onProgress) onProgress(Math.round(((i + 1) / splitCount) * 40), `Đang nén phần ${i + 1}/${splitCount}`);
            
            const partBlob = await partZip.generateAsync({ type: "blob" });
            const partName = filename.endsWith('.zip') ? `${filename.slice(0, -4)}_Part${i + 1}.zip` : `${filename}_Part${i + 1}.zip`;
            masterZip.file(partName, partBlob);
        }
        
        if (onProgress) onProgress(50, "Đang nén file tổng...");
        const masterBlob = await masterZip.generateAsync({ type: "blob" }, (metadata) => { if (onProgress) onProgress(50 + Math.round(metadata.percent * 0.5), `Đang nén tổng: ${Math.round(metadata.percent)}%`); });
        
        if (onProgress) onProgress(100, "Tải xuống...");
        const element = document.createElement('a');
        const url = URL.createObjectURL(masterBlob);
        element.href = url;
        element.download = filename.endsWith('.zip') ? filename : `${filename}.zip`;
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
        URL.revokeObjectURL(url);
    }
};

export const downloadTranslatedAsZip = async (files: FileItem[], filename: string, onProgress?: (percent: number, msg: string) => void, enableTitleFormatting: boolean = true, enableAutoFormat: boolean = true) => {
    const zip = new JSZip();
    const sortedFiles = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    if (onProgress) onProgress(0, "Đang chuẩn bị...");
    const readyFiles = sortedFiles.filter(f => !!f.translatedContent);
    if (readyFiles.length === 0) throw new Error("Chưa có chương nào được dịch để tải.");
    readyFiles.forEach((f, index) => {
        let safeName = sanitizeFilename(f.name);
        if (!safeName.toLowerCase().endsWith('.txt')) safeName += '.txt';
        zip.file(safeName, cleanContentArtifacts(f.translatedContent!, enableTitleFormatting, enableAutoFormat));
        if (onProgress && index % 10 === 0) onProgress(Math.round((index / readyFiles.length) * 20), `Đang thêm: ${safeName}`);
    });
    if (onProgress) onProgress(20, "Đang nén file Zip...");
    const blob = await zip.generateAsync({ type: "blob" }, (metadata) => { if (onProgress) onProgress(20 + Math.round(metadata.percent * 0.8), `Đang nén: ${Math.round(metadata.percent)}%`); });
    if (onProgress) onProgress(100, "Tải xuống...");
    const element = document.createElement('a');
    const url = URL.createObjectURL(blob);
    element.href = url;
    element.download = filename.endsWith('.zip') ? filename : `${filename}.zip`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    URL.revokeObjectURL(url);
};

export const createMergedRawFile = (files: FileItem[], enableTitleFormatting: boolean = true, enableAutoFormat: boolean = true): string => {
  const sortedFiles = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  return sortedFiles.map((f) => cleanContentArtifacts(f.content, enableTitleFormatting, enableAutoFormat).trim()).join('\n\n'); 
};

export const downloadTextFile = (filename: string, content: string) => {
  const element = document.createElement('a');
  const file = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  element.href = url;
  element.download = filename;
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
  URL.revokeObjectURL(url);
};

export const downloadJsonFile = (filename: string, data: any) => {
  const element = document.createElement('a');
  const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  element.href = url;
  element.download = filename;
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
  URL.revokeObjectURL(url);
};

export const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const buffer = e.target?.result as ArrayBuffer;
      if (!buffer) { resolve(""); return; }
      
      try {
        // Mặc định thử giải mã utf-8 trước, bật fatal để ném lỗi nếu không phải utf-8
        const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
        resolve(utf8Decoder.decode(buffer));
        return;
      } catch (err) {
        // Nếu không phải utf-8, thử các bảng mã truyện thông dụng (Trung, Hàn, Nhật...)
        const candidates = ['gb18030', 'big5', 'euc-kr', 'shift_jis', 'windows-1252'];
        for (const enc of candidates) {
          try {
            const decoder = new TextDecoder(enc, { fatal: true });
            resolve(decoder.decode(buffer));
            return;
          } catch (e2) { continue; }
        }
        // Fallback cuối nếu tất cả thất bại (thường là gbk/gb18030 cho truyện Trung)
        const fallbackDecoder = new TextDecoder('utf-8');
        resolve(fallbackDecoder.decode(buffer));
      }
    };
    reader.onerror = (e) => reject(e);
    reader.readAsArrayBuffer(file);
  });
};

import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';

export const downloadDocxFile = async (filename: string, files: FileItem[], storyInfo: StoryInfo, onProgress?: (percent: number) => void) => {
  const sortedFiles = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  if (sortedFiles.length === 0) throw new Error("Không có chương nào để xuất DOCX");

  const doc = new Document({
    creator: storyInfo.author || "Unknown Author",
    title: storyInfo.title || "Unknown Title",
    description: storyInfo.summary || "",
    sections: [{
      properties: {},
      children: [
        new Paragraph({
          text: storyInfo.title || "Unknown Title",
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          text: `Tác giả: ${storyInfo.author || "Unknown Author"}`,
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({ text: "" }), // Empty line
        ...sortedFiles.flatMap((file, index) => {
          if (onProgress) onProgress(Math.round((index / sortedFiles.length) * 100));
          const content = cleanContentArtifacts(file.translatedContent || file.content, storyInfo.enableTitleFormatting !== false, storyInfo.enableAutoFormat !== false);
          const paragraphs = content.split('\n').filter(l => l.trim() !== '').map(line => new Paragraph({
            children: [new TextRun(line.trim())],
            spacing: { line: 360, lineRule: "auto", after: 480 },
          }));
          return [
            new Paragraph({
              text: file.name,
              heading: HeadingLevel.HEADING_1,
              pageBreakBefore: index > 0,
            }),
            ...paragraphs
          ];
        })
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  const element = document.createElement('a');
  const url = URL.createObjectURL(blob);
  element.href = url;
  element.download = filename;
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
  URL.revokeObjectURL(url);
};

export const downloadEpubFile = (filename: string, blob: Blob) => {
  const element = document.createElement('a');
  const url = URL.createObjectURL(blob);
  element.href = url;
  element.download = filename;
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
  URL.revokeObjectURL(url);
};

const escapeXml = (unsafe: string) => {
  if (!unsafe) return "";
  // Strip invalid XML control characters that cause Google Play Books to reject the EPUB
  // eslint-disable-next-line no-control-regex
  const cleaned = unsafe.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  return cleaned.replace(/[<>&'"]/g, (c) => {
    switch (c) { case '<': return '&lt;'; case '>': return '&gt;'; case '&': return '&amp;'; case '\'': return '&apos;'; case '"': return '&quot;'; default: return c; }
  });
};

export const generateEpub = async (files: FileItem[], storyInfo: StoryInfo, coverImage: File | null, epubDescription: string = "", onProgress?: (percent: number) => void): Promise<Blob> => {
  const zip = new JSZip();
  const sortedFiles = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  if (sortedFiles.length === 0) throw new Error("Không có chương nào để tạo EPUB");
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  const title = storyInfo.title || "Unknown Title";
  const author = storyInfo.author || "Unknown Author";
  const uuidVal = crypto.randomUUID();
  const date = new Date().toISOString().split('T')[0];
  // Google Play Books requires EXACTLY CCYY-MM-DDThh:mm:ssZ (no fractional seconds)
  const timestamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z'); 
  const oebps = zip.folder("OEBPS");
  if (!oebps) throw new Error("Lỗi tạo thư mục OEBPS");
  const metaInf = zip.folder("META-INF");
  metaInf?.file("container.xml", `<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  let coverManifest = "";
  let coverMeta = "";
  let coverImgFilename = "";
  if (coverImage) {
      const ext = coverImage.name ? coverImage.name.split('.').pop() || 'jpg' : 'jpg';
      const mimeType = coverImage.type || (ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg');
      coverImgFilename = `Images/cover.${ext}`;
      coverManifest = `<item id="cover-image" href="${coverImgFilename}" media-type="${mimeType}" properties="cover-image"/>`;
      coverMeta = `<meta name="cover" content="cover-image" />`;
      try {
          const arrayBuffer = await coverImage.arrayBuffer();
          oebps.file(coverImgFilename, arrayBuffer);
      } catch (e) {
          console.warn("Could not read cover image as arrayBuffer, falling back to blob", e);
          oebps.file(coverImgFilename, coverImage);
      }
  }
  oebps.file("Styles/style.css", `body{font-family:"Times New Roman",serif;font-size:12px;margin:0;padding:2%;line-height:1.5;}h1,h2{font-family:"Times New Roman",serif;font-size:1.5em;font-weight:normal;font-style:normal;text-align:left;margin:1em 0;page-break-after:avoid;page-break-before:always;}p{text-indent:0;margin:0;margin-bottom:2em;text-align:left;}img{max-width:100%;height:auto;display:block;margin:1em 0;}em{font-style:normal;color:inherit;}.intro-container{text-align:left;margin-top:3em;}.intro-title{font-size:1.5em;font-weight:normal;margin-bottom:0.5em;}.intro-author{font-size:1em;font-style:normal;margin-bottom:1em;}.intro-genres{font-size:1em;font-style:normal;margin-bottom:2em;}`);
  const manifestItems: string[] = [];
  const spineItems: string[] = [];
  const navPoints: string[] = []; 
  const navLinks: string[] = [];
  
  // Pack embedded base64 images. The basename is an invariant: a source image
  // named 20.png must still be named 20.png in the exported EPUB. If different
  // chapters contain different images with the same basename, isolate the later
  // image in a chapter directory instead of renaming the file itself.
  const packagedImages = new Map<string, string>();
  const packagedImageNamesByFile = new Map<string, Map<string, string>>();
  let imageManifestIndex = 0;
  for (let fileIndex = 0; fileIndex < sortedFiles.length; fileIndex++) {
      const file = sortedFiles[fileIndex];
      if (file.images) {
          for (const [imgName, dataUrl] of Object.entries(file.images)) {
              let packagedName = imgName.replace(/\\/g, '/').split('/').pop() || imgName;
              const existingData = packagedImages.get(packagedName);
              if (existingData !== undefined && existingData !== dataUrl) {
                  const originalBasename = packagedName;
                  packagedName = `chapter-${fileIndex + 1}/${originalBasename}`;
                  let collisionIndex = 2;
                  while (
                      packagedImages.has(packagedName) &&
                      packagedImages.get(packagedName) !== dataUrl
                  ) {
                      packagedName =
                          `chapter-${fileIndex + 1}-${collisionIndex}/${originalBasename}`;
                      collisionIndex++;
                  }
              }

              if (!packagedImageNamesByFile.has(file.id)) {
                  packagedImageNamesByFile.set(file.id, new Map());
              }
              packagedImageNamesByFile.get(file.id)!.set(imgName, packagedName);

              if (!packagedImages.has(packagedName)) {
                  packagedImages.set(packagedName, dataUrl);
                  const base64Data = dataUrl.split(',')[1];
                  const ext = packagedName.split('.').pop()?.toLowerCase() || 'png';
                  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : (ext === 'gif' ? 'image/gif' : 'image/png');
                  oebps.file(`Images/${packagedName}`, base64Data, {base64: true});
                  imageManifestIndex++;
                  manifestItems.push(`<item id="img-${imageManifestIndex}" href="Images/${escapeXml(packagedName)}" media-type="${mime}"/>`);
              }
          }
      }
  }

  const introFilename = "Text/intro.xhtml";
  const coverHtml = coverImgFilename ? `<div style="text-align:center"><img src="../${coverImgFilename}" alt="Cover" style="max-height:50vh" /></div>` : "";
  const tagsHtml = storyInfo.genres.map(g => escapeXml(g)).join(' - ');
  const formattedDescription = epubDescription.split('\n').map(l => l.trim()).filter(l => l).map(l => `<p>${escapeXml(l)}</p>`).join('');
  const introXhtml = `<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" lang="vi"><head><title>Giới Thiệu</title><link href="../Styles/style.css" rel="stylesheet" type="text/css"/></head><body><section class="intro-container">${coverHtml}<h1 class="intro-title">${escapeXml(title)}</h1><div class="intro-author">${escapeXml(author)}</div><div class="intro-genres">${tagsHtml}</div><hr/><h3>Giới Thiệu</h3><div style="text-align: justify; margin-top: 1.5em;">${formattedDescription}</div></section></body></html>`;
  oebps.file(introFilename, introXhtml);
  manifestItems.push(`<item id="intro" href="${introFilename}" media-type="application/xhtml+xml"/>`);
  spineItems.push(`<itemref idref="intro"/>`);
  navPoints.push(`<navPoint id="nav-intro" playOrder="1"><navLabel><text>Giới Thiệu</text></navLabel><content src="${introFilename}"/></navPoint>`);
  navPoints.push(`<navPoint id="nav-toc" playOrder="2"><navLabel><text>Mục Lục</text></navLabel><content src="Text/nav.xhtml"/></navPoint>`);
  navLinks.push(`<li><a href="intro.xhtml">Giới Thiệu</a></li>`);
  // Precalculate clean contents and determine where Chapter 1 starts
  const epubsFiles: {
      content: string,
      lines: string[],
      imageNames: Map<string, string>
  }[] = [];
  for (let i = 0; i < sortedFiles.length; i++) {
      const file = sortedFiles[i];
      const rawContent = file.translatedContent || file.content || "";
      const content = cleanContentArtifacts(rawContent, storyInfo.enableTitleFormatting !== false, storyInfo.enableAutoFormat !== false);
      if (!content.trim()) continue;
      const lines = content.split('\n').map(l => l.trim()).filter(l => l);
      if (lines.length > 0) {
          epubsFiles.push({
              content,
              lines,
              imageNames: packagedImageNamesByFile.get(file.id) || new Map()
          });
      }
  }

  let startIndex = 0;
  for (let i = 0; i < Math.min(100, epubsFiles.length); i++) {
      const firstLine = epubsFiles[i].lines[0];
      if (/Chương\s+\d+/i.test(firstLine)) {
          startIndex = i;
          break;
      }
  }

  const totalFiles = epubsFiles.length;
  const updateStep = Math.max(20, Math.floor(totalFiles / 20));
  
  for (let i = 0; i < totalFiles; i++) {
      if (i % updateStep === 0) { if (onProgress) onProgress(Math.round((i / totalFiles) * 80)); await new Promise(resolve => setTimeout(resolve, 0)); }
      
      const { lines, imageNames } = epubsFiles[i];
      const chapterId = `ch${i + 1}`;
      const filename = `Text/${chapterId}.xhtml`;
      
      // Always treat first line as title
      let displayTitle = lines[0]; 
      const bodyLines = lines.slice(1);
      
      const isBeforeStart = i < startIndex;
      
      if (!isBeforeStart) {
          const chapterCounter = i - startIndex + 1;
          let restOfTitle = displayTitle;
          
          const match = displayTitle.match(/^(?:(?:Tập|Quyển|Phần)\s*\d+\s*[-:]?\s*)?(?:Chương|Ngoại\s*chương|Phụ\s*chương|Phiên\s*ngoại|Tiết|Hồi|Phần|Quyển|Tập)\s+\d+\s*[-:—]*\s*(.*)$/i);
          if (match) {
              restOfTitle = match[1];
          } else {
              const match2 = displayTitle.match(/^.*Chương\s+\d+\s*[-:—]*\s*(.*)$/i);
              if (match2) {
                  restOfTitle = match2[1];
              }
          }
          
          if (restOfTitle) {
              displayTitle = `Chương ${chapterCounter}: ${restOfTitle}`;
          } else {
              displayTitle = `Chương ${chapterCounter}`;
          }
      }
      
      // Process lines into HTML
      const htmlBody = bodyLines.map(l => {
          let safe = escapeXml(l);
          safe = safe.replace(/\[IMG\s+src=&quot;([^&]+)&quot;\]/gi, (match, src) => {
              const packagedName = imageNames.get(src) || src;
              return `</p><div style="text-align:center; margin: 1em 0;"><img src="../Images/${escapeXml(packagedName)}" alt="image" /></div><p>`;
          });
          return `<p>${safe}</p>`;
      }).join('').replace(/<p><\/p>/g, '');

      const xhtml = `<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" lang="vi"><head><title>${escapeXml(displayTitle)}</title><link href="../Styles/style.css" rel="stylesheet" type="text/css"/></head><body><h2>${escapeXml(displayTitle)}</h2>${htmlBody}</body></html>`;
      oebps.file(filename, xhtml);
      manifestItems.push(`<item id="${chapterId}" href="${filename}" media-type="application/xhtml+xml"/>`);
      spineItems.push(`<itemref idref="${chapterId}"/>`);
      const order = i + 3; 
      const navPointId = `nav-point-${i+1}`; 
      navPoints.push(`<navPoint id="${navPointId}" playOrder="${order}"><navLabel><text>${escapeXml(displayTitle)}</text></navLabel><content src="${filename}"/></navPoint>`);
      const relativePath = `${chapterId}.xhtml`;
      navLinks.push(`<li><a href="${relativePath}">${escapeXml(displayTitle)}</a></li>`);
  }
  const navFilename = "Text/nav.xhtml";
  const navXhtml = `<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="vi"><head><title>Mục Lục</title><link href="../Styles/style.css" rel="stylesheet" type="text/css"/></head><body><nav epub:type="toc" id="toc"><h1>Mục Lục</h1><ol>${navLinks.join('')}</ol></nav></body></html>`;
  oebps.file(navFilename, navXhtml);
  manifestItems.push(`<item id="nav" href="${navFilename}" media-type="application/xhtml+xml" properties="nav"/>`);
  spineItems.splice(1, 0, `<itemref idref="nav"/>`);
  const ncxFilename = "toc.ncx";
  const tocNcx = `<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="urn:uuid:${uuidVal}"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>${escapeXml(title)}</text></docTitle><navMap>${navPoints.join('')}</navMap></ncx>`;
  oebps.file(ncxFilename, tocNcx);
  manifestItems.push(`<item id="ncx" href="${ncxFilename}" media-type="application/x-dtbncx+xml"/>`);
  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"><dc:title>${escapeXml(title)}</dc:title><dc:creator>${escapeXml(author)}</dc:creator><dc:language>vi</dc:language><dc:identifier id="BookId">urn:uuid:${uuidVal}</dc:identifier><meta property="dcterms:modified">${timestamp}</meta><dc:date>${date}</dc:date>${coverMeta}</metadata><manifest><item id="style" href="Styles/style.css" media-type="text/css"/>${coverManifest}${manifestItems.join('')}</manifest><spine toc="ncx">${spineItems.join('')}</spine></package>`;
  oebps.file("content.opf", contentOpf);
  return await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 2 } }, (metadata) => { if (onProgress) { const finalPercent = 80 + Math.round(metadata.percent * 0.2); onProgress(Math.min(99, finalPercent)); } });
};
