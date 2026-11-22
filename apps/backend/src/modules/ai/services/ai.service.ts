import { t } from "@common/i18n/t";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { SchemaService } from "src/modules/ai/services/schema.service";
import { AiRepository } from "../repositories/ai.repository";
import {
  AiQueryRequest,
  AiQueryResponse,
  GeneratedPreviewResult,
} from "../common/constant";
import {
  isSafeSql,
  sanitizeSqlForLogging,
} from "src/modules/ai/util/sql-guard.util";
import { SystemPromt, UserPrompt } from "../common/prompt";
import { DeepSeekProvider } from "@common/infrastructure/ai/deepseek.provider";

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly aiRepository: AiRepository,
    private readonly llmProvider: DeepSeekProvider,
    private readonly schemaService: SchemaService,
  ) {}
  async query(request: AiQueryRequest): Promise<AiQueryResponse> {
    if (!request.question || !request.question.trim()) {
      throw new BadRequestException(t("errors.ai.questionRequired"));
    }
    const question = request.question;
    const schema = this.schemaService.getCompactSchema();
    const systemPrompt = SystemPromt(schema);
    const userPrompt = UserPrompt(question);
    const generated = await this.llmProvider.generateSqlFromText(
      systemPrompt,
      userPrompt,
    );

    const sanitizedSql = sanitizeSqlForLogging(generated.sql);
    this.logger.debug(`Generated SQL from AI: ${sanitizedSql}`);
    if (!isSafeSql(generated.sql)) {
      this.logger.warn(`Blocked unsafe SQL from AI: ${sanitizedSql}`);
      throw new BadRequestException(t("errors.ai.unsafeSql"));
    }
    let result: Record<string, unknown>[];
    try {
      result = await this.aiRepository.runReadOnly(generated.sql);
    } catch (err) {
      this.logger.error(
        `Error executing AI-generated SQL: ${(err as Error).message}`,
      );
      throw new BadRequestException(t("errors.ai.sqlFailed"));
    }

    return {
      columns: Object.keys(result[0] ?? {}),
      rows: result.map((row) => Object.values(row)),
    };
  }

  async previewSql(question: string): Promise<GeneratedPreviewResult> {
    const schema = this.schemaService.getCompactSchema();
    const systemPrompt = SystemPromt(schema);
    const userPrompt = UserPrompt(question);
    return this.llmProvider.generateSqlFromText(systemPrompt, userPrompt);
  }
}
