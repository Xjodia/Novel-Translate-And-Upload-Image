const numMap: any = { "một": 1, "hai": 2, "ba": 3, "bốn": 4, "năm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9, "mười": 10, "mươi": 10, "chục": 10, "trăm": 100, "ngàn": 1000, "vạn": 10000, "triệu": 1000000 };
const parseViNumber = (text: string, numMap: any): number | null => {
    const tokens = text.toLowerCase().match(/[\p{L}]+|\d+/gu) || [];
    let totalValue = 0; let groupValue = 0; let curValue = 0;
    let isVague = false; let hasUnitMultiplier = false;
    for (const token of tokens) {
        let v = numMap[token];
        let isDigit = false;
        
        if (v === 10) { hasUnitMultiplier = true; curValue = (curValue === 0 ? 1 : curValue) * 10; groupValue += curValue; curValue = 0; }
        else if (v === 100) { hasUnitMultiplier = true; curValue = (curValue === 0 ? 1 : curValue) * 100; groupValue += curValue; curValue = 0; }
        else if (v >= 1000) { hasUnitMultiplier = true; groupValue += curValue; groupValue = (groupValue === 0 ? 1 : groupValue) * v; totalValue += groupValue; groupValue = 0; curValue = 0; }
        else {
             if (curValue > 0) isVague = true;
             curValue += v;
        }
    }
    if (isVague && !hasUnitMultiplier) return null;
    return totalValue + groupValue + curValue;
};
console.log("hai ba trăm ngàn:", parseViNumber("hai ba trăm ngàn", numMap));
console.log("mười sáu mười bảy:", parseViNumber("mười sáu mười bảy", numMap));
