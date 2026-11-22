import * as fs from 'fs';
import * as path from 'path';

const oldName = process.argv[2];
const newName = process.argv[3];

if (!oldName || !newName) {
  console.error('❌ Vui lòng cung cấp tên module cũ và mới!');
  console.log('📝 Cách dùng: npm run rename:module <tên-cũ> <tên-mới>');
  process.exit(1);
}

const toKebab = (name: string) => name.toLowerCase();
const toPascal = (name: string) =>
  name
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
const toCamel = (name: string) => {
  const pascal = toPascal(name);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
};

const oldKebab = toKebab(oldName);
const newKebab = toKebab(newName);
const oldPascal = toPascal(oldKebab);
const newPascal = toPascal(newKebab);
const oldCamel = toCamel(oldKebab);
const newCamel = toCamel(newKebab);

const rootDir = path.join(__dirname, '..');
const modulesDir = path.join(rootDir, 'src', 'modules');
const oldModulePath = path.join(modulesDir, oldKebab);
const newModulePath = path.join(modulesDir, newKebab);

if (!fs.existsSync(oldModulePath)) {
  console.error(`❌ Module "${oldName}" không tồn tại!`);
  process.exit(1);
}

if (fs.existsSync(newModulePath)) {
  console.error(`❌ Module "${newName}" đã tồn tại!`);
  process.exit(1);
}

const replaceAll = (content: string) =>
  content
    .replace(new RegExp(oldPascal, 'g'), newPascal)
    .replace(new RegExp(oldCamel, 'g'), newCamel)
    .replace(new RegExp(oldKebab, 'g'), newKebab);

function copyAndRename(srcDir: string, destDir: string) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destName = replaceAll(entry.name);
    const destPath = path.join(destDir, destName);
    if (entry.isDirectory()) {
      copyAndRename(srcPath, destPath);
      continue;
    }
    fs.writeFileSync(destPath, replaceAll(fs.readFileSync(srcPath, 'utf8')));
  }
}

function walkFiles(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', '.git'].includes(entry.name)) continue;
      walkFiles(fullPath, files);
      continue;
    }
    if (/\.(ts|js|json|md)$/.test(entry.name)) files.push(fullPath);
  }
  return files;
}

copyAndRename(oldModulePath, newModulePath);
fs.rmSync(oldModulePath, { recursive: true, force: true });

for (const filePath of walkFiles(rootDir)) {
  const content = fs.readFileSync(filePath, 'utf8');
  const nextContent = replaceAll(content);
  if (content !== nextContent) fs.writeFileSync(filePath, nextContent);
}

console.log(`🎉 Đã đổi tên module: ${oldKebab} → ${newKebab}`);
