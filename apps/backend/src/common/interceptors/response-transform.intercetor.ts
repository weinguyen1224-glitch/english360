import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { map, Observable } from "rxjs";
import { ResponseDataDto } from "@common/dto/response-data.dto";

@Injectable()
export class ResponseTransformInterceptor<T> implements NestInterceptor<
  T,
  ResponseDataDto<T>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ResponseDataDto<T>> {
    return next.handle().pipe(
      map((data) => {
        if (data instanceof ResponseDataDto) {
          return data;
        }

        return new ResponseDataDto(data);
      }),
    );
  }
}
