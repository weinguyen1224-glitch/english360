import { corsOriginOption } from "@common/http/cors-origin";
import { i18nExceptionFactory } from "@common/i18n/validation-exception.factory";
import { ResponseTransformInterceptor } from "@common/interceptors/response-transform.intercetor";
import {
  ClassSerializerInterceptor,
  INestApplication,
  InternalServerErrorException,
  ValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory, Reflector } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { resolve } from "path";
import { AppModule } from "./app.module";
import { HttpExceptionsFilter } from "./config/exception/http-exception.filter";

function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("My API")
    .setDescription("API description")
    .setVersion("1.0")
    .addTag("users")
    .addBearerAuth()
    .addApiKey({
      type: "apiKey",
      name: "X-API-KEY",
      in: "header",
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);

  // 👇 ép tất cả endpoint dùng bearer auth (như code của bạn)
  document.paths = Object.entries(document.paths).reduce(
    (prev, [pathKey, methods]) => {
      Object.keys(methods).forEach((method) => {
        if (!methods[method].security) {
          methods[method].security = [{ bearer: [] }];
        }
      });
      return { ...prev, [pathKey]: methods };
    },
    {},
  );

  SwaggerModule.setup("api", app, document, {
    jsonDocumentUrl: "api/json",
  });
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);
  const env = configService.get<string>("server.env");
  const isProd = env !== "development" && env !== "test";
  const corsOrigins = configService.get<string[]>("server.corsOrigins") ?? [];
  if (isProd && corsOrigins.length === 0) {
    throw new InternalServerErrorException(
      "CORS_ORIGIN must be set in production (comma-separated)",
    );
  }
  // ponytail: giả định 1 proxy (Cloudflare/nginx) phía trước; đổi số hop nếu khác.
  if (isProd) app.getHttpAdapter().getInstance().set("trust proxy", 1);
  // cross-origin: cho web/player khác origin tải audio /seed.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  // dev: reflect origin; prod: chỉ origin trong CORS_ORIGIN (hỗ trợ mẫu cổng, vd http://localhost:*)
  app.enableCors({
    origin: isProd ? corsOriginOption(corsOrigins) : true,
    credentials: true,
  });
  app.enableShutdownHooks();

  // Tài liệu dự án (docs/index.html); Dockerfile copy vào /app/docs.
  const docsHtml = resolve(__dirname, "../../../docs/index.html");
  app
    .getHttpAdapter()
    .getInstance()
    .get("/docs", (_req: unknown, res: { sendFile(p: string): void }) =>
      res.sendFile(docsHtml),
    );

  // Audio bài nghe (/seed/tests/audio/*.mp3): __dirname = dist|src, seed/ nằm cạnh. Middleware tĩnh chạy trước guard nên không cần JWT.
  app.useStaticAssets(resolve(__dirname, "..", "seed"), {
    prefix: "/seed",
    index: false,
    // Không cache cứng: file seed đổi nội dung mà giữ tên (vd thay audio) thì trình duyệt vẫn hỏi lại
    // server; file không đổi chỉ nhận 304 nhờ ETag/Last-Modified.
    maxAge: 0,
    etag: true,
    lastModified: true,
  });

  // SWAGGER_ENABLED=true bật docs ở prod (demo); mặc định tắt.
  if (!isProd || process.env.SWAGGER_ENABLED === "true") setupSwagger(app);

  app.useGlobalFilters(new HttpExceptionsFilter());
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  app.useGlobalInterceptors(new ResponseTransformInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: i18nExceptionFactory,
    }),
  );

  await app.listen(configService.get<number>("server.port") ?? 3000, "0.0.0.0");
}

bootstrap();
