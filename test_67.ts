import { convertViNumbersToDigits } from './src/utils/text/numberConverter.ts'; 
const numMap: any = { "một": 1, "hai": 2, "ba": 3, "bốn": 4, "năm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9, "mười": 10, "mươi": 10, "chục": 10, "trăm": 100, "ngàn": 1000, "vạn": 10000, "triệu": 1000000 };
const numRegexStr = "(?:(?:một|mốt|hai|ba|bốn|tư|năm|lăm|nhăm|sáu|bảy|bẩy|tám|chín|mười|mươi|chục|trăm|ngàn|nghìn|vạn|triệu|tỷ|tỉ|lẻ|linh|\\d+)\\s*)+";
const allUnits = ["năm", "tháng", "ngày", "vạn"];
const unitRegexStr = allUnits.join("|");
const regex = new RegExp(`(?<=^|[\\s.?!,;:"'“”‘’\\[\\({<])((?:${numRegexStr})\\s*)(?=(${unitRegexStr})(?=$|[\\s.?!,;:"'“”‘’\\]\\)}>]))`, "gi");
console.log(regex);
console.log("hai ba trăm ngàn năm".replace(regex, "MATCH"));
