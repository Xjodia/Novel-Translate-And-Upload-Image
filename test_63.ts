const numMap: any = { "một": 1, "hai": 2, "ba": 3, "bốn": 4, "năm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9, "mười": 10, "mươi": 10, "chục": 10, "trăm": 100, "ngàn": 1000, "vạn": 10000, "triệu": 1000000 };
const parseViNumber = (text: string, numMap: any): number | null => {
    const tokens = text.toLowerCase().match(/[\p{L}]+|\d+/gu) || [];
    let totalValue = 0; let groupValue = 0; let curValue = 0;
    
    for (const token of tokens) {
        let v = parseInt(token, 10);
        let isDigit = !isNaN(v);
        if (!isDigit) v = numMap[token];
        console.log(`token: ${token}, v: ${v}`);
        
        if (!isDigit && v === 10) {
            if (curValue === 0) curValue = 1;
            curValue *= 10;
            groupValue += curValue;
            curValue = 0;
            console.log(`- branch 10, gv: ${groupValue}, cv: ${curValue}`);
        } else if (!isDigit && v === 100) {
            if (curValue === 0) curValue = 1;
            curValue *= 100;
            groupValue += curValue;
            curValue = 0;
        } else {
             curValue += v;
             console.log(`- branch add, gv: ${groupValue}, cv: ${curValue}`);
        }
    }
    return totalValue + groupValue + curValue;
};
console.log(parseViNumber("mười sáu mười bảy", numMap));
