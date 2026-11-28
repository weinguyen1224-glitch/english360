import { InternalServerErrorException, Logger } from "@nestjs/common";

export const getEnv = (key: string, defaultValue: string): string => {
  const value = process.env[key];
  if (value === undefined || value === "") {
    // nosemgrep: no-string-interpolation-in-log -- Nest Logger không có API tham số hoá
    Logger.warn(
      `Environment variable ${key} is not set. Using default value: ${defaultValue}`,
    );
    return defaultValue;
  }
  return value;
};

/** Chỉ nhận "true"/"false"; giá trị khác hoặc thiếu => defaultValue. */
export const getBoolEnv = (key: string, defaultValue: boolean): boolean => {
  const value = getEnv(key, String(defaultValue));
  if (value === "true") return true;
  if (value === "false") return false;
  return defaultValue;
};

// fail-closed: chỉ development/test mới dùng default dev
const nodeEnv = getEnv("NODE_ENV", "development");
const isProd = nodeEnv !== "development" && nodeEnv !== "test";

/** Production: thiếu biến => app không khởi động. Dev: dùng default + warn. */
const requireEnv = (key: string, devDefault: string): string => {
  if (isProd) {
    const value = getEnv(key, "");
    if (!value)
      throw new InternalServerErrorException(
        `Missing required env ${key} in production`,
      );
    return value;
  }
  return getEnv(key, devDefault);
};

export const enum Environment {
  Development = "development",
  Production = "production",
  Test = "test",
  Staging = "staging",
}
export interface Configuration {
  server: {
    port: number;
    env: Environment;
    corsOrigins: string[];
    /** Bật Swagger (/api) ở production, vd bản demo. Dev luôn bật. */
    swaggerEnabled: boolean;
  };
  i18n: {
    defaultLanguage: string;
  };
  database: {
    type: string;
    host: string;
    port: string;
    username: string;
    password: string;
    name: string;
    ssl: boolean;
    sslRejectUnauthorized: boolean;
    synchronize: boolean;
    migrationsRun: boolean;
  };
  jwt: {
    secret: string;
    expiresIn: string;
    refreshSecret: string;
    refreshExpiresIn: string;
  };
  redis: {
    enabled: boolean;
    url: string;
    host: string;
    port: number;
    password: string;
    db: number;
    tls: boolean;
    keyPrefix: string;
  };
  cloudflareR2: {
    accessKey: string;
    secretKey: string;
    apiUrl: string;
    bucket: string;
  };
  apiKeys: {
    imgBBKey: string;
  };

  /** LLM bất kỳ có API kiểu OpenAI. */
  llm: {
    baseUrl: string;
    apiKey: string;
    model: string;
    jsonMode: boolean;
  };
  llmMock: boolean;
  /** Số lần gọi LLM song song khi chấm, lấy trung vị. */
  gradingSamples: number;
  azureSpeech: {
    key: string;
    region: string;
  };
}

export default (): Configuration => ({
  server: {
    port: Number(getEnv("PORT", getEnv("SERVER_PORT", "3000"))),
    corsOrigins: getEnv("CORS_ORIGIN", "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    env: getEnv("NODE_ENV", "development") as Environment,
    swaggerEnabled: getEnv("SWAGGER_ENABLED", "false") === "true",
  },
  i18n: {
    defaultLanguage: getEnv("I18N_DEFAULT_LANGUAGE", "vi"),
  },
  database: {
    type: getEnv("DB_TYPE", "postgres"),
    host: getEnv("DB_HOST", "localhost"),
    port: getEnv("DB_PORT", "5432"),
    username: getEnv("DB_USERNAME", "postgres"),
    password: requireEnv("DB_PASSWORD", "postgres"),
    name: getEnv("DB_NAME", "postgres"),
    ssl: getBoolEnv("DB_SSL", false),
    sslRejectUnauthorized: getBoolEnv("DB_SSL_REJECT_UNAUTHORIZED", true),
    synchronize: !isProd && getBoolEnv("DB_SYNCHRONIZE", true),
    migrationsRun: getBoolEnv("DB_MIGRATIONS_RUN", false),
  },
  jwt: {
    secret: requireEnv("JWT_SECRET", "dev-only-secret"),
    expiresIn: getEnv("JWT_EXPIRES_IN", "1h"),
    refreshSecret: requireEnv("JWT_REFRESH_SECRET", "dev-only-refresh-secret"),
    refreshExpiresIn: getEnv("JWT_REFRESH_EXPIRES_IN", "7d"),
  },
  redis: {
    enabled: getBoolEnv("REDIS_ENABLED", false),
    url: getEnv("REDIS_URL", ""),
    host: getEnv("REDIS_HOST", "localhost"),
    port: Number(getEnv("REDIS_PORT", "6379")),
    password: getEnv("REDIS_PASSWORD", ""),
    db: Number(getEnv("REDIS_DB", "0")),
    tls: getBoolEnv("REDIS_TLS", false),
    keyPrefix: getEnv("REDIS_KEY_PREFIX", "app:"),
  },
  cloudflareR2: {
    accessKey: getEnv("CLOUDFLARE_R2_ACCESS_KEY", ""),
    secretKey: getEnv("CLOUDFLARE_R2_SECRET_KEY", ""),
    apiUrl: getEnv("CLOUDFLARE_R2_API_URL", ""),
    bucket: getEnv("CLOUDFLARE_R2_BUCKET", ""),
  },
  apiKeys: {
    imgBBKey: getEnv("IMGBB_API_KEY", ""),
  },
  llm: {
    baseUrl: getEnv("LLM_BASE_URL", "https://api.deepseek.com"),
    apiKey: getEnv("LLM_API_KEY", ""),
    model: getEnv("LLM_MODEL", "deepseek-chat"),
    jsonMode: getBoolEnv("LLM_JSON_MODE", true),
  },
  llmMock: getBoolEnv("LLM_MOCK", false),
  gradingSamples: Math.max(1, Number(getEnv("GRADING_SAMPLES", "3")) || 3),
  azureSpeech: {
    key: getEnv("AZURE_SPEECH_KEY", ""),
    region: getEnv("AZURE_SPEECH_REGION", "southeastasia"),
  },
});
