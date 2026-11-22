import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsInt,
  Min,
  IsOptional,
  IsBoolean,
  IsObject,
} from "class-validator";
import { Type } from "class-transformer";

// ============================================================================
// RESPONSE DTOs
// ============================================================================

export class CountResponseDto {
  @ApiProperty({
    description: "Số lượng bản ghi",
    example: 150,
    type: Number,
  })
  count: number;
}

/**
 * DTO cho response kiểm tra tồn tại
 */
export class ExistsResponseDto {
  @ApiProperty({
    description: "Kết quả kiểm tra tồn tại",
    example: true,
    type: Boolean,
  })
  exists: boolean;
}

/**
 * DTO cho response thống kê dashboard
 */
export class DashboardResponseDto {
  @ApiProperty({
    description: "Field được thống kê",
    example: "trangThai",
    type: String,
  })
  field: string;

  @ApiProperty({
    description: "Số lượng theo từng giá trị enum",
    example: {
      ACTIVE: 100,
      INACTIVE: 30,
      PENDING: 20,
    },
    type: Object,
  })
  counts: Record<string, number>;

  @ApiProperty({
    description: "Tổng số lượng",
    example: 150,
    type: Number,
  })
  total: number;
}

/**
 * DTO cho response cập nhật/xóa
 */
export class AffectedResponseDto {
  @ApiProperty({
    description: "Số bản ghi bị ảnh hưởng",
    example: 5,
    type: Number,
  })
  affected: number;

  @ApiPropertyOptional({
    description: "Dữ liệu raw từ database",
    example: null,
  })
  raw?: unknown;
}

/**
 * DTO cho request body soft-delete và restore
 */
export class FilterBodyDto {
  @ApiProperty({
    description: "Filter điều kiện dạng JSON string",
    example: '{"trangThai":"INACTIVE"}',
    type: String,
  })
  @IsString()
  filter: string;
}

// ============================================================================
// SWAGGER DECORATORS CONFIGURATION
// ============================================================================

/**
 * Cấu hình Swagger cho BaseController
 *
 * Sử dụng trong file base-controller.ts như sau:
 *
 * @Post()
 * @ApiOperation({ summary: 'Tạo mới', description: SWAGGER_CONFIG.create.description })
 * @ApiBody({ type: createDtoType, description: SWAGGER_CONFIG.create.bodyDescription })
 * @ApiResponse({ status: 201, description: 'Tạo thành công', type: entityType })
 * @ApiResponse({ status: 400, description: 'Dữ liệu không hợp lệ', type: ErrorResponseDto })
 * @ApiResponse({ status: 409, description: 'Mã đã tồn tại', type: ErrorResponseDto })
 */
