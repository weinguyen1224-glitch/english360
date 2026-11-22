import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";

import { Roles } from "@common/decorators/roles.decorator";
import { VaiTro } from "@modules/user/common/constant";
import { AiService } from "../services/ai.service";
import { AiQueryResponse } from "../common/constant";

@ApiTags("ai")
@Roles(VaiTro.ADMIN)
@Controller("ai")
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get("question")
  async getQuestion(@Query("text") text: string): Promise<AiQueryResponse> {
    return this.aiService.query({ question: text });
  }
}
