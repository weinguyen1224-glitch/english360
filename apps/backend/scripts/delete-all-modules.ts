import * as fs from "fs";
import * as path from "path";

const CORE_MODULES = ["auth", "file", "user", "ai", "oauth"];

const modulesDir = path.join(__dirname, "..", "src", "modules");

if (!fs.existsSync(modulesDir)) {
  console.error("❌ Thư mục src/modules không tồn tại!");
  process.exit(1);
}

const allModules = fs
  .readdirSync(modulesDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const toDelete = allModules.filter((m) => !CORE_MODULES.includes(m));

if (toDelete.length === 0) {
  console.log("✅ Không có module nào cần xoá.");
  process.exit(0);
}

console.log(`📦 Modules giữ lại (core): ${CORE_MODULES.join(", ")}`);
console.log(`🗑️  Modules sẽ xoá: ${toDelete.join(", ")}`);
console.log("");

function toPascalCase(kebab: string) {
  return kebab
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
}

for (const moduleName of toDelete) {
  const modulePath = path.join(modulesDir, moduleName);
  fs.rmSync(modulePath, { recursive: true, force: true });
  console.log(`  🗑️  Đã xoá: src/modules/${moduleName}`);
}

const appModulePath = path.join(__dirname, "..", "src", "app.module.ts");
let appModuleContent = fs.readFileSync(appModulePath, "utf8");

for (const moduleName of toDelete) {
  const pascalCase = toPascalCase(moduleName);

  const importRegex = new RegExp(
    `import\\s+\\{\\s*${pascalCase}Module\\s*\\}\\s+from\\s+['"]@modules\\/${moduleName}\\/${moduleName}\\.module['"];?\\n?`,
    "g",
  );
  appModuleContent = appModuleContent.replace(importRegex, "");
}

const importsRegex = /imports:\s*\[/;
const importsMatch = appModuleContent.match(importsRegex);

if (importsMatch) {
  const startIndex = importsMatch.index! + importsMatch[0].length;
  let balance = 1;
  let endIndex = -1;

  for (let i = startIndex; i < appModuleContent.length; i++) {
    if (appModuleContent[i] === "[") balance++;
    else if (appModuleContent[i] === "]") balance--;

    if (balance === 0) {
      endIndex = i;
      break;
    }
  }

  if (endIndex !== -1) {
    let importsBlock = appModuleContent.slice(startIndex, endIndex);

    for (const moduleName of toDelete) {
      const pascalCase = toPascalCase(moduleName);
      importsBlock = importsBlock.replace(
        new RegExp(`\\s*,?\\s*${pascalCase}Module`, "g"),
        "",
      );
    }

    importsBlock = importsBlock
      .replace(/,\s*,/g, ",")
      .replace(/,\s*\]?\s*$/, "")
      .replace(/^\s*,?\s*/, "");

    const trailingWhitespace = importsBlock.match(/\n\s*$/)?.[0] ?? "";
    importsBlock = importsBlock.trimEnd();
    if (importsBlock) importsBlock += ",";

    appModuleContent =
      appModuleContent.slice(0, startIndex) +
      importsBlock +
      trailingWhitespace +
      appModuleContent.slice(endIndex);
  }
}

appModuleContent = appModuleContent.replace(/\n{3,}/g, "\n\n");

fs.writeFileSync(appModulePath, appModuleContent);
console.log("");
console.log("✅ Đã cập nhật app.module.ts");
console.log("");
console.log("🎉 Hoàn tất!");
console.log(`   Đã xoá ${toDelete.length} module: ${toDelete.join(", ")}`);
console.log(
  `   Giữ lại ${CORE_MODULES.length} core module: ${CORE_MODULES.join(", ")}`,
);
