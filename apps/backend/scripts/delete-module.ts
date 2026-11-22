import * as fs from 'fs';
import * as path from 'path';

const moduleName = process.argv[2];

if (!moduleName) {
  console.error('❌ Vui lòng cung cấp tên module!');
  console.log('📝 Cách dùng: npm run delete:module <tên-module>');
  console.log('📝 Ví dụ: npm run delete:module user hoặc tai-lieu');
  process.exit(1);
}

const kebabCase = moduleName.toLowerCase();

const pascalCase = kebabCase
  .split('-')
  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
  .join('');

const modulePath = path.join(__dirname, '..', 'src', 'modules', kebabCase);

if (!fs.existsSync(modulePath)) {
  console.error(`❌ Module "${moduleName}" không tồn tại!`);
  process.exit(1);
}

fs.rmSync(modulePath, { recursive: true, force: true });
console.log(`🗑️  Đã xoá thư mục module: src/modules/${kebabCase}`);

const appModulePath = path.join(__dirname, '..', 'src', 'app.module.ts');
let appModuleContent = fs.readFileSync(appModulePath, 'utf8');

const importRegex = new RegExp(
  `\\n?import\\s+\\{\\s*${pascalCase}Module\\s*\\}\\s+from\\s+['"]@modules\\/${kebabCase}\\/${kebabCase}\\.module['"];?`,
  'g',
);

appModuleContent = appModuleContent.replace(importRegex, '');

const importsRegex = /imports:\s*\[/;
const importsMatch = appModuleContent.match(importsRegex);

if (importsMatch) {
  const startIndex = importsMatch.index! + importsMatch[0].length;
  let balance = 1;
  let endIndex = -1;

  for (let i = startIndex; i < appModuleContent.length; i++) {
    if (appModuleContent[i] === '[') balance++;
    else if (appModuleContent[i] === ']') balance--;

    if (balance === 0) {
      endIndex = i;
      break;
    }
  }

  if (endIndex !== -1) {
    let importsBlock = appModuleContent.slice(startIndex, endIndex);
    importsBlock = importsBlock
      .replace(new RegExp(`\\s*,?\\s*${pascalCase}Module`, 'g'), '')
      .replace(/,\s*,/g, ',')
      .replace(/,\s*\]?\s*$/, '')
      .replace(/^\s*,?\s*/, '');

    const trailingWhitespace = importsBlock.match(/\n\s*$/)?.[0] ?? '';
    importsBlock = importsBlock.trimEnd();
    if (importsBlock) importsBlock += ',';

    appModuleContent =
      appModuleContent.slice(0, startIndex) +
      importsBlock +
      trailingWhitespace +
      appModuleContent.slice(endIndex);
  }
}

fs.writeFileSync(appModulePath, appModuleContent);

console.log('✅ Đã cập nhật AppModule');
console.log(`🎉 Module "${pascalCase}" đã được xoá thành công!`);
