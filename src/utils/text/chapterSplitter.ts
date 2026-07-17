import { FileItem, FileStatus } from "../../../types";

export const splitLargeChapter = (file: FileItem, maxChars: number = 10000): FileItem[] => {
    if (!file.content || file.content.length <= maxChars) {
        return [file];
    }

    const lines = file.content.split('\n');
    let titleLine = lines[0].trim() !== "" ? lines[0] : "";
    let startIndex = titleLine ? 1 : 0;
    
    // Sometimes title is on the second line
    if (!titleLine && lines.length > 1 && lines[1].trim() !== "") {
        titleLine = lines[1].trim();
        startIndex = 2;
    }

    // Try to find the title inside the content if the first few lines are empty
    if (!titleLine) {
        for(let i=0; i<Math.min(10, lines.length); i++) {
             if(lines[i].trim() !== "") {
                  titleLine = lines[i].trim();
                  startIndex = i + 1;
                  break;
             }
        }
    }

    const titlePrefix = file.name || "Chương";
    
    // Determine target parts count. 
    // Sắp xếp linh hoạt khi chia ra nhỏ hơn 5k kí tự. Tính toán để đừng chia nhỏ quá.
    // VD: 12000 / 4500 = 2.6 -> làm tròn lên là 3 phần.
    const contentLength = file.content.length;
    const targetParts = Math.ceil(contentLength / 4500);
    
    // Calculate balanced max chars per part
    const balancedMaxChars = Math.ceil(contentLength / targetParts) + 200; // adding 200 leeway
    
    const parts: string[] = [];
    let currentPart = "";
    
    for (let i = startIndex; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        if (currentPart.length + line.length > balancedMaxChars && currentPart.length > 0) {
            parts.push(currentPart);
            currentPart = line;
        } else {
            currentPart += (currentPart ? "\n\n" : "") + line;
        }
    }
    
    if (currentPart.trim()) {
        parts.push(currentPart);
    }
    
    const splitFiles: FileItem[] = parts.map((partContent, index) => {
        const partNumber = index + 1;
        const newTitle = titleLine ? `${titleLine} (${partNumber})` : `${titlePrefix} (${partNumber})`;
        const newFileName = `${file.name} (${partNumber})`;
        
        const fullContent = `${newTitle}\n\n${partContent}`;
        
        return {
            ...file,
            id: crypto.randomUUID(),
            name: newFileName,
            content: fullContent,
            translatedContent: null,
            status: FileStatus.IDLE,
            retryCount: 0,
            originalCharCount: fullContent.length,
            remainingRawCharCount: fullContent.length
        };
    });

    return splitFiles;
};
