import { Project, SyntaxKind, Decorator } from 'ts-morph';
import * as path from 'path';
import * as fs from 'fs';

const project = new Project({
  tsConfigFilePath: 'tsconfig.json',
});

const MODULES_PATH = path.resolve('src/modules');

const RELATION_DECORATORS = new Set([
  'OneToMany',
  'ManyToOne',
  'ManyToMany',
  'OneToOne',
]);

function getRelationFields(entityFilePath: string): string[] {
  const sourceFile = project.getSourceFile(entityFilePath);
  if (!sourceFile) return [];

  const fields: string[] = [];

  sourceFile.getClasses().forEach((cls) => {
    cls.getProperties().forEach((prop) => {
      const decorators = prop.getDecorators();
      const hasRelation = decorators.some((d: Decorator) =>
        RELATION_DECORATORS.has(d.getName()),
      );

      if (hasRelation) {
        fields.push(prop.getName());
      }
    });
  });

  return fields;
}

function updateCreateDto(dtoPath: string, relationFields: string[]) {
  console.log(`  Checking DTO: ${dtoPath}`);
  if (!fs.existsSync(dtoPath)) {
    console.log(`  DTO not found: ${dtoPath}`);
    return;
  }
  if (relationFields.length === 0) return;

  const sourceFile =
    project.getSourceFile(dtoPath) || project.addSourceFileAtPath(dtoPath);
  if (!sourceFile) {
    console.log(`  Could not load DTO source file: ${dtoPath}`);
    return;
  }

  const classDecl = sourceFile.getClasses()[0];
  if (!classDecl) {
    console.log(`  No class declaration found in ${dtoPath}`);
    return;
  }

  const heritage = classDecl.getHeritageClauses()[0];
  if (!heritage) {
    console.log(`  No heritage clause (extends) found in ${dtoPath}`);
    return;
  }

  const omitCall = heritage
    .getTypeNodes()[0]
    ?.getFirstDescendantByKind(SyntaxKind.CallExpression);

  if (!omitCall) {
    console.log(`  No OmitType call found in ${dtoPath}`);
    return;
  }

  const args = omitCall.getArguments();
  if (args.length < 2) {
    console.log(
      `  OmitType call has too few arguments (${args.length}) in ${dtoPath}`,
    );
    return;
  }

  let omitArray = args[1];
  if (omitArray.isKind(SyntaxKind.AsExpression)) {
    omitArray = omitArray.getExpression();
  }

  if (!omitArray || !omitArray.isKind(SyntaxKind.ArrayLiteralExpression)) {
    console.log(
      `  Second argument of OmitType is not an array literal (kind: ${omitArray?.getKindName()}) in ${dtoPath}`,
    );
    return;
  }

  const existing = omitArray
    .getElements()
    .map((e) => e.getText().replace(/['"]/g, ''));

  const toAdd = relationFields.filter((f) => !existing.includes(f));

  if (toAdd.length === 0) {
    console.log(`  No new relation fields to add to ${path.basename(dtoPath)}`);
    return;
  }

  omitArray.addElements(toAdd.map((f) => `'${f}'`));
  sourceFile.saveSync();

  console.log(`✔ Updated ${path.basename(dtoPath)}: +${toAdd.join(', ')}`);
}

function run() {
  console.log(`Starting refactor script... MODULES_PATH: ${MODULES_PATH}`);
  const modules = fs.readdirSync(MODULES_PATH);

  for (const moduleName of modules) {
    const modulePath = path.join(MODULES_PATH, moduleName);
    if (!fs.statSync(modulePath).isDirectory()) continue;

    console.log(`Processing module: ${moduleName}`);
    const entitiesPath = path.join(modulePath, 'entities');
    const dtoPath = path.join(modulePath, 'dto');

    if (!fs.existsSync(entitiesPath)) {
      console.log(`  Entities path not found: ${entitiesPath}`);
      continue;
    }
    if (!fs.existsSync(dtoPath)) {
      console.log(`  DTO path not found: ${dtoPath}`);
      continue;
    }

    const entityFiles = fs
      .readdirSync(entitiesPath)
      .filter((f) => f.endsWith('.entity.ts'));

    for (const entityFile of entityFiles) {
      console.log(`  Processing entity: ${entityFile}`);
      const entityFullPath = path.join(entitiesPath, entityFile);

      // Ensure source file is loaded
      project.addSourceFileAtPath(entityFullPath);
      const relationFields = getRelationFields(entityFullPath);

      console.log(`  Relation fields found: [${relationFields.join(', ')}]`);
      if (relationFields.length === 0) continue;

      const entityName = entityFile.replace('.entity.ts', '');
      const dtoFile = `create-${entityName}.dto.ts`;
      const dtoFullPath = path.join(dtoPath, dtoFile);

      updateCreateDto(dtoFullPath, relationFields);
    }
  }
  console.log('Refactor script finished.');
}

run();
