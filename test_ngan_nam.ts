import { formatBookStyle } from './src/utils/text/formatting.js';
import { convertViNumbersToDigits } from './src/utils/text/numberConverter.js';
console.log(formatBookStyle('hơn ngàn năm'));
console.log(convertViNumbersToDigits('hơn ngàn năm'));
console.log(formatBookStyle('hơn ngàn năm', 'hơn ngàn năm', 'vi', true));
