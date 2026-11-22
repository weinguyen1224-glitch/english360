# Quick Reference


## Create a new entity with all CRUD:

```bash
npm run generate:module product
```

## Add a field to existing entity:

1. Edit entity file
2. Generate migration if needed
3. Update DTOs
4. Update tests

## Add new environment variable:

1. Add to `src/config/configuration.ts`
2. Add to `.env` file
3. Use via ConfigService

## Create custom repository method:

```typescript
// In repository
async findByEmail(email: string): Promise<User | null> {
  return this.repository.findOne({ where: { email } });
}
```

## Override base service method:

```typescript
// In service
async create(data: CreateUserDto): Promise<User> {
  // Custom logic before
  const user = await super.create(data);
  // Custom logic after
  return user;
}
```
