import { convertViNumbersToDigits } from './src/utils/text/numberConverter';

// A mock of what we plan to add to convertViNumbersToDigits
function testRegex(text: string) {
  const numMap: { [key: string]: number } = {
    một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5,
    sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9, mười: 10, mươi: 10, chục: 10,
    trăm: 100, ngàn: 1000, nghìn: 1000,
  };
  const numKeys = Object.keys(numMap).join("|");
  const numWordsRegexStr = `(?:(?:${numKeys}|lẻ|linh|\\d+)\\s*)+`;

  // First pass: Prefix matches
  const prefixRegex = new RegExp(
    `(?<=^|[\\s.?!,;:"'“”‘’\\[\\({<])(ngày|tháng|năm|thứ|mùng|mồng)\\s+((?:${numWordsRegexStr})(?=$|[\\s.?!,;:"'“”‘’\\]\\)}>]))`,
    "gi",
  );
  
  let result = text.replace(prefixRegex, (match, prefix, numWords) => {
    // try to parse
    // using simplified parse for testing
    // In actual code we would use parseViNumber and formatHybridNumberText
    return `${prefix} [NUM:${numWords.trim()}]`; // dummy replacement
  });

  return result;
}

const cases = [
  "ngày hai tháng hai (ngày 2 tháng hai) -> ngày 2 tháng 2",
  "năm Hồng Lịch thứ bảy mươi ba -> năm Hồng Lịch thứ 73",
  "Giữa trưa, mùa hè tháng sáu -> Giữa trưa, mùa hè tháng 6",
  "năm một ngàn chín trăm tám mươi hai -> năm 1982",
];

for (const c of cases) {
  console.log(`Original: ${c} | Test: ${testRegex(c)}`);
}
