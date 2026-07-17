function testRangeRegex(text: string) {
  const numMap: { [key: string]: number } = {
    một: 1, hai: 2, ba: 3, bảy: 7, tám: 8, mười: 10, sáu: 6
  };
  const numKeys = Object.keys(numMap).join("|");
  const numWordsRegexStr = `(?:(?:${numKeys}|lẻ|linh|\\d+)\\s*)+`;
  const unitRegexStr = "tháng|ngày|tuổi";

  const numGroupRegexStr = `(?:${numWordsRegexStr})`;
  // Capture the group of numbers "bảy, tám " or "mười sáu mười bảy"
  const rangeRegex = new RegExp(
    `(?<=^|[\\s.?!,;:"'“”‘’\\[\\({<])((?:${numGroupRegexStr}(?:,|hay|hoặc)?\\s*)*${numGroupRegexStr})(?=(${unitRegexStr})(?=$|[\\s.?!,;:"'“”‘’\\]\\)}>]))`,
    "gi",
  );

  return text.replace(rangeRegex, (match, numsStr, unitStr) => {
    // numsStr could be "bảy, tám" or "mười sáu mười bảy "
    // We could split by comma "hay", "hoặc" or just re-match with another regex
    return `[RANGE: ${numsStr}] `;
  });
}

const cases = [
  "khoảng bảy, tám tháng",
  "khoảng bảy tám tháng",
  "khoảng một, hai ngày",
  "khoảng một hai ngày",
  "khoảng chừng mười sáu mười bảy tuổi"
];

for (const c of cases) {
  console.log(`Original: ${c} | Test: ${testRangeRegex(c)}`);
}
