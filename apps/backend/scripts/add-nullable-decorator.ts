import { Project, SyntaxKind, Node, Decorator } from 'ts-morph';
import * as path from 'path';
import * as fs from 'fs';

const ENTITIES_DIR = path.resolve(process.cwd(), 'src/modules');
const NULLABLE_IMPORT = {
  moduleName: '@common/decorators/custom.decorator',
  namedImports: ['NullAble'],
};

function findEntities(dir: string): string[] {
  const files: string[] = [];
  if (!fs.existsSync(dir)) return files;

  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...findEntities(fullPath));
    } else if (item.name.endsWith('.entity.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function hasNullAbleDecorator(decorators: Decorator[]): boolean {
  return decorators.some((d) => d.getName() === 'NullAble');
}

function isNullableTrue(decorator: Decorator): boolean {
  const args = decorator.getArguments();
  if (args.length === 0) return false;

  const firstArg = args[0];
  if (!Node.isObjectLiteralExpression(firstArg)) return false;

  const nullableProp = firstArg.getProperty('nullable');
  if (!nullableProp || !Node.isPropertyAssignment(nullableProp)) return false;

  const value = nullableProp.getInitializer();
  if (!value) return false;

  return value.getKind() === SyntaxKind.TrueKeyword;
}

function addNullAbleImport(sourceFile: any): void {
  const imports = sourceFile.getImportDeclarations();
  const existingImport = imports.find(
    (imp) =>
      imp.getModuleSpecifier().getText().replace(/['"]/g, '') ===
      NULLABLE_IMPORT.moduleName,
  );

  if (existingImport) {
    const namedImports = existingImport.getNamedImports();
    if (!namedImports.some((n) => n.getName() === 'NullAble')) {
      existingImport.addNamedImport('NullAble');
    }
  } else {
    sourceFile.addImportDeclaration({
      moduleSpecifier: NULLABLE_IMPORT.moduleName,
      namedImports: [NULLABLE_IMPORT.namedImports[0]],
    });
  }
}

function processEntityFile(project: Project, filePath: string): boolean {
  const sourceFile = project.addSourceFileAtPath(filePath);
  let modified = false;

  for (const cls of sourceFile.getClasses()) {
    for (const prop of cls.getProperties()) {
      const decorators = prop.getDecorators();
      const columnDecorator = decorators.find((d) => d.getName() === 'Column');

      if (!columnDecorator || !isNullableTrue(columnDecorator)) continue;
      if (hasNullAbleDecorator(decorators)) continue;

      // Pure AST insertion — no text splicing
      prop.addDecorator({ name: 'NullAble', arguments: [] });
      modified = true;
    }
  }

  if (modified) {
    addNullAbleImport(sourceFile);
    sourceFile.saveSync();
  }
  return modified;
}

function main() {
  const tsconfigPath = path.resolve(process.cwd(), 'tsconfig.json');
  if (!fs.existsSync(tsconfigPath)) {
    console.error('tsconfig.json not found');
    process.exit(1);
  }

  // Single project instance
  const project = new Project({
    tsConfigFilePath: tsconfigPath,
    skipAddingFilesFromTsConfig: true,
  });

  const entityFiles = findEntities(ENTITIES_DIR);
  let updatedCount = 0;

  for (const file of entityFiles) {
    try {
      if (processEntityFile(project, file)) updatedCount++;
    } catch (error) {
      console.error(`✗ Error processing ${file}:`, error);
    }
  }

  console.log(
    `\n✅ Total files modified: ${updatedCount}/${entityFiles.length}`,
  );
}
main();