export const SWAGGER_CONFIG = {
  // ==========================================================================
  // CREATE
  // ==========================================================================
  create: {
    summary: "Tạo mới",
    description: `Tạo mới một bản ghi trong hệ thống.

**Lưu ý:**
- Field \\"ma\\" phải là unique
- Các fields bắt buộc phụ thuộc vào entity cụ thể
- \\"id\\", \\"createdAt\\", \\"updatedAt\\" sẽ được tự động tạo`,
    bodyDescription:
      "Dữ liệu tạo mới (không cần truyền id, createdAt, updatedAt)",
    responses: {
      201: { description: "Tạo thành công" },
      400: { description: "Dữ liệu không hợp lệ - Validation error" },
      409: { description: "Mã (ma) đã tồn tại" },
    },
  },

  // ==========================================================================
  // DASHBOARD
  // ==========================================================================
  dashboard: {
    summary: "Thống kê theo enum",
    description: `Thống kê số lượng bản ghi theo các giá trị của một field enum.

**Query Parameters:**
- \\"select\\": Tên field enum cần thống kê (bắt buộc)
- \\"filter\\": Điều kiện lọc bổ sung (tùy chọn)

**Ví dụ:**
\`\`\`
GET /dashboard?select=trangThai&filter={"createdAt":{"$gte":"2024-01-01"}}
\`\`\`

**Response:**
\`\`\`json
{
  "field": "trangThai",
  "counts": {
    "ACTIVE": 100,
    "INACTIVE": 30,
    "PENDING": 20
  },
  "total": 150
}
\`\`\``,
    responses: {
      200: { description: "Thống kê thành công", type: DashboardResponseDto },
      400: { description: "Thiếu field select hoặc field không phải enum" },
    },
  },

  // ==========================================================================
  // GET PAGE (Pagination)
  // ==========================================================================
  getPage: {
    summary: "Lấy danh sách có phân trang",
    description: `Lấy danh sách bản ghi với phân trang và các tùy chọn lọc.


**Filter Operators:**
- \\"$eq\\": Bằng
- \\"$ne\\": Không bằng
- \\"$in\\": Trong danh sách
- \\"$nin\\": Không trong danh sách
- \\"$gt\\", \\"$gte\\": Lớn hơn (hoặc bằng)
- \\"$lt\\", \\"$lte\\": Nhỏ hơn (hoặc bằng)
- \\"$like\\": Tìm kiếm like (case-insensitive)
- \\"$regex\\": Regex pattern
- \\"$exists\\": Kiểm tra tồn tại field
- \\"$isNull\\", \\"$isNotNull\\": Kiểm tra null

**Ví dụ:**
\`\`\`
GET /page?page=1&size=20&filter={"ten":{"$like":"Nguyen"},"trangThai":"ACTIVE"}&sort={"createdAt":-1}&populate=["donVi"]
\`\`\`

**Response:**
\`\`\`json
{
  "items": [...],
  "total": 100,
  "page": 1,
  "size": 20,
  "totalPages": 5
}
\`\`\``,
    responses: {
      200: { description: "Lấy danh sách thành công" },
      400: { description: "Query parameters không hợp lệ" },
    },
  },

  // ==========================================================================
  // GET MANY (All)
  // ==========================================================================
  getMany: {
    summary: "Lấy tất cả (không phân trang)",
    description: `Lấy toàn bộ danh sách bản ghi không phân trang.

**Query Parameters:**

| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| limit | number | - | Giới hạn số lượng |
| offset | number | 0 | Bỏ qua số lượng đầu tiên |
| filter | string | - | Bộ lọc JSON |
| sort | string | - | Sắp xếp JSON |
| select | string | - | Chọn fields |
| populate | string | - | Load relations |

**Ví dụ:**
\`\`\`
GET /all?limit=100&offset=0&filter={"trangThai":"ACTIVE"}&select=["id","ten","email"]
\`\`\`

**Cảnh báo:** Không nên dùng endpoint này với bảng có số lượng lớn (>1000 records). Hãy dùng /page thay thế.`,
    responses: {
      200: { description: "Lấy danh sách thành công" },
      400: { description: "Query parameters không hợp lệ" },
    },
  },

  // ==========================================================================
  // COUNT
  // ==========================================================================
  count: {
    summary: "Đếm số lượng",
    description: `Đếm tổng số bản ghi theo điều kiện lọc.

**Query Parameters:**
- \\"filter\\": Bộ lọc JSON (tùy chọn)

**Ví dụ:**
\`\`\`
GET /count?filter={"trangThai":"ACTIVE","createdAt":{"$gte":"2024-01-01"}}
\`\`\`

**Response:**
\`\`\`json
{
  "count": 150
}
\`\`\``,
    responses: {
      200: { description: "Đếm thành công", type: CountResponseDto },
      400: { description: "Filter không hợp lệ" },
    },
  },

  // ==========================================================================
  // GET ONE
  // ==========================================================================
  getOne: {
    summary: "Lấy 1 bản ghi",
    description: `Lấy một bản ghi duy nhất theo điều kiện lọc.

**Tự động populate:** Endpoint này tự động load tất cả relations (one-to-many và many-to-one).

**Query Parameters:**
- \\"filter\\": Bộ lọc JSON (bắt buộc)
- \\"select\\": Chọn fields (tùy chọn)
- \\"populate\\": Load relations (tùy chọn, mặc định auto-populate)

**Ví dụ:**
\`\`\`
GET /one?filter={"email":"test@example.com"}
GET /one?filter={"ma":"USER001"}&select=["id","ten","email"]
\`\`\`

**Lưu ý:** Nếu không tìm thấy bản ghi, sẽ trả về null.`,
    responses: {
      200: { description: "Lấy bản ghi thành công" },
      400: { description: "Filter không hợp lệ" },
    },
  },

  // ==========================================================================
  // EXISTS
  // ==========================================================================
  exists: {
    summary: "Kiểm tra tồn tại",
    description: `Kiểm tra xem có bản ghi nào thỏa mãn điều kiện không.

**Query Parameters:**
- \\"filter\\": Bộ lọc JSON (bắt buộc)

**Ví dụ:**
\`\`\`
GET /exists?filter={"ma":"USER001"}
GET /exists?filter={"email":"test@example.com","trangThai":"ACTIVE"}
\`\`\`

**Response:**
\`\`\`json
{
  "exists": true
}
\`\`\``,
    responses: {
      200: { description: "Kiểm tra thành công", type: ExistsResponseDto },
      400: { description: "Filter không hợp lệ" },
    },
  },

  // ==========================================================================
  // GET BY ID
  // ==========================================================================
  getById: {
    summary: "Lấy theo ID",
    description: `Lấy bản ghi theo ID (UUID).

**Path Parameters:**
- \\"id\\": ID của entity (UUID format)

**Ví dụ:**
\`\`\`
GET /id/550e8400-e29b-41d4-a716-446655440000
\`\`\`

**Lưu ý:** Tự động populate tất cả relations.`,
    paramDescription: "ID của entity (UUID)",
    responses: {
      200: { description: "Lấy bản ghi thành công" },
      404: { description: "Không tìm thấy bản ghi với ID này" },
    },
  },

  // ==========================================================================
  // GET BY MA
  // ==========================================================================
  getByMa: {
    summary: "Lấy theo mã",
    description: `Lấy bản ghi theo mã định danh (field \\"ma\\").

**Path Parameters:**
- \\"ma\\": Mã định danh của entity

**Ví dụ:**
\`\`\`
GET /ma/USER001
GET /ma/DV001
\`\`\`

**Lưu ý:**
- Field \\"ma\\" là unique trong mỗi entity
- Tự động populate tất cả relations`,
    paramDescription: "Mã định danh của entity",
    responses: {
      200: { description: "Lấy bản ghi thành công" },
      404: { description: "Không tìm thấy bản ghi với mã này" },
    },
  },

  // ==========================================================================
  // UPDATE MANY
  // ==========================================================================
  updateMany: {
    summary: "Cập nhật nhiều records",
    description: `Cập nhật nhiều bản ghi cùng lúc theo điều kiện lọc.

**Query Parameters:**
- \\"filter\\": Bộ lọc JSON để chọn bản ghi cần cập nhật (bắt buộc)

**Request Body:**
- Dữ liệu cập nhật (không được cập nhật \\"id\\", \\"ma\\", \\"createdAt\\")

**Ví dụ:**
\`\`\`
PUT /update-many?filter={"trangThai":"PENDING"}
Body: {
  "trangThai": "ACTIVE",
  "ghiChu": "Đã xử lý"
}
\`\`\`

**Response:**
\`\`\`json
{
  "affected": 15,
  "raw": null
}
\`\`\`

**Cảnh báo:** Hành động này không thể hoàn tác. Hãy chắc chắn về điều kiện filter.`,
    bodyDescription: "Dữ liệu cần cập nhật (không bao gồm id, ma, createdAt)",
    responses: {
      200: { description: "Cập nhật thành công", type: AffectedResponseDto },
      400: { description: "Dữ liệu không hợp lệ" },
    },
  },

  // ==========================================================================
  // UPDATE BY ID
  // ==========================================================================
  updateById: {
    summary: "Cập nhật theo ID",
    description: `Cập nhật một bản ghi theo ID.

**Path Parameters:**
- \\"id\\": ID của entity cần cập nhật

**Request Body:**
- Dữ liệu cập nhật (không được cập nhật \\"id\\", \\"ma\\", \\"createdAt\\")

**Ví dụ:**
\`\`\`
PUT /550e8400-e29b-41d4-a716-446655440000
Body: {
  "ten": "Nguyễn Văn A",
  "trangThai": "ACTIVE"
}
\`\`\`

**Lưu ý:**
- Field \\"updatedAt\\" sẽ tự động cập nhật
- Không thể cập nhật \\"id\\", \\"ma\\", \\"createdAt\\"`,
    paramDescription: "ID của entity cần cập nhật",
    bodyDescription: "Dữ liệu cần cập nhật",
    responses: {
      200: { description: "Cập nhật thành công" },
      400: { description: "Dữ liệu không hợp lệ" },
      404: { description: "Không tìm thấy bản ghi với ID này" },
    },
  },

  // ==========================================================================
  // DELETE MANY
  // ==========================================================================
  deleteMany: {
    summary: "Xóa nhiều records",
    description: `Xóa nhiều bản ghi cùng lúc theo điều kiện lọc.

**Query Parameters:**
- \\"filter\\": Bộ lọc JSON để chọn bản ghi cần xóa (bắt buộc)

**Ví dụ:**
\`\`\`
DELETE /delete-many?filter={"trangThai":"DELETED","createdAt":{"$lt":"2023-01-01"}}
\`\`\`

**Response:**
\`\`\`json
{
  "affected": 50,
  "raw": null
}
\`\`\`

**Cảnh báo:**
- Hành động này KHÔNG THỂ HOÀN TÁC
- Dữ liệu sẽ bị xóa vĩnh viễn khỏi database
- Hãy chắc chắn về điều kiện filter trước khi thực hiện
- Nên dùng /soft-delete thay thế để có thể khôi phục sau này`,
    responses: {
      200: { description: "Xóa thành công", type: AffectedResponseDto },
      400: { description: "Filter không hợp lệ" },
    },
  },

  // ==========================================================================
  // DELETE BY ID
  // ==========================================================================
  deleteById: {
    summary: "Xóa theo ID",
    description: `Xóa một bản ghi theo ID.

**Path Parameters:**
- \\"id\\": ID của entity cần xóa

**Ví dụ:**
\`\`\`
DELETE /550e8400-e29b-41d4-a716-446655440000
\`\`\`

**Cảnh báo:**
- Hành động này KHÔNG THỂ HOÀN TÁC
- Dữ liệu sẽ bị xóa vĩnh viễn
- Nên dùng /soft-delete thay thế`,
    paramDescription: "ID của entity cần xóa",
    responses: {
      200: { description: "Xóa thành công", type: AffectedResponseDto },
      404: { description: "Không tìm thấy bản ghi với ID này" },
    },
  },

  // ==========================================================================
  // SOFT DELETE
  // ==========================================================================
  softDelete: {
    summary: "Soft delete (xóa mềm)",
    description: `Xóa mềm một bản ghi theo ID.

**Soft delete** là cơ chế đánh dấu bản ghi đã xóa bằng cách set "deletedAt" thay vì xóa vĩnh viễn.

**Path Parameters:**
- \`id\`: ID của entity cần xóa mềm

**Ví dụ:**
\`\`\`
POST /soft-delete/550e8400-e29b-41d4-a716-446655440000
\`\`\`

**Response:**
\`\`\`json
{
  "affected": 1,
  "raw": null
}
\`\`\`

**Lưu ý:**
- Bản ghi đã soft delete sẽ không xuất hiện trong các query thông thường
- Có thể khôi phục bằng endpoint /restore/:id
- Field "deletedAt" sẽ được set thành thời điểm hiện tại`,
    paramDescription: "ID của entity cần xóa mềm",
    responses: {
      200: { description: "Xóa mềm thành công", type: AffectedResponseDto },
      400: { description: "Dữ liệu không hợp lệ" },
      404: { description: "Không tìm thấy bản ghi với ID này" },
    },
  },

  // ==========================================================================
  // RESTORE
  // ==========================================================================
  restore: {
    summary: "Khôi phục entity đã soft delete",
    description: `Khôi phục một bản ghi đã bị soft delete theo ID.

**Path Parameters:**
- \`id\`: ID của entity cần khôi phục

**Ví dụ:**
\`\`\`
POST /restore/550e8400-e29b-41d4-a716-446655440000
\`\`\`

**Response:**
\`\`\`json
{
  "affected": 1,
  "raw": null
}
\`\`\`

**Lưu ý:**
- Chỉ khôi phục được bản ghi đã bị soft delete (deletedAt != null)
- Field "deletedAt" sẽ được set thành null
- Bản ghi sẽ xuất hiện lại trong các query thông thường`,
    paramDescription: "ID của entity cần khôi phục",
    responses: {
      200: { description: "Khôi phục thành công", type: AffectedResponseDto },
      400: { description: "Dữ liệu không hợp lệ" },
      404: { description: "Không tìm thấy bản ghi với ID này" },
    },
  },
};

