import { convertViNumbersToDigits, convertCultivationToHanViet } from './src/utils/text/numberConverter';
const t = "đột phá bình cảnh cấp 40";
let t1 = convertViNumbersToDigits(t);
let t2 = convertCultivationToHanViet(t1);
console.log(`"${t}" => "${t1}" => "${t2}"`);
