const text = "Chương 801\n\nTiêu đề\nNội dung...";
const result = text.replace(/^\s*((?:Chương|Ngoại\s*chương|Phụ\s*chương|Phiên\s*ngoại)\s+\d+\s*[:.-]?)\s*\n+([^\n]{1,150})(?=\n|$)/gim, (match, prefixPart, nextLine) => {
    if (/^(?:Chương|Ngoại\s*chương|Phụ\s*chương|Phiên\s*ngoại)\s+\d+/i.test(nextLine)) {
        return match;
    }
    return `${prefixPart.trim()} ${nextLine.trim()}\n\n`;
});
console.log(result);
