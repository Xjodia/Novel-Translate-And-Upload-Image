const text = "Paragraph 1.\n\nParagraph 2.\n\nParagraph 3.";
const formatted = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^[ \t]+/gm, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/([.?!])\s*(?=[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ])/g, '$1 ')
    .replace(/\s+([.,?!:;])/g, '$1')
    .replace(/(["'”’»」』】》])\s+([.,?!:;])/g, '$1$2')
    .replace(/([.,?!:;])\s+(["'”’»」』】》])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .replace(/\n /g, '\n')
    .replace(/ \n/g, '\n')
    .trim();
console.log(formatted);
