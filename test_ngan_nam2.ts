import { parseViNumber, parseHanVietNumber } from './src/utils/text/numberConverter.js';
const numMap = { một: 1, ngàn: 1000, năm: 5 };
// I can't export numMap from inside easily, but I can test via convertViNumbersToDigits
import { convertViNumbersToDigits } from './src/utils/text/numberConverter.js';
console.log("Q1:", convertViNumbersToDigits('hơn ngàn năm'));
console.log("Q2:", convertViNumbersToDigits('hơn 1 ngàn năm'));
console.log("Q3:", convertViNumbersToDigits('hơn hai ngàn năm'));
