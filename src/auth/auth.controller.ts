import type { Response } from 'express';
import { Body, Controller, Post, Res, ValidationPipe } from '@nestjs/common';
import { createResponse } from '../common/filters/response.filter';
import { AuthService } from './auth.service';
import {
  RegistrationDto,
  VerificationDto,
  LoginDto,
  LoginWithRefreshTokenDto,
  ResetPasswordDto,
  ResetPasswordVerificationDto,
  ResetPasswordSetDto,
} from './auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('registration')
  async registration(
    @Body(ValidationPipe) registrationObj: RegistrationDto,
    @Res() res: Response,
  ) {
    const result = await this.authService.registration(registrationObj);
    return res.status(result.statusCode).json(createResponse(result));
  }

  @Post('registration/verification')
  async registrationVerification(
    @Body(ValidationPipe) verificationObj: VerificationDto,
    @Res() res: Response,
  ) {
    const result =
      await this.authService.registrationVerification(verificationObj);
    return res.status(result.statusCode).json(createResponse(result));
  }

  @Post('login')
  async login(@Body(ValidationPipe) loginObj: LoginDto, @Res() res: Response) {
    const result = await this.authService.login(loginObj);
    return res.status(result.statusCode).json(createResponse(result));
  }

  @Post('login/refresh-token')
  async loginWithRefreshToken(
    @Body(ValidationPipe) dto: LoginWithRefreshTokenDto,
    @Res() res: Response,
  ) {
    const result = await this.authService.loginWithRefreshToken(dto);
    return res.status(result.statusCode).json(createResponse(result));
  }

  @Post('reset-password')
  async resetPassword(
    @Body(ValidationPipe) resetPasswordObj: ResetPasswordDto,
    @Res() res: Response,
  ) {
    const result = await this.authService.resetPassword(resetPasswordObj);
    return res.status(result.statusCode).json(createResponse(result));
  }

  @Post('reset-password/verification')
  async resetPasswordVerification(
    @Body(ValidationPipe)
    resetPasswordVerificationObj: ResetPasswordVerificationDto,
    @Res() res: Response,
  ) {
    const result = await this.authService.resetPasswordVerification(
      resetPasswordVerificationObj,
    );
    return res.status(result.statusCode).json(createResponse(result));
  }

  @Post('reset-password/set-password')
  async resetPasswordSet(
    @Body(ValidationPipe) resetPasswordSetObj: ResetPasswordSetDto,
    @Res() res: Response,
  ) {
    const result = await this.authService.resetPasswordSet(resetPasswordSetObj);
    return res.status(result.statusCode).json(createResponse(result));
  }
}
