import * as fs from 'fs';
import * as path from 'path';

const moduleName = process.argv[2];

if (!moduleName) {
  console.error('❌ Vui lòng cung cấp tên module!');
  console.log('📝 Cách dùng: npm run generate:module <tên-module>');
  console.log('📝 Ví dụ: npm run generate:module user hoặc tai-lieu');
  process.exit(1);
}

const kebabCase = moduleName.toLowerCase();

const pascalCase = kebabCase
  .split('-')
  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
  .join('');

const camelCase = pascalCase.charAt(0).toLowerCase() + pascalCase.slice(1);

const modulePath = path.join(__dirname, '..', 'src', 'modules', kebabCase);

if (fs.existsSync(modulePath)) {
  console.error(`❌ Module "${moduleName}" đã tồn tại!`);
  process.exit(1);
}

const folders = ['entities', 'controllers', 'services', 'repositories', 'dto'];

folders.forEach((folder) => {
  fs.mkdirSync(path.join(modulePath, folder), { recursive: true });
});

const commonDir = path.join(modulePath, 'common');
if (!fs.existsSync(commonDir)) {
  fs.mkdirSync(commonDir, { recursive: true });
}

const entityTemplate = `import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('${kebabCase}')
export class ${pascalCase}Entity extends BaseEntity {
}
`;

const repositoryTemplate = `import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { ${pascalCase}Entity } from '@modules/${kebabCase}/entities/${kebabCase}.entity';

@Injectable()
export class ${pascalCase}Repository extends BaseRepository<${pascalCase}Entity> {
  constructor(
    @InjectRepository(${pascalCase}Entity)
    protected ${camelCase}Repository: Repository<${pascalCase}Entity>,
    protected dataSource: DataSource,
  ) {
    super(${camelCase}Repository, dataSource);
  }
}
`;

const serviceTemplate = `import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { ${pascalCase}Entity } from '@modules/${kebabCase}/entities/${kebabCase}.entity';
import { ${pascalCase}Repository } from '@modules/${kebabCase}/repositories/${kebabCase}.repository';
import { Create${pascalCase}Dto } from '@modules/${kebabCase}/dto/create-${kebabCase}.dto';
import { Update${pascalCase}Dto } from '@modules/${kebabCase}/dto/update-${kebabCase}.dto';

@Injectable()
export class ${pascalCase}Service extends BaseService<
  ${pascalCase}Entity,
  Create${pascalCase}Dto,
  Update${pascalCase}Dto
> {
  constructor(
    private readonly ${camelCase}Repository: ${pascalCase}Repository
  ) {
    super(${camelCase}Repository);
  }
}
`;

const controllerTemplate = `import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { ${pascalCase}Entity } from '@modules/${kebabCase}/entities/${kebabCase}.entity';
import { ${pascalCase}Service } from '@modules/${kebabCase}/services/${kebabCase}.service';
import { Create${pascalCase}Dto } from '@modules/${kebabCase}/dto/create-${kebabCase}.dto';
import { Update${pascalCase}Dto } from '@modules/${kebabCase}/dto/update-${kebabCase}.dto';

const BaseController = BaseControllerFactory<
  ${pascalCase}Entity,
  Create${pascalCase}Dto,
  Update${pascalCase}Dto
>(${pascalCase}Entity, Create${pascalCase}Dto, Update${pascalCase}Dto);

@ApiTags('${kebabCase}')
@Controller('${kebabCase}')
export class ${pascalCase}Controller extends BaseController {
  constructor(
    private readonly ${camelCase}Service: ${pascalCase}Service
  ) {
    super(${camelCase}Service);
  }
}
`;

const createDtoTemplate = `import { OmitType } from '@nestjs/swagger';
import { ${pascalCase}Entity } from '@modules/${kebabCase}/entities/${kebabCase}.entity';

export class Create${pascalCase}Dto extends OmitType(
  ${pascalCase}Entity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
`;

const updateDtoTemplate = `import { PartialType } from '@nestjs/swagger';
import { Create${pascalCase}Dto } from '@modules/${kebabCase}/dto/create-${kebabCase}.dto';

export class Update${pascalCase}Dto extends PartialType(Create${pascalCase}Dto) {}
`;

const conditionDtoTemplate = `import { PartialType } from '@nestjs/swagger';
import { ${pascalCase}Entity } from '@modules/${kebabCase}/entities/${kebabCase}.entity';

export class ${pascalCase}ConditionDto extends PartialType(${pascalCase}Entity) {}
`;

const moduleTemplate = `import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ${pascalCase}Entity } from '@modules/${kebabCase}/entities/${kebabCase}.entity';
import { ${pascalCase}Repository } from '@modules/${kebabCase}/repositories/${kebabCase}.repository';
import { ${pascalCase}Service } from '@modules/${kebabCase}/services/${kebabCase}.service';
import { ${pascalCase}Controller } from '@modules/${kebabCase}/controllers/${kebabCase}.controller';

@Module({
  imports: [TypeOrmModule.forFeature([${pascalCase}Entity])],
  controllers: [${pascalCase}Controller],
  providers: [${pascalCase}Service, ${pascalCase}Repository],
  exports: [${pascalCase}Service, ${pascalCase}Repository],
})
export class ${pascalCase}Module {}
`;

const files: { path: string; name: string; content: string }[] = [
  { path: 'entities', name: `${kebabCase}.entity.ts`, content: entityTemplate },
  { path: 'repositories', name: `${kebabCase}.repository.ts`, content: repositoryTemplate },
  { path: 'services', name: `${kebabCase}.service.ts`, content: serviceTemplate },
  { path: 'controllers', name: `${kebabCase}.controller.ts`, content: controllerTemplate },
  { path: 'dto', name: `create-${kebabCase}.dto.ts`, content: createDtoTemplate },
  { path: 'dto', name: `update-${kebabCase}.dto.ts`, content: updateDtoTemplate },
  { path: 'dto', name: `${kebabCase}-condition.dto.ts`, content: conditionDtoTemplate },
  { path: '', name: `${kebabCase}.module.ts`, content: moduleTemplate },
];

files.forEach((file) => {
  const filePath = path.join(modulePath, file.path, file.name);
  fs.writeFileSync(filePath, file.content);
  console.log(`✅ Đã tạo: ${file.path ? file.path + '/' : ''}${file.name}`);
});

const appModulePath = path.join(__dirname, '..', 'src', 'app.module.ts');
let appModuleContent = fs.readFileSync(appModulePath, 'utf8');

if (!appModuleContent.includes(`${pascalCase}Module`)) {
  appModuleContent =
    `import { ${pascalCase}Module } from '@modules/${kebabCase}/${kebabCase}.module';\n` +
    appModuleContent;
}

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
    const currentImports = appModuleContent.slice(startIndex, endIndex);
    if (!currentImports.includes(`${pascalCase}Module`)) {
      const trimmedImports = currentImports.trimEnd();
      const needsComma =
        trimmedImports.length > 0 && !trimmedImports.endsWith(',');
      const trailingWhitespace = currentImports.match(/\n\s*$/)
        ? currentImports.match(/\n\s*$/)[0]
        : '\n  ';

      const newImportsContent =
        trimmedImports +
        (needsComma ? ',' : '') +
        `\n    ${pascalCase}Module,` +
        trailingWhitespace;

      appModuleContent =
        appModuleContent.slice(0, startIndex) +
        newImportsContent +
        appModuleContent.slice(endIndex);
    }
  }
}

fs.writeFileSync(appModulePath, appModuleContent);

console.log('✅ Đã cập nhật AppModule');
console.log(`✅ Module "${pascalCase}" được tạo thành công!`);
