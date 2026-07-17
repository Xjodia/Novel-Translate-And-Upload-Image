const regex = /(?<=^|\\s|['"({[“‘«「『【《\\-])\\S/g;
const str = ' "người chơi hệ toxic" truyền thuyết';
let match;
while ((match = regex.exec(str)) !== null) {
  console.log(`Matched '${match[0]}' at index ${match.index}`);
}
