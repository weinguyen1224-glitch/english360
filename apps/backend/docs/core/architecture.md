# Architecture

## 1. Separation of Concerns (SOLID)

**Controller**: Endpoint definitions only

- No business logic
- Use Swagger decorators for documentation
- Delegate all work to Service

**Service**: Business logic layer

- Parse DTOs and build query conditions/options
- Call Repository methods
- Handle transactions
- Throw appropriate exceptions (NotFoundException, BadRequestException)

**Repository**: Data access layer

- Only database queries
- Use TypeORM QueryBuilder or Repository methods
- Return raw entities

**DTO**: Data Transfer Objects

- Define input/output shapes
- Use `PickType`, `OmitType`, `PartialType` for inheritance when possible
- Add validation decorators from `class-validator`
- Add Swagger decorators from `@nestjs/swagger`

## 2. Data Flow: Controller → Service → Repository

**IMPORTANT**: Each layer has distinct responsibilities for handling query data:

**Controller Layer**:

- Receives HTTP requests with Query DTOs
- Passes DTO directly to Service (NO parsing)
- Example: `return this.service.getPage(query)`

**Service Layer**:

- Receives DTO and parses into `conditions` and `options`
- `conditions`: Filter criteria for WHERE clause (from `filter` param)
- `options`: Query modifiers like sort, select, populate, pagination
- Example:

```typescript
async getPage(queryDto: GetPageQueryDto): Promise<PageableDto<E>> {
  const conditions = queryDto.getParsedFilter() as QueryCondition<E>;
  const options: GetPageQuery<E> = {
    page: queryDto.page,
    size: queryDto.size,
    sort: queryDto.getParsedSort() as GetPageQuery<E>["sort"],
    select: queryDto.getParsedSelect() as GetPageQuery<E>["select"],
    populate: queryDto.getParsedPopulate() as GetPageQuery<E>["populate"],
  };
  return this.repository.getPage(conditions, options);
}
```

**Repository Layer**:

- Receives `conditions` and `options` separately
- `conditions`: Used for WHERE clause building
- `options`: Used for query modifiers (order, relations, pagination)
- Example:

```typescript
async getPage(
  conditions: QueryCondition<E>,
  query?: GetPageQuery<E>,
): Promise<PageableDto<E>> {
  const where = this.buildWhere(conditions);
  const options = this.buildQueryOptions(query);
  // Execute query with where and options
}
```

**Why this separation?**

- Controller stays thin and only routes requests
- Service handles business logic and query building
- Repository focuses purely on database execution
- Easy to test each layer independently
- Can reuse Service methods with different DTOs

## 3. Base Classes

All entities extend the base system:

```typescript
// Entity
export class User extends BaseEntity {
  @Column()
  ten: string;
}

// Repository
@Injectable()
export class UserRepository extends BaseRepository<User> {
  constructor(
    @InjectRepository(User)
    repository: Repository<User>,
  ) {
    super(repository);
  }
}

// Service
@Injectable()
export class UserService extends BaseService<
  User,
  CreateUserDto,
  UpdateUserDto
> {
  constructor(repository: UserRepository) {
    super(repository);
  }
}

// Controller
@Controller("users")
export class UserController extends BaseControllerFactory(
  User,
  CreateUserDto,
  UpdateUserDto,
) {
  constructor(service: UserService) {
    super(service);
  }
}
```

## 4. File Organization

Each module MUST follow this structure:

```
src/modules/<module-name>/
├── controllers/
│   └── <module-name>.controller.ts
├── services/
│   └── <module-name>.service.ts
├── repositories/
│   └── <module-name>.repository.ts
├── entities/
│   └── <module-name>.entity.ts
├── dto/
│   ├── create-<module-name>.dto.ts
│   ├── update-<module-name>.dto.ts
│   └── index.ts
├── interfaces/
│   └── <module-name>.interface.ts (if needed)
└── <module-name>.module.ts
```

## 5. Interface Naming

Interface KHÔNG dùng prefix `I` (rule `interface-prefix`). Entity là class, không cần `implements` interface trùng field.

```typescript
// SAI
export interface IUser {}

// ĐÚNG: dùng interface khi cần contract thật sự (vd. service port), đặt tên PascalCase
export interface UserNotifier {
  notify(userId: string): Promise<void>;
}
```

## 6. DTO Inheritance

Use NestJS mapped types to avoid duplication:

```typescript
// dto/create-user.dto.ts
export class CreateUserDto {
  @IsString()
  ten: string;

  @IsEmail()
  email: string;
}

// dto/update-user.dto.ts
export class UpdateUserDto extends PartialType(CreateUserDto) {}

// dto/user-response.dto.ts
export class UserResponseDto extends OmitType(CreateUserDto, [
  "password",
] as const) {
  @IsUUID()
  id: string;
}
```

