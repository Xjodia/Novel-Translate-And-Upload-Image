const numMap = {
  một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5,
  sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9, mười: 10, mươi: 10, chục: 10,
  trăm: 100, ngàn: 1000, nghìn: 1000
};
const numKeys = Object.keys(numMap).join("|");
const numWordsRegexStr = `(?:(?:${numKeys}|lẻ|linh|\\d+)\\s*)`; // A single word

// A group of words that makes up a range. We can match multiple number parts separated by nothing, or comma
const rangeRegexStr = `((?:(?:${numKeys}|lẻ|linh|\\d+)(?:\\s+|,\\s*|\\s+hay\\s+|\\s+hoặc\\s+)?)+)`;

const matcher = new RegExp(`(?<=^|[\\s.?!,;:"'“”‘’\\[\\({<])${rangeRegexStr}(?=(tháng|tuổi|ngày))`, "gi");

const txt = "khoảng bảy, tám tháng và mười sáu mười bảy tuổi một hai ngày";
console.log(txt.replace(matcher, (match, nums) => {
  return `[${nums}]`;
}));
