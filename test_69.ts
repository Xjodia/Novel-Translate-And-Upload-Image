import { parseViNumber } from './src/utils/text/numberConverter.ts'; 
const numMap = { "một": 1, "mốt": 1, "hai": 2, "ba": 3, "bốn": 4, "tư": 4, "năm": 5, "lăm": 5, "nhăm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9, "mười": 10, "mươi": 10, "chục": 10, "trăm": 100, "ngàn": 1000, "vạn": 10000, "triệu": 1000000 };
console.log(parseViNumber("một ngàn hai trăm", numMap));