// ============================================================================
// ERROR RESPONSE DTO
// ============================================================================

/**
 * DTO cho error response
 */
export class ErrorResponseDto {
  @ApiProperty({
    description: "HTTP status code",
    example: 400,
    type: Number,
  })
  statusCode: number;

  @ApiProperty({
    description: "Error message",
    example: "Validation failed",
    type: String,
  })
  message: string;

  @ApiPropertyOptional({
    description: "Error details (validation errors)",
    example: ["ten must be a string", "email must be an email"],
    type: [String],
  })
  errors?: string[];

  @ApiPropertyOptional({
    description: "Timestamp",
    example: "2024-01-15T10:30:00.000Z",
    type: String,
  })
  timestamp?: string;

  @ApiPropertyOptional({
    description: "Request path",
    example: "/api/users",
    type: String,
  })
  path?: string;
}

// ============================================================================
// USAGE EXAMPLE - Cách áp dụng vào BaseController
// ============================================================================

/*
import { SWAGGER_CONFIG, DashboardResponseDto, CountResponseDto,
         ExistsResponseDto, AffectedResponseDto, FilterBodyDto,
         ErrorResponseDto } from './base-controller-swagger.config';

export function BaseControllerFactory<...>(...) {
  @ApiExtraModels(entityType, DashboardResponseDto, CountResponseDto,
                  ExistsResponseDto, AffectedResponseDto, ErrorResponseDto)
  class BaseControllerHost {

    @Get('dashboard')
    @ApiOperation({
      summary: SWAGGER_CONFIG.dashboard.summary,
      description: SWAGGER_CONFIG.dashboard.description
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.dashboard.responses[200].description,
      type: DashboardResponseDto
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.dashboard.responses[400].description,
      type: ErrorResponseDto
    })
    async dashboard(@Query() query: GetDashBoardQueryDto) { ... }

    @Put('update-many')
    @ApiOperation({
      summary: SWAGGER_CONFIG.updateMany.summary,
      description: SWAGGER_CONFIG.updateMany.description
    })
    @ApiBody({
      type: updateDtoType,
      description: SWAGGER_CONFIG.updateMany.bodyDescription
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.updateMany.responses[200].description,
      type: AffectedResponseDto
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.updateMany.responses[400].description,
      type: ErrorResponseDto
    })
    updateMany(@Query() query: GetExistsQueryDto, @Body(updatePipe) body: TUpdateDto) { ... }

    @Delete('delete-many')
    @ApiOperation({
      summary: SWAGGER_CONFIG.deleteMany.summary,
      description: SWAGGER_CONFIG.deleteMany.description
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.deleteMany.responses[200].description,
      type: AffectedResponseDto
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.deleteMany.responses[400].description,
      type: ErrorResponseDto
    })
    async removeMany(@Query() query: GetExistsQueryDto) { ... }

    @Post('soft-delete')
    @ApiOperation({
      summary: SWAGGER_CONFIG.softDelete.summary,
      description: SWAGGER_CONFIG.softDelete.description
    })
    @ApiBody({
      type: FilterBodyDto,
      description: SWAGGER_CONFIG.softDelete.bodyDescription
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.softDelete.responses[200].description,
      type: AffectedResponseDto
    })
    async softDelete(@Body() body: FilterBodyDto) { ... }

    @Post('restore')
    @ApiOperation({
      summary: SWAGGER_CONFIG.restore.summary,
      description: SWAGGER_CONFIG.restore.description
    })
    @ApiBody({
      type: FilterBodyDto,
      description: SWAGGER_CONFIG.restore.bodyDescription
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.restore.responses[200].description,
      type: AffectedResponseDto
    })
    async restore(@Body() body: FilterBodyDto) { ... }
  }
}
*/
