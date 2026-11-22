import {
  ApiListResponse,
  ApiPageResponse,
  ApiRecordResponse,
} from "@common/decorators/api.decorator";
import { AbstractValidationPipe } from "@common/pipe/abstract-validation.pipe";
import {
  AffectedResponseDto,
  CountResponseDto,
  DashboardResponseDto,
  ErrorResponseDto,
  ExistsResponseDto,
  FilterBodyDto,
  SWAGGER_CONFIG,
} from "@config/controller/base-controller-swagger.config";
import { BaseEntity } from "@config/entity/base-entity";
import {
  Body,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Type,
  UsePipes,
} from "@nestjs/common";
import {
  ApiBody,
  ApiExtraModels,
  ApiOperation,
  ApiParam,
  ApiResponse,
} from "@nestjs/swagger";
import {
  GetCountQueryDto,
  GetDashBoardQueryDto,
  GetExistsQueryDto,
  GetManyQueryDto,
  GetOneQueryDto,
  GetPageQueryDto,
} from "../../common/dto/common-query.dto";
import {
  DeleteResult,
  PageableDto,
  UpdateResult,
} from "../../common/interfaces/repository.interface";
import { BaseService } from "../service/base-service";

export function BaseControllerFactory<
  TEntity extends BaseEntity,
  TCreateDto,
  TUpdateDto,
