import { convertViNumbersToDigits, convertCultivationToHanViet } from './src/utils/text/numberConverter';
const testCases = [
    "cấp 40",
    "cấp bốn mươi",
    "cấp tứ thập"
];
for (const t of testCases) {
    let t1 = convertViNumbersToDigits(t);
    let t2 = convertCultivationToHanViet(t1);
    console.log(`"${t}" => "${t1}" => "${t2}"`);
}
