const regex = /^\s*(?:Chào bạn|Dưới đây là|Đây là|Văn bản của bạn|Tôi đã xử lý).*?(?:biên tập|định dạng|yêu cầu|tiêu chuẩn|nội dung).*$/gim;

const texts = [
  "Chào bạn, đây là văn bản được biên tập và định dạng theo đúng yêu cầu của bạn ...",
  "Chào bạn, văn bản của bạn đã được biên tập và định dạng lại theo đúng tiêu chuẩn sách in ...",
  "Chào bạn, tôi đã xử lý văn bản theo yêu cầu của bạn. Dưới đây là nội dung đã được biên tập:",
  "Đây là nội dung truyện",
  "Dưới đây là nội dung đã được biên tập:"
];

texts.forEach(t => {
  console.log(`Match for "${t}": ${regex.test(t)}`);
  regex.lastIndex = 0;
});
