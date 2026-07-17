const fs = require('fs');

function replaceInFile(filePath, regex, replacement) {
  const content = fs.readFileSync(filePath, 'utf8');
  const newContent = content.replace(regex, replacement);
  fs.writeFileSync(filePath, newContent, 'utf8');
}

replaceInFile(
  'services/workflows/translator.ts', 
  /formatBookStyle\(([^,]+(?:, [^,]+)?)\)/g, 
  'formatBookStyle($1, storyInfo?.enableTitleFormatting !== false)'
);

// hooks/useAppHandlers.ts
replaceInFile(
  'hooks/useAppHandlers.ts',
  /formatBookStyle\(([^,]+, [^,]+)\)/g,
  'formatBookStyle($1, core.storyInfo?.enableTitleFormatting !== false)'
);

// hooks/useSmartFix.ts
replaceInFile(
  'hooks/useSmartFix.ts',
  /formatBookStyle\(([^,]+, [^,]+)\)/g,
  'formatBookStyle($1, core.storyInfo?.enableTitleFormatting !== false)'
);

// hooks/useTranslator.ts
replaceInFile(
  'hooks/useTranslator.ts',
  /formatBookStyle\(([^,]+, [^,]+)\)/g,
  'formatBookStyle($1, core.storyInfo?.enableTitleFormatting !== false)'
);
