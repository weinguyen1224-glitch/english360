import { FileCustomInterceptor } from "@common/interceptors/file.interceptor";
import { applyDecorators, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";

export const UploadFile = () =>
  applyDecorators(
    UseInterceptors(FileInterceptor("file")),
    UseInterceptors(FileCustomInterceptor),
  );
