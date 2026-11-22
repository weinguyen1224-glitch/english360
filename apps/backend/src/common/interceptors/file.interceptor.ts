import { t } from "@common/i18n/t";
import { ALLOW_MIME_TYPES } from "src/modules/file/common/constant";
import { compressFile } from "src/modules/file/util/file.util";
import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { throwError } from "rxjs";
const LEGACY_OFFICE_MIME = new Set([
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
]);

@Injectable()
export class FileCustomInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest<Express.Request>();
    if (!req.file) {
      return next.handle().pipe(() =>
        throwError(() => {
          throw new BadRequestException(t("errors.file.required"));
        }),
      );
    }
    

    const { buffer, fileType } = await compressFile(req.file.buffer);
    // ponytail: .doc/.xls/.ppt đều là container OLE ("cfb"), magic bytes không phân biệt được;
    // chỉ tin mimetype client trong nhóm office legacy. Nâng cấp: parse CFB stream để xác định loại thật.
    const isLegacyOffice =
      fileType?.ext === "cfb" && LEGACY_OFFICE_MIME.has(req.file.mimetype);
    if (
      !isLegacyOffice &&
      !ALLOW_MIME_TYPES.data.some((m) => m.type === fileType?.mime)
    ) {
      return next.handle().pipe(() => {
        return throwError(() => {
          throw new BadRequestException(t("errors.file.invalidMime"));
        })
      });
    }
    req.file.buffer = buffer;
    req.file.size = buffer.byteLength;
    req.file.mimetype = isLegacyOffice
      ? req.file.mimetype
      : fileType?.mime || req.file.mimetype;
    return next.handle().pipe();
  }
}
