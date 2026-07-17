import { formatBookStyle } from './src/utils/text/formatting';
// "Kỳ thực, thời gian kỳ hạn 1 ngàn năm này quá dài rồi."
console.log(formatBookStyle("x\nKỳ thực, thời gian kỳ hạn ngàn năm này quá dài rồi."));
console.log(formatBookStyle("x\nKỳ thực, thời gian kỳ hạn một ngàn năm này quá dài rồi."));
console.log(formatBookStyle("x\n10 vạn năm sao? Bản hoàng Tịch Hải sau đó, cảm giác mình có thể sống một ngàn một trăm mười một vạn năm đều không chỉ."));
console.log(formatBookStyle("x\nngàn năm biến thành vạn năm đều không chỉ."));
