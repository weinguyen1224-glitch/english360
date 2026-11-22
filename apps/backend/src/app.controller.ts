import { Public } from "@common/decorators/public.decorator";
import { Body, Controller, Get, Post } from "@nestjs/common";
import { AppService } from "./app.service";

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @Public()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get("health")
  @Public()
  health(): ReturnType<AppService["health"]> {
    return this.appService.health();
  }

  @Get("ping")
  @Public()
  ping(): { message: string; timestamp: string } {
    return this.appService.ping();
  }

  @Post("echo")
  @Public()
  echo(@Body() body: unknown): { received: unknown } {
    return this.appService.echo(body);
  }
}
