# Environment Configuration

**NEVER** use `process.env` directly in code!

### Step 1: Add to Configuration

Edit `src/config/configuration.ts`:

```typescript
export interface Configuration {
  // ... existing configs
  newFeature: {
    apiKey: string;
    endpoint: string;
  };
}

export default (): Configuration => ({
  // ... existing configs
  newFeature: {
    apiKey: getEnv("NEW_FEATURE_API_KEY", ""),
    endpoint: getEnv("NEW_FEATURE_ENDPOINT", ""),
  },
});
```

### Step 2: Use via ConfigService

```typescript
@Injectable()
export class SomeService {
  constructor(private configService: ConfigService) {}

  someMethod() {
    const apiKey = this.configService.get("newFeature.apiKey");
    const endpoint = this.configService.get("newFeature.endpoint");
  }
}
```

