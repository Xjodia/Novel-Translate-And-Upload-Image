import { convertViNumbersToDigits } from './src/utils/text/numberConverter';

const cases = [
  "vài chục ngàn",
  "trăm vạn",
  "mỗi ngàn tháng", // wait, ngàn is a vague standalone
  "hàng chục năm",
  "dăm ba ngày", // ba is number
];

for (const c of cases) {
  console.log(`Original: ${c} | convertViNumbersToDigits: ${convertViNumbersToDigits(c)}`);
}
