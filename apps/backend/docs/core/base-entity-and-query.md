# Base Entity & Query Parameters

All entities automatically have these fields from `BaseEntity`:

```typescript
id: string (uuid)
ma: string (unique code)
stt: number (sort order, nullable)
createdAt: Date
updatedAt: Date
deletedAt: Date (soft delete)
```

## Query Parameters

All list endpoints support these query parameters:

- `filter`: JSON string with conditions
  - Example: `{"ten":{"$like":"Nguyen"},"trangThai":"ACTIVE"}`
  - Operators: `$eq`, `$ne`, `$in`, `$nin`, `$gt`, `$gte`, `$lt`, `$lte`, `$like`, `$regex`, `$exists`, `$isNull`, `$isNotNull`

- `select`: JSON array of fields to return
  - Example: `["id","ten","email"]`

- `populate`: JSON array of relations to load
  - Example: `["donVi","nguoiTao"]`

- `sort`: JSON object for ordering
  - Example: `{"createdAt":-1}` (1 for ASC, -1 for DESC)

- `page`: Page number (default: 1)

- `size`: Items per page (default: 20)

