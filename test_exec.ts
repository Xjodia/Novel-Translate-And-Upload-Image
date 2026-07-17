const numRegexString = `(?:(?:(?:lẻ|linh|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|mươi|trăm|ngàn|vạn|ức|triệu|tỷ|tỉ|tỷ tỷ|tỉ tỉ)(?!\\p{L})|\\d+)\\s*)+`;
const prefixRegex = new RegExp(
  `(?:lần thứ|thứ|hơn|quyển|chương|tầng|trọng|mức|cấp|hạng|phẩm|cảnh giới|cái|năm)\\s+(${numRegexString})(?=\\s|$)`,
  "giu"
);
const text = "hơn một chút";
const m = prefixRegex.exec(text);
console.log("Match:", m);

