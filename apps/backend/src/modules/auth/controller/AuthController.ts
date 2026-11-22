import { Public } from "@common/decorators/public.decorator";
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { LoginDto } from "../dto/login.dto";
import { RefreshDto } from "../dto/refresh.dto";
import { RegisterDto } from "../dto/register.dto";
import { AuthService } from "../services/auth.service";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @Public()
  @Post("login")
  login(@Req() req: Request, @Body() data: LoginDto) {
    return this.authService.login(req, data);
  }
  @Public()
  @Post("register")
  register(@Req() req: Request, @Body() data: RegisterDto) {
    return this.authService.register(req, data);
  }
  @Public()
  @Post("refresh")
  refresh(@Body() data: RefreshDto) {
    return this.authService.refresh(data.refreshToken);
  }
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post("logout")
  async logout(@Body() data: RefreshDto): Promise<void> {
    await this.authService.logout(data.refreshToken);
  }
}
