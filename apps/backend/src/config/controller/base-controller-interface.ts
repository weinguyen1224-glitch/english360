import { HttpStatus } from "@nestjs/common";
import {
  ApiOperationOptions,
  ApiParamOptions,
  ApiQueryOptions,
  ApiResponseOptions,
} from "@nestjs/swagger";

export interface BaseRouteConfig {
  document?: {
    operator?: ApiOperationOptions;
    param?: Array<ApiParamOptions>;
    query?: Array<ApiQueryOptions>;
    response?: ApiResponseOptions;
    errorResponses?: Array<{ statusCode: HttpStatus }>;
  };
}
