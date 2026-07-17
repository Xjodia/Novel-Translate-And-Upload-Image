const parseViNumber = (text: string, numMap: any): number | null => {
    const tokens = text.toLowerCase().match(/[\p{L}]+|\d+/gu) || [];
    if (tokens.length === 0) return null;

    let totalValue = 0;
    let groupValue = 0;
    let curValue = 0;
    let hasValidNumber = false;
    let hasUnitMultiplier = false;
    let isVague = false;
    
    let lastMultiplier = Infinity;

    for (const token of tokens) {
        if (token === "0" || token === "lẻ" || token === "linh") {
            if (token === "0") hasValidNumber = true;
            continue;
        }

        let v = parseInt(token, 10);
        let isDigit = !isNaN(v);
        if (!isDigit) {
            v = numMap[token];
        }

        if (v === undefined) return null;

        hasValidNumber = true;

        if (!isDigit && v === 10) {
            if (10 >= lastMultiplier) return null; // e.g. "mười sáu mười bảy"
            lastMultiplier = 10;
            hasUnitMultiplier = true;
            if (curValue === 0) curValue = 1;
            curValue *= 10;
            groupValue += curValue;
            curValue = 0;
        } else if (!isDigit && v === 100) {
            if (100 >= lastMultiplier) return null;
            lastMultiplier = 100;
            hasUnitMultiplier = true;
            if (curValue === 0) curValue = 1;
            curValue *= 100;
            groupValue += curValue;
            curValue = 0;
        } else if (!isDigit && v >= 1000) {
            hasUnitMultiplier = true;
            groupValue += curValue;
            if (groupValue === 0) groupValue = 1;
            groupValue *= v;
            totalValue += groupValue;
            groupValue = 0;
            curValue = 0;
            lastMultiplier = Infinity; // reset for new group
        } else {
            // Units 1-9 and Digits
            if (v < 10) {
                // If we've already added a unit (curValue > 0) or if we are adding a digit
                // Actually, if we see two units 1-9 without a multiplier (like "hai ba"), isVague is true.
                if (!isDigit && curValue > 0) {
                    return null; // Two units in a row! e.g., "hai ba", "bảy tám"
                }
            }
            
            if (isDigit && curValue === 0 && groupValue > 0 && groupValue % 10 === 0) {
                curValue += v;
            } else if (isDigit && curValue > 0 && curValue < 10 && v < 10) {
                curValue = (curValue * 10) + v;
            } else {
                curValue += v;
            }
        }
    }

    if (isVague && !hasUnitMultiplier) return null;

    groupValue += curValue;
    totalValue += groupValue;

    if (!hasValidNumber) return null;
    return totalValue;
};

const numMap = { "một": 1, "mốt": 1, "hai": 2, "ba": 3, "bốn": 4, "tư": 4, "năm": 5, "lăm": 5, "nhăm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9, "mười": 10, "mươi": 10, "chục": 10, "trăm": 100, "ngàn": 1000, "vạn": 10000, "triệu": 1000000 };

console.log("hai ba trăm ngàn:", parseViNumber("hai ba trăm ngàn", numMap));
console.log("mười lăm tuổi:", parseViNumber("mười lăm", numMap));
console.log("một trăm 12 tuổi:", parseViNumber("một trăm 12", numMap));
console.log("mười sáu mười bảy:", parseViNumber("mười sáu mười bảy", numMap));
console.log("năm mười 2:", parseViNumber("năm mươi 2", numMap));
console.log("chín tám sáu:", parseViNumber("chín tám sáu", numMap));