>(
  entityType: Type<TEntity>,
  createDtoType: Type<TCreateDto>,
  updateDtoType: Type<TUpdateDto>,
): Type<object> {
  const createPipe = new AbstractValidationPipe(
    { whitelist: true },
    { body: createDtoType },
  );
  const updatePipe = new AbstractValidationPipe(
    { whitelist: true },
    { body: updateDtoType },
  );
  @ApiExtraModels(
    entityType,
    DashboardResponseDto,
    CountResponseDto,
    ExistsResponseDto,
    AffectedResponseDto,
    FilterBodyDto,
    ErrorResponseDto,
  )
  class BaseControllerHost {
    constructor(
      protected readonly service: BaseService<TEntity, TCreateDto, TUpdateDto>,
    ) {}

    @Post()
    @ApiOperation({
      summary: SWAGGER_CONFIG.create.summary,
      description: SWAGGER_CONFIG.create.description,
    })
    @ApiBody({
      type: createDtoType,
      description: SWAGGER_CONFIG.create.bodyDescription,
    })
    @ApiResponse({
      status: 201,
      description: SWAGGER_CONFIG.create.responses[201].description,
      type: entityType,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.create.responses[400].description,
      type: ErrorResponseDto,
    })
    @ApiResponse({
      status: 409,
      description: SWAGGER_CONFIG.create.responses[409].description,
      type: ErrorResponseDto,
    })
    @UsePipes(createPipe)
    async create(@Body() createDto: TCreateDto): Promise<TEntity> {
      return this.service.create(createDto);
    }

    @Get("dashboard")
    @ApiOperation({
      summary: SWAGGER_CONFIG.dashboard.summary,
      description: SWAGGER_CONFIG.dashboard.description,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.dashboard.responses[200].description,
      type: DashboardResponseDto,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.dashboard.responses[400].description,
      type: ErrorResponseDto,
    })
    async dashboard(@Query() query: GetDashBoardQueryDto) {
      return this.service.getEnumStats(query);
    }

    @Get("page")
    @ApiOperation({
      summary: SWAGGER_CONFIG.getPage.summary,
      description: SWAGGER_CONFIG.getPage.description,
    })
    @ApiPageResponse(entityType)
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.getPage.responses[400].description,
      type: ErrorResponseDto,
    })
    async getPage(
      @Query() query: GetPageQueryDto,
    ): Promise<PageableDto<TEntity>> {
      return this.service.getPage(query);
    }

    @Get("all")
    @ApiOperation({
      summary: SWAGGER_CONFIG.getMany.summary,
      description: SWAGGER_CONFIG.getMany.description,
    })
    @ApiListResponse(entityType)
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.getMany.responses[400].description,
      type: ErrorResponseDto,
    })
    async getMany(@Query() query: GetManyQueryDto): Promise<TEntity[]> {
      return this.service.getMany(query);
    }

    @Get("count")
    @ApiOperation({
      summary: SWAGGER_CONFIG.count.summary,
      description: SWAGGER_CONFIG.count.description,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.count.responses[200].description,
      type: CountResponseDto,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.count.responses[400].description,
      type: ErrorResponseDto,
    })
    async count(@Query() query: GetCountQueryDto): Promise<{ count: number }> {
      const count = await this.service.count(query);
      return { count };
    }

    @Get("one")
    @ApiOperation({
      summary: SWAGGER_CONFIG.getOne.summary,
      description: SWAGGER_CONFIG.getOne.description,
    })
    @ApiRecordResponse(entityType)
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.getOne.responses[400].description,
      type: ErrorResponseDto,
    })
    async getOne(@Query() query: GetOneQueryDto): Promise<TEntity> {
      return this.service.getOne(query);
    }

    @Get("exists")
    @ApiOperation({
      summary: SWAGGER_CONFIG.exists.summary,
      description: SWAGGER_CONFIG.exists.description,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.exists.responses[200].description,
      type: ExistsResponseDto,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.exists.responses[400].description,
      type: ErrorResponseDto,
    })
    async exists(
      @Query() query: GetExistsQueryDto,
    ): Promise<{ exists: boolean }> {
      const exists = await this.service.exists(query);
      return { exists };
    }

    @Get("id/:id")
    @ApiOperation({
      summary: SWAGGER_CONFIG.getById.summary,
      description: SWAGGER_CONFIG.getById.description,
    })
    @ApiParam({
      name: "id",
      description: SWAGGER_CONFIG.getById.paramDescription,
    })
    @ApiRecordResponse(entityType)
    @ApiResponse({
      status: 404,
      description: SWAGGER_CONFIG.getById.responses[404].description,
      type: ErrorResponseDto,
    })
    async findOne(
      @Param("id") id: string,
      @Query() query: GetOneQueryDto,
    ): Promise<TEntity> {
      const options = query.getParsedPopulate
        ? {
            // SAFETY: populate là string[] đã parse từ query; tên field được kiểm tra ở tầng repository (assertAllowed), generic TEntity không cho TypeScript xác nhận.
            populate: query.getParsedPopulate() as unknown as (keyof TEntity)[],
          }
        : undefined;
      return this.service.getById(id, options);
    }

    @Get("ma/:ma")
    @ApiOperation({
      summary: SWAGGER_CONFIG.getByMa.summary,
      description: SWAGGER_CONFIG.getByMa.description,
    })
    @ApiParam({
      name: "ma",
      description: SWAGGER_CONFIG.getByMa.paramDescription,
    })
    @ApiRecordResponse(entityType)
    @ApiResponse({
      status: 404,
      description: SWAGGER_CONFIG.getByMa.responses[404].description,
      type: ErrorResponseDto,
    })
    async findByMa(
      @Param("ma") ma: string,
      @Query() query: GetOneQueryDto,
    ): Promise<TEntity> {
      const options = query.getParsedPopulate
        ? {
            // SAFETY: populate là string[] đã parse từ query; tên field được kiểm tra ở tầng repository (assertAllowed), generic TEntity không cho TypeScript xác nhận.
            populate: query.getParsedPopulate() as unknown as (keyof TEntity)[],
          }
        : undefined;
      return this.service.getByMa(ma, options);
    }

    @Put("update-many")
    @ApiOperation({
      summary: SWAGGER_CONFIG.updateMany.summary,
      description: SWAGGER_CONFIG.updateMany.description,
    })
    @ApiBody({
      type: updateDtoType,
      description: SWAGGER_CONFIG.updateMany.bodyDescription,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.updateMany.responses[200].description,
      type: AffectedResponseDto,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.updateMany.responses[400].description,
      type: ErrorResponseDto,
    })
    updateMany(
      @Query() query: GetExistsQueryDto,
      @Body(updatePipe) body: TUpdateDto,
    ) {
      return this.service.updateMany(query, body);
    }

    @Put(":id")
    @ApiOperation({
      summary: SWAGGER_CONFIG.updateById.summary,
      description: SWAGGER_CONFIG.updateById.description,
    })
    @ApiParam({
      name: "id",
      description: SWAGGER_CONFIG.updateById.paramDescription,
    })
    @ApiBody({
      type: updateDtoType,
      description: SWAGGER_CONFIG.updateById.bodyDescription,
    })
    @ApiRecordResponse(entityType)
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.updateById.responses[400].description,
      type: ErrorResponseDto,
    })
    @ApiResponse({
      status: 404,
      description: SWAGGER_CONFIG.updateById.responses[404].description,
      type: ErrorResponseDto,
    })
    @UsePipes(updatePipe)
    async update(
      @Param("id") id: string,
      @Body() updateDto: TUpdateDto,
    ): Promise<TEntity> {
      return this.service.update(id, updateDto);
    }

    @Delete("delete-many")
    @ApiOperation({
      summary: SWAGGER_CONFIG.deleteMany.summary,
      description: SWAGGER_CONFIG.deleteMany.description,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.deleteMany.responses[200].description,
      type: AffectedResponseDto,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.deleteMany.responses[400].description,
      type: ErrorResponseDto,
    })
    async removeMany(@Query() query: GetExistsQueryDto): Promise<DeleteResult> {
      return this.service.deleteMany(query);
    }

    @Delete(":id")
    @ApiOperation({
      summary: SWAGGER_CONFIG.deleteById.summary,
      description: SWAGGER_CONFIG.deleteById.description,
    })
    @ApiParam({
      name: "id",
      description: SWAGGER_CONFIG.deleteById.paramDescription,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.deleteById.responses[200].description,
      type: AffectedResponseDto,
    })
    @ApiResponse({
      status: 404,
      description: SWAGGER_CONFIG.deleteById.responses[404].description,
      type: ErrorResponseDto,
    })
    async remove(@Param("id") id: string): Promise<DeleteResult> {
      return this.service.delete(id);
    }

    @Post("soft-delete/:id")
    @ApiOperation({
      summary: SWAGGER_CONFIG.softDelete.summary,
      description: SWAGGER_CONFIG.softDelete.description,
    })
    @ApiParam({
      name: "id",
      description: SWAGGER_CONFIG.softDelete.paramDescription,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.softDelete.responses[200].description,
      type: AffectedResponseDto,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.softDelete.responses[400].description,
      type: ErrorResponseDto,
    })
    @ApiResponse({
      status: 404,
      description: SWAGGER_CONFIG.softDelete.responses[404].description,
      type: ErrorResponseDto,
    })
    async softDelete(@Param("id") id: string): Promise<DeleteResult> {
      return this.service.softDelete(id);
    }

    @Post("restore/:id")
    @ApiOperation({
      summary: SWAGGER_CONFIG.restore.summary,
      description: SWAGGER_CONFIG.restore.description,
    })
    @ApiParam({
      name: "id",
      description: SWAGGER_CONFIG.restore.paramDescription,
    })
    @ApiResponse({
      status: 200,
      description: SWAGGER_CONFIG.restore.responses[200].description,
      type: AffectedResponseDto,
    })
    @ApiResponse({
      status: 400,
      description: SWAGGER_CONFIG.restore.responses[400].description,
      type: ErrorResponseDto,
    })
    @ApiResponse({
      status: 404,
      description: SWAGGER_CONFIG.restore.responses[404].description,
      type: ErrorResponseDto,
    })
    async restore(@Param("id") id: string): Promise<UpdateResult> {
      return this.service.restore(id);
    }
  }
  return BaseControllerHost;
}
