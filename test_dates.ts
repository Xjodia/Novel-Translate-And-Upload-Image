import { convertViNumbersToDigits } from './src/utils/text/numberConverter';

const cases = [
  "ngày hai tháng hai",
  "ngày 2 tháng hai",
  "năm Hồng Lịch thứ bảy mươi ba",
  "Giữa trưa, mùa hè tháng sáu",
  "năm một ngàn chín trăm tám mươi hai",
  "khoảng bảy, tám tháng",
  "khoảng bảy tám tháng",
  "khoảng một, hai ngày",
  "khoảng một hai ngày",
  "khoảng chừng mười sáu mười bảy tuổi"
];

for (const c of cases) {
  console.log(`Original: ${c} | convertViNumbersToDigits: ${convertViNumbersToDigits(c)}`);
}
