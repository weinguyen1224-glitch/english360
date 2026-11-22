import { ApiProperty } from "@nestjs/swagger";

export class PageableDto<E = unknown> {
  total: number;
  page: number;
  size: number;
  totalPage: number;

  @ApiProperty()
  items: E[];

  constructor(
    total: number,
    page: number,
    size: number,
    totalPages: number,
    items: E[],
  ) {
    Object.assign(this, {
      total,
      page,
      size,
      totalPages,
      items,
    });
  }
}
