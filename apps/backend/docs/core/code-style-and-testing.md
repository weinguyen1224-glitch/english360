# Code Style, Testing, Common Mistakes

## Code Style Rules

1. **No comments** - Code must be self-explanatory
2. **No console.log** - Use Logger from @nestjs/common
3. **Type safety** - Avoid `any`, use proper types
4. **Async/await** - No callbacks, no .then() chains
5. **Error handling** - Use built-in NestJS exceptions
6. **Imports** - Use path aliases (@common, @config, @modules)

## Testing

- Unit tests: `*.spec.ts` files alongside source
- E2E tests: `test/` directory
- Run tests: `npm test`
- Run with coverage: `npm run test:cov`

## Common Mistakes to Avoid

1. ❌ Creating files manually instead of using `generate:module`
2. ❌ Using `process.env` directly
3. ❌ Putting business logic in Controller
4. ❌ Writing SQL queries in Service
5. ❌ Duplicating DTO fields instead of using mapped types
6. ❌ Mixing interfaces with implementations in same file
7. ❌ Using `any` type
8. ❌ Adding comments instead of writing clear code

