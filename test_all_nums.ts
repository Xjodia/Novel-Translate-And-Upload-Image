import { formatBookStyle } from './src/utils/text/formatting.js';
import { convertViNumbersToDigits, convertHanVietLevelsToDigits, convertCultivationToHanViet } from './src/utils/text/numberConverter.js';

let texts = [
  "5 vạn năm trước",
  "Đã 5 vạn năm trước...",
  "10 vạn năm trước",
  "5 vạn năm nữa",
  "3 vạn 5 rồi",
  "10 vạn 5"
];

for (let text of texts) {
  console.log("Raw:", text);
  text = convertHanVietLevelsToDigits(text);
  console.log("After convertHanVietLevelsToDigits:", text);
  text = convertCultivationToHanViet(text);
  console.log("After convertCultivationToHanViet:", text);
  text = convertViNumbersToDigits(text);
  console.log("After convertViNumbersToDigits:", text);
}
