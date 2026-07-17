import { formatBookStyle } from './src/utils/text/formatting.js';

const text = `Chương 1
Tối thứ sáu ở nhà cũ Thẩm gia có chút náo nhiệt.
Trên bàn cơm, Quý Lệ Dung đem một chén thuốc màu nâu đưa cho con dâu Chân Úc.`;

console.log(formatBookStyle(text, text, false));
