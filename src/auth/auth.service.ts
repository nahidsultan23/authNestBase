import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ImethodCommonResponse } from '../common/interfaces/common.interface';
import {
  RegistrationDto,
  VerificationDto,
  LoginDto,
  LoginWithRefreshTokenDto,
  ResetPasswordDto,
  ResetPasswordVerificationDto,
  ResetPasswordSetDto,
} from './auth.dto';
import { User, UserDocument } from './schemas/user.schema';
import { UserTemp, UserTempDocument } from './schemas/user-temp.schema';
import {
  UserPasswordResetTemp,
  UserPasswordResetTempDocument,
} from './schemas/user-password-reset-temp.schema';
import {
  RefreshToken,
  RefreshTokenDocument,
} from './schemas/refreshToken.schema';
import {
  getHashedValue,
  generateRandomString,
  compareHashedValue,
  parseExpiryToMs,
} from '../utils/helper.util';
import { EmailService } from '../email/email.service';
import { envVariables } from '../config';
import { AuthProviderType, AuthStatus } from './auth.enum';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(UserTemp.name) private userTempModel: Model<UserTempDocument>,
    @InjectModel(UserPasswordResetTemp.name)
    private userPasswordResetTempModel: Model<UserPasswordResetTempDocument>,
    @InjectModel(RefreshToken.name)
    private refreshTokenModel: Model<RefreshTokenDocument>,
    private emailService: EmailService,
    private jwtService: JwtService,
  ) {}

  async registration(
    registrationObj: RegistrationDto,
  ): Promise<ImethodCommonResponse> {
    const res: ImethodCommonResponse = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      const email = registrationObj.email.toLowerCase();

      // Check if user exists and has local auth
      const existingUser = await this.userModel.findOne({
        uniqueEmail: email,
      });
      const hasLocalAuth =
        existingUser?.authProviders?.some(
          (ap) => ap.type === AuthProviderType.Local,
        ) || false;

      // If user exists with local auth, short-circuit
      if (existingUser && hasLocalAuth) {
        const emailSubject = 'Account Already Exists';
        const emailBody = this.generateAlreadyRegisteredEmailHtml(
          email,
          envVariables.client.loginClientUri,
          envVariables.client.resetPasswordClientUri,
        );

        try {
          await this.emailService.sendEmail({
            from: `${envVariables.product.companyName} <${envVariables.emailConfiguration.authFromEmail}>`,
            to: [email],
            subject: emailSubject,
            body: emailBody,
          });
        } catch (error: any) {
          error.errors.registration = error.errors.email;
          delete error.errors.email;
          throw error;
        }

        // Return success response
        res.statusCode = HttpStatus.OK;
        res.message = 'Registration request successful';
        return res;
      }

      // Proceed with temp registration process
      const hashedPassword = await getHashedValue(registrationObj.password);

      const verificationCode = generateRandomString(300);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      await this.userTempModel.create({
        verificationCode,
        email,
        password: hashedPassword,
        createdAt: new Date(),
        expiresAt,
      });

      // Clean up old records if more than 10 exist for this email
      const allRecordsForEmail = await this.userTempModel
        .find({ email })
        .sort({ createdAt: -1 });

      const maxRecordsForEmail = 10;
      if (allRecordsForEmail.length > maxRecordsForEmail) {
        const recordsToDelete = allRecordsForEmail.slice(maxRecordsForEmail);
        const idsToDelete = recordsToDelete.map((record) => record._id);
        await this.userTempModel.deleteMany({ _id: { $in: idsToDelete } });
      }

      // Send verification email with code URL
      const emailSubject = 'Verify Your Email Address';
      const verificationUrl = `${envVariables.client.registrationVerificationClientUri}?code=${verificationCode}`;
      const emailBody = this.generateVerificationEmailHtml(verificationUrl);

      try {
        await this.emailService.sendEmail({
          from: `${envVariables.product.companyName} <${envVariables.emailConfiguration.authFromEmail}>`,
          to: [email],
          subject: emailSubject,
          body: emailBody,
        });
      } catch (error: any) {
        error.errors.registration = error.errors.email;
        delete error.errors.email;
        throw error;
      }

      res.statusCode = HttpStatus.OK;
      res.message = 'Registration request successful';
      return res;
    } catch (error: any) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        registration: [error.message || 'Something went wrong'],
      };
      return res;
    }
  }

  async registrationVerification(
    verificationObj: VerificationDto,
  ): Promise<ImethodCommonResponse> {
    const { verificationCode } = verificationObj;
    const res: ImethodCommonResponse = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      // Find the verification record in userTemp
      const userTempRecord = await this.userTempModel.findOne({
        verificationCode,
      });

      if (!userTempRecord) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Invalid or expired verification code';
        res.errors = {
          verificationCode: [
            'The verification code is invalid or has expired.',
          ],
        };
        return res;
      }

      // Check if verification code has expired
      const currentTime = new Date();
      if (currentTime > userTempRecord.expiresAt) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Invalid or expired verification code';
        res.errors = {
          verificationCode: [
            'The verification code is invalid or has expired.',
          ],
        };
        return res;
      }

      const email = userTempRecord.email;

      // Check if user already exists
      let user = await this.userModel.findOne({ uniqueEmail: email });

      if (user) {
        // Update existing user with local auth provider if not already present
        const hasLocalAuth = user.authProviders?.some(
          (ap) => ap.type === AuthProviderType.Local,
        );
        if (!hasLocalAuth) {
          user.authProviders.push({
            type: AuthProviderType.Local,
            password: userTempRecord.password,
          });
          user = await user.save();
        } else {
          res.statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
          res.message = 'Internal server error';
          res.errors = {
            verificationCode: [
              'Something went wrong during verification. Please try to register again.',
            ],
          };
          return res;
        }
      } else {
        // Create new user with local auth provider
        user = await this.userModel.create({
          email,
          uniqueEmail: email, // Set uniqueEmail for sparse unique index
          authProviders: [
            {
              type: AuthProviderType.Local,
              password: userTempRecord.password,
            },
          ],
          status: AuthStatus.Active,
        });
      }

      // Send successful verification email
      const emailSubject = 'Account Successfully Created';
      const emailBody = this.generateSuccessfulVerificationEmailHtml(
        envVariables.client.loginClientUri,
      );

      try {
        await this.emailService.sendEmail({
          from: `${envVariables.product.companyName} <${envVariables.emailConfiguration.authFromEmail}>`,
          to: [email],
          subject: emailSubject,
          body: emailBody,
        });
      } catch (error: any) {
        error.errors.verificationCode = error.errors.email;
        delete error.errors.email;
        throw error;
      }

      // Delete all temp records for this email
      await this.userTempModel.deleteMany({ email });

      res.statusCode = HttpStatus.OK;
      res.message = 'Email verification successful';
      return res;
    } catch (error: any) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        verificationCode: [error.message || 'Something went wrong'],
      };
      return res;
    }
  }

  async login(loginObj: LoginDto): Promise<ImethodCommonResponse> {
    const res: ImethodCommonResponse = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      const email = loginObj.email.toLowerCase();

      // Find user by email
      const user = await this.userModel.findOne({ uniqueEmail: email });

      if (!user) {
        res.statusCode = HttpStatus.UNAUTHORIZED;
        res.message = 'Invalid email or password';
        res.errors = {
          login: ['The email or password you entered is incorrect'],
        };
        return res;
      }

      // Find local auth provider
      const localAuth = user.authProviders?.find(
        (ap) => ap.type === AuthProviderType.Local,
      );

      if (!localAuth || !localAuth.password) {
        res.statusCode = HttpStatus.UNAUTHORIZED;
        res.message = 'Invalid email or password';
        res.errors = {
          login: ['The email or password you entered is incorrect'],
        };
        return res;
      }

      // Verify password
      const isPasswordValid = await compareHashedValue(
        loginObj.password,
        localAuth.password,
      );

      if (!isPasswordValid) {
        res.statusCode = HttpStatus.UNAUTHORIZED;
        res.message = 'Invalid email or password';
        res.errors = {
          login: ['The email or password you entered is incorrect'],
        };
        return res;
      }

      // Check if user is active
      if (user.status !== AuthStatus.Active) {
        res.statusCode = HttpStatus.FORBIDDEN;
        res.message = 'Account is not active';
        res.errors = {
          status: [`Your account has been ${user.status.toLowerCase()}`],
        };
        return res;
      }

      // Generate JWT tokens and store them in the database
      const tokens = await this.generateTokens(
        user._id.toString(),
        user.email,
        envVariables.jwt.jwtAccessTokenSecret,
        envVariables.jwt.jwtRefreshTokenSecret,
        envVariables.jwt.jwtAccessTokenExpiry,
        envVariables.jwt.jwtRefreshTokenExpiry,
      );

      res.statusCode = HttpStatus.OK;
      res.message = 'Login successful';
      res.data = {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
      return res;
    } catch (error: any) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        login: [error.message || 'Something went wrong'],
      };
      return res;
    }
  }

  async loginWithRefreshToken(
    dto: LoginWithRefreshTokenDto,
  ): Promise<ImethodCommonResponse> {
    const { refreshToken } = dto;
    const res: ImethodCommonResponse = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      // Verify the refresh token JWT signature and expiry
      let payload: any;
      try {
        payload = this.jwtService.verify(refreshToken, {
          secret: envVariables.jwt.jwtRefreshTokenSecret,
        });
      } catch {
        res.statusCode = HttpStatus.UNAUTHORIZED;
        res.message = 'Invalid or expired refresh token';
        res.errors = {
          refreshToken: ['The refresh token is invalid or has expired'],
        };
        return res;
      }

      // Extract sid from payload
      const sid = payload.sid;
      if (!sid) {
        res.statusCode = HttpStatus.UNAUTHORIZED;
        res.message = 'Invalid or expired refresh token';
        res.errors = {
          refreshToken: ['The refresh token is invalid or has expired'],
        };
        return res;
      }

      // Look up and immediately delete the refresh token by sid (token rotation / security)
      const storedToken = await this.refreshTokenModel.findOneAndDelete({
        sid,
      });

      if (!storedToken) {
        res.statusCode = HttpStatus.UNAUTHORIZED;
        res.message = 'Invalid or expired refresh token';
        res.errors = {
          refreshToken: ['The refresh token is invalid or has expired'],
        };
        return res;
      }

      // Verify the provided token matches the stored hash
      const isTokenValid = await compareHashedValue(
        refreshToken,
        storedToken.token,
      );
      if (!isTokenValid) {
        res.statusCode = HttpStatus.UNAUTHORIZED;
        res.message = 'Invalid or expired refresh token';
        res.errors = {
          refreshToken: ['The refresh token is invalid or has expired'],
        };
        return res;
      }

      // Issue a new token pair, keeping the same sid
      const tokens = await this.generateTokens(
        payload.id,
        payload.email,
        envVariables.jwt.jwtAccessTokenSecret,
        envVariables.jwt.jwtRefreshTokenSecret,
        envVariables.jwt.jwtAccessTokenExpiry,
        envVariables.jwt.jwtRefreshTokenExpiry,
        sid,
      );

      res.statusCode = HttpStatus.OK;
      res.message = 'Token refresh successful';
      res.data = {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
      return res;
    } catch (error: any) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        refreshToken: [error.message || 'Something went wrong'],
      };
      return res;
    }
  }

  async resetPassword(
    resetPasswordObj: ResetPasswordDto,
  ): Promise<ImethodCommonResponse> {
    const res: ImethodCommonResponse = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      const email = resetPasswordObj.email.toLowerCase();

      // Check if user exists
      const user = await this.userModel.findOne({ uniqueEmail: email });

      // If user doesn't exist, send "not found" email and return success
      if (!user) {
        const emailSubject = 'Account Not Found';
        const emailBody = this.generateUserNotFoundEmailHtml(
          email,
          envVariables.client.registrationClientUri,
        );

        try {
          await this.emailService.sendEmail({
            from: `${envVariables.product.companyName} <${envVariables.emailConfiguration.authFromEmail}>`,
            to: [email],
            subject: emailSubject,
            body: emailBody,
          });
        } catch (error: any) {
          error.errors.resetPassword = error.errors.email;
          delete error.errors.email;
          throw error;
        }

        // Always return success response (email enumeration prevention)
        res.statusCode = HttpStatus.OK;
        res.message = 'Password reset request successful';
        return res;
      }

      // User exists - send password reset verification code
      const verificationCode = generateRandomString(300);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      await this.userPasswordResetTempModel.create({
        verificationCode,
        email,
        createdAt: new Date(),
        expiresAt,
      });

      // Clean up old records if more than 10 exist for this email
      const allRecordsForEmail = await this.userPasswordResetTempModel
        .find({ email })
        .sort({ createdAt: -1 });

      const maxRecordsForEmail = 10;
      if (allRecordsForEmail.length > maxRecordsForEmail) {
        const recordsToDelete = allRecordsForEmail.slice(maxRecordsForEmail);
        const idsToDelete = recordsToDelete.map((record) => record._id);
        await this.userPasswordResetTempModel.deleteMany({
          _id: { $in: idsToDelete },
        });
      }

      const emailSubject = 'Reset Your Password';
      const resetPasswordUrl = `${envVariables.client.resetPasswordVerificationClientUri}?code=${verificationCode}`;
      const emailBody = this.generatePasswordResetEmailHtml(resetPasswordUrl);

      // Send email
      try {
        await this.emailService.sendEmail({
          from: `${envVariables.product.companyName} <${envVariables.emailConfiguration.authFromEmail}>`,
          to: [email],
          subject: emailSubject,
          body: emailBody,
        });
      } catch (error: any) {
        error.errors.resetPassword = error.errors.email;
        delete error.errors.email;
        throw error;
      }

      // Always return success response (email enumeration prevention)
      res.statusCode = HttpStatus.OK;
      res.message = 'Password reset request successful';
      return res;
    } catch (error: any) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        resetPassword: [error.message || 'Something went wrong'],
      };
      return res;
    }
  }

  async resetPasswordVerification(
    resetPasswordVerificationObj: ResetPasswordVerificationDto,
  ): Promise<ImethodCommonResponse> {
    const { verificationCode } = resetPasswordVerificationObj;
    const res: ImethodCommonResponse = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      // Find the password reset record
      const passwordResetRecord = await this.userPasswordResetTempModel.findOne(
        { verificationCode },
      );

      if (!passwordResetRecord) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Invalid or expired verification code';
        res.errors = {
          verificationCode: [
            'The verification code is invalid or has expired.',
          ],
        };
        return res;
      }

      // Check if verification code has expired
      const currentTime = new Date();
      if (currentTime > passwordResetRecord.expiresAt) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Invalid or expired verification code';
        res.errors = {
          verificationCode: [
            'The verification code is invalid or has expired.',
          ],
        };
        return res;
      }

      const email = passwordResetRecord.email;

      // Find user and check if they have local auth
      const user = await this.userModel.findOne({ uniqueEmail: email });

      if (!user) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Account not found';
        res.errors = {
          email: ['The account associated with this email was not found.'],
        };
        return res;
      }

      // Check if user has local authentication
      const hasLocalAuth = user.authProviders?.some(
        (ap) => ap.type === AuthProviderType.Local,
      );

      if (!hasLocalAuth) {
        res.statusCode = HttpStatus.FORBIDDEN;
        res.message = 'Password reset not available';
        res.errors = {
          verificationCode: [
            'This account uses alternative login methods instead of passwords. Please use those methods to access your account.',
          ],
        };
        return res;
      }

      res.statusCode = HttpStatus.OK;
      res.message = 'Verification code is valid';
      return res;
    } catch (error: any) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        verificationCode: [error.message || 'Something went wrong'],
      };
      return res;
    }
  }

  async resetPasswordSet(
    resetPasswordSetObj: ResetPasswordSetDto,
  ): Promise<ImethodCommonResponse> {
    const { verificationCode, password } = resetPasswordSetObj;
    const res: ImethodCommonResponse = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      // Find the password reset record
      const passwordResetRecord = await this.userPasswordResetTempModel.findOne(
        { verificationCode },
      );

      if (!passwordResetRecord) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Invalid or expired verification code';
        res.errors = {
          verificationCode: [
            'The verification code is invalid or has expired.',
          ],
        };
        return res;
      }

      // Check if verification code has expired
      const currentTime = new Date();
      if (currentTime > passwordResetRecord.expiresAt) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Invalid or expired verification code';
        res.errors = {
          verificationCode: [
            'The verification code is invalid or has expired.',
          ],
        };
        return res;
      }

      const email = passwordResetRecord.email;

      // Find user
      const user = await this.userModel.findOne({ uniqueEmail: email });

      if (!user) {
        res.statusCode = HttpStatus.NOT_FOUND;
        res.message = 'Account not found';
        res.errors = {
          email: ['The account associated with this email was not found.'],
        };
        return res;
      }

      // Hash new password
      const hashedPassword = await getHashedValue(password);

      // Update password
      const localAuth = user.authProviders?.find(
        (ap) => ap.type === AuthProviderType.Local,
      );

      if (!localAuth) {
        res.statusCode = HttpStatus.FORBIDDEN;
        res.message = 'Password reset not available';
        res.errors = {
          password: [
            'This account uses alternative login methods instead of passwords. Please use those methods to access your account.',
          ],
        };
        return res;
      }

      localAuth.password = hashedPassword;
      await user.save();

      // Send password reset confirmation email
      const emailSubject = 'Password Reset Successful';
      const emailBody = this.generatePasswordResetSuccessEmailHtml(
        envVariables.client.loginClientUri,
      );

      try {
        await this.emailService.sendEmail({
          from: `${envVariables.product.companyName} <${envVariables.emailConfiguration.authFromEmail}>`,
          to: [email],
          subject: emailSubject,
          body: emailBody,
        });
      } catch (error: any) {
        error.errors.password = error.errors.email;
        delete error.errors.email;
        throw error;
      }

      // Delete all password reset records for this email
      await this.userPasswordResetTempModel.deleteMany({ email });

      res.statusCode = HttpStatus.OK;
      res.message = 'Password reset successful';
      return res;
    } catch (error: any) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        password: [error.message || 'Something went wrong'],
      };
      return res;
    }
  }

  private async generateTokens(
    userId: string,
    email: string,
    accessTokenSecret: string,
    refreshTokenSecret: string,
    accessTokenExpiry: any,
    refreshTokenExpiry: any,
    existingSid?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    // Reuse an existing sid (for token rotation) or generate a new one
    const sid = existingSid ?? generateRandomString(64);

    const payload = {
      id: userId,
      email,
      sid,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: accessTokenSecret,
      expiresIn: accessTokenExpiry,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: refreshTokenSecret,
      expiresIn: refreshTokenExpiry,
    });

    // Calculate expiry date for refresh token
    const refreshTokenExpiresAtMs =
      Date.now() + parseExpiryToMs(refreshTokenExpiry);
    const refreshTokenExpiresAt = new Date(refreshTokenExpiresAtMs);

    // Store refresh token in the database
    await this.storeRefreshToken(
      userId,
      refreshToken,
      refreshTokenExpiresAt,
      sid,
    );

    return { accessToken, refreshToken };
  }

  private async storeRefreshToken(
    userId: string,
    refreshToken: string,
    refreshTokenExpiresAt: Date,
    sid: string,
  ): Promise<void> {
    // Hash refresh token before storing
    const hashedRefreshToken = await getHashedValue(refreshToken);

    // Store hashed refresh token
    await this.refreshTokenModel.create({
      token: hashedRefreshToken,
      userId,
      expiresAt: refreshTokenExpiresAt,
      sid,
    });
  }

  // Generates HTML email for email verification
  private generateVerificationEmailHtml(verificationUrl: string): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; background: #f7fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
            .wrapper { max-width: 600px; width: 100%; }
            .container { background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.15); }
            .header { background: #5a67d8; padding: 40px 30px; text-align: center; color: white; }
            .header h1 { font-size: 28px; font-weight: 700; margin-bottom: 8px; }
            .header p { font-size: 14px; opacity: 0.9; }
            .content { padding: 40px 30px; color: #2d3748; }
            .greeting { font-size: 16px; font-weight: 500; margin-bottom: 20px; }
            .message { font-size: 15px; color: #4a5568; line-height: 1.8; margin-bottom: 30px; }
            .button-wrapper { text-align: center; margin: 30px 0; }
            .button { display: inline-block; padding: 14px 40px; background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 15px rgba(72,187,120,0.4); }
            .divider { height: 1px; background: #e2e8f0; margin: 30px 0; }
            .link-text { font-size: 13px; color: #718096; margin-bottom: 10px; }
            .link-section { background: #f7fafc; padding: 15px; border-radius: 8px; border-left: 4px solid #667eea; word-break: break-all; }
            .link-section a { color: #667eea; text-decoration: none; font-size: 12px; font-family: 'Courier New', monospace; }
            .security-note { background: #f0f4ff; padding: 15px; border-radius: 8px; margin: 20px 0; font-size: 13px; color: #4a5568; border-left: 4px solid #667eea; }
            .footer { background: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #718096; }
            .footer p { margin: 5px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="container">
              <div class="header">
                <h1>📧 Verify Your Email</h1>
                <p>Complete your registration in seconds</p>
              </div>
              <div class="content">
                <div class="greeting">Hi there! 👋</div>
                <p class="message">Thank you for signing up! We're excited to have you on board. To get started, please verify your email address by clicking the button below.</p>
                <div class="button-wrapper">
                  <a href="${verificationUrl}" class="button" style="color: white !important;">Verify Email Address</a>
                </div>
                <div class="divider"></div>
                <div class="link-text">Or copy and paste this link in your browser:</div>
                <div class="link-section">
                  <a href="${verificationUrl}">${verificationUrl}</a>
                </div>
                <div class="security-note">✓ This link will expire in <span style="font-weight: 700;">24 hours</span> for security reasons.</div>
                <p style="font-size: 13px; color: #718096; margin-top: 15px; font-style: italic;">Didn't sign up? No worries, just ignore this email.</p>
              </div>
              <div class="footer">
                <p style="font-weight: 700;">${envVariables.product.companyName}</p>
                <p>© 2026 All rights reserved</p>
                <p style="margin-top: 10px; color: #a0aec0;">Have questions? <a href="mailto:${envVariables.emailConfiguration.supportEmail}" style="color: #667eea; text-decoration: none;">Contact support</a></p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  // Generates HTML email for already registered users
  private generateAlreadyRegisteredEmailHtml(
    email: string,
    loginUri: string,
    recoverUri: string,
  ): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; background: #f7fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
            .wrapper { max-width: 600px; width: 100%; }
            .container { background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.15); }
            .header { background: #f56565; padding: 40px 30px; text-align: center; color: white; }
            .header h1 { font-size: 28px; font-weight: 700; margin-bottom: 8px; }
            .content { padding: 40px 30px; color: #2d3748; }
            .greeting { font-size: 16px; font-weight: 500; margin-bottom: 20px; }
            .alert-box { background: #fff5f5; border: 2px solid #feb2b2; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center; }
            .alert-title { color: #c53030; font-weight: 700; font-size: 16px; margin-bottom: 8px; }
            .alert-message { color: #742a2a; font-size: 14px; line-height: 1.6; }
            .message { font-size: 15px; color: #4a5568; line-height: 1.8; margin: 20px 0; }
            .email-display { background: #f7fafc; padding: 15px; border-radius: 8px; border-left: 4px solid #f5576c; margin: 20px 0; word-break: break-all; }
            .email-label { font-size: 12px; color: #718096; text-transform: uppercase; font-weight: 600; margin-bottom: 8px; }
            .email-address { color: #2d3748; font-weight: 600; font-size: 14px; font-family: 'Courier New', monospace; }
            .button-wrapper { text-align: center; margin: 30px 0; }
            .button { display: inline-block; padding: 14px 40px; background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 15px rgba(72,187,120,0.4); }
            .security-note { background: #f0fdf4; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 13px; color: #15803d; border-left: 4px solid #22c55e; }
            .footer { background: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #718096; }
            .footer p { margin: 5px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="container">
              <div class="header">
                <h1>📧 Account Already Exists</h1>
                <p>Your account is ready to use</p>
              </div>
              <div class="content">
                <div class="greeting">Hey there! 👋</div>
                <div class="alert-box">
                  <div class="alert-title">⚠️ Registration Information</div>
                  <div class="alert-message">We received a registration request, but an account with this email already exists in our system.</div>
                </div>
                <div class="email-display">
                  <div class="email-label">Registered Email</div>
                  <div class="email-address">${email}</div>
                </div>
                <p class="message">No problem! Your account is all set and ready to go. Simply log in with your existing credentials to access your account.</p>
                <div class="button-wrapper">
                  <a href="${loginUri}" class="button" style="color: white !important;">Go to Login</a>
                </div>
                <div class="security-note">
                  🔒 For security, we don't allow multiple accounts with the same email address.<br><br>
                  Forgot your password? <a href="${recoverUri}" style="color: #15803d; font-weight: 600;">Reset it here</a>
                </div>
              </div>
              <div class="footer">
                <p style="font-weight: 700;">${envVariables.product.companyName}</p>
                <p>© 2026 All rights reserved</p>
                <p style="margin-top: 10px; color: #a0aec0;">Questions? <a href="mailto:${envVariables.emailConfiguration.supportEmail}" style="color: #667eea; text-decoration: none;">Contact support</a></p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  // Generates HTML email for successful email verification
  private generateSuccessfulVerificationEmailHtml(loginUri: string): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; background: #f7fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
            .wrapper { max-width: 600px; width: 100%; }
            .container { background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.15); }
            .header { background: linear-gradient(135deg, #059669 0%, #047857 100%); padding: 40px 30px; text-align: center; color: white; }
            .header h1 { font-size: 28px; font-weight: 700; margin-bottom: 8px; }
            .content { padding: 40px 30px; color: #2d3748; }
            .greeting { font-size: 16px; font-weight: 500; margin-bottom: 20px; }
            .success-badge { background: #ecfdf5; border: 2px solid #a7f3d0; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center; }
            .success-icon { font-size: 32px; margin-bottom: 10px; }
            .success-title { color: #059669; font-weight: 700; font-size: 16px; margin-bottom: 8px; }
            .success-message { color: #047857; font-size: 14px; line-height: 1.6; }
            .message { font-size: 15px; color: #4a5568; line-height: 1.8; margin: 20px 0; }
            .button-wrapper { text-align: center; margin: 30px 0; }
            .button { display: inline-block; padding: 14px 40px; background: linear-gradient(135deg, #059669 0%, #047857 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 15px rgba(5,150,105,0.4); }
            .footer { background: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #718096; }
            .footer p { margin: 5px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="container">
              <div class="header">
                <h1>✅ Email Verified!</h1>
                <p>Your account is now active</p>
              </div>
              <div class="content">
                <div class="greeting">Welcome! 🎉</div>
                <div class="success-badge">
                  <div class="success-icon">🎊</div>
                  <div class="success-title">Account Successfully Created</div>
                  <div class="success-message">Your email has been verified and your account is now active. You can start using your account right away.</div>
                </div>
                <p class="message">Your account is all set up and ready to go. Click the button below to log in.</p>
                <div class="button-wrapper">
                  <a href="${loginUri}" class="button" style="color: white !important;">Go to Login</a>
                </div>
              </div>
              <div class="footer">
                <p style="font-weight: 700;">${envVariables.product.companyName}</p>
                <p>© 2026 All rights reserved</p>
                <p style="margin-top: 10px; color: #a0aec0;">Have questions? <a href="mailto:${envVariables.emailConfiguration.supportEmail}" style="color: #667eea; text-decoration: none;">Contact support</a></p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  // Generates HTML email for password reset
  private generatePasswordResetEmailHtml(resetPasswordUrl: string): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; background: #f7fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
            .wrapper { max-width: 600px; width: 100%; }
            .container { background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.15); }
            .header { background: #f59e0b; padding: 40px 30px; text-align: center; color: white; }
            .header h1 { font-size: 28px; font-weight: 700; margin-bottom: 8px; }
            .content { padding: 40px 30px; color: #2d3748; }
            .greeting { font-size: 16px; font-weight: 500; margin-bottom: 20px; }
            .message { font-size: 15px; color: #4a5568; line-height: 1.8; margin-bottom: 30px; }
            .button-wrapper { text-align: center; margin: 30px 0; }
            .button { display: inline-block; padding: 14px 40px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 15px rgba(245,158,11,0.4); }
            .divider { height: 1px; background: #e2e8f0; margin: 30px 0; }
            .link-text { font-size: 13px; color: #718096; margin-bottom: 10px; }
            .link-section { background: #f7fafc; padding: 15px; border-radius: 8px; border-left: 4px solid #f59e0b; word-break: break-all; }
            .link-section a { color: #d97706; text-decoration: none; font-size: 12px; font-family: 'Courier New', monospace; }
            .security-note { background: #fffbeb; padding: 15px; border-radius: 8px; margin: 20px 0; font-size: 13px; color: #92400e; border-left: 4px solid #f59e0b; }
            .info-box { background: #f0fdf4; border: 2px solid #86efac; border-radius: 8px; padding: 15px; margin: 20px 0; font-size: 13px; color: #166534; }
            .footer { background: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #718096; }
            .footer p { margin: 5px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="container">
              <div class="header">
                <h1>🔐 Reset Your Password</h1>
                <p>Let's get you back into your account</p>
              </div>
              <div class="content">
                <div class="greeting">Hi there! 👋</div>
                <p class="message">We received a request to reset the password for your account. Click the button below to create a new password.</p>
                <div class="button-wrapper">
                  <a href="${resetPasswordUrl}" class="button" style="color: white !important;">Reset Password</a>
                </div>
                <div class="divider"></div>
                <div class="link-text">Or copy and paste this link in your browser:</div>
                <div class="link-section">
                  <a href="${resetPasswordUrl}">${resetPasswordUrl}</a>
                </div>
                <div class="security-note">⏱️ This link will expire in <span style="font-weight: 700;">24 hours</span>.</div>
                <div class="info-box">💡 <strong>Didn't request this?</strong> No problem—just ignore this email and your account will remain secure.</div>
              </div>
              <div class="footer">
                <p style="font-weight: 700;">${envVariables.product.companyName}</p>
                <p>© 2026 All rights reserved</p>
                <p style="margin-top: 10px; color: #a0aec0;">Questions? <a href="mailto:${envVariables.emailConfiguration.supportEmail}" style="color: #1f2937; text-decoration: none;">Contact support</a></p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  // Generates HTML email for user not found (use for password reset and registration flow)
  private generateUserNotFoundEmailHtml(
    email: string,
    registrationUri: string,
  ): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; background: #f7fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
            .wrapper { max-width: 600px; width: 100%; }
            .container { background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.15); }
            .header { background: #6366f1; padding: 40px 30px; text-align: center; color: white; }
            .header h1 { font-size: 28px; font-weight: 700; margin-bottom: 8px; }
            .content { padding: 40px 30px; color: #2d3748; }
            .greeting { font-size: 16px; font-weight: 500; margin-bottom: 20px; }
            .info-box { background: #eef2ff; border: 2px solid #a5b4fc; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center; }
            .info-title { color: #4338ca; font-weight: 700; font-size: 16px; margin-bottom: 8px; }
            .info-message { color: #5b21b6; font-size: 14px; line-height: 1.6; }
            .message { font-size: 15px; color: #4a5568; line-height: 1.8; margin: 20px 0; }
            .email-display { background: #f7fafc; padding: 15px; border-radius: 8px; border-left: 4px solid #6366f1; margin: 20px 0; word-break: break-all; }
            .email-label { font-size: 12px; color: #718096; text-transform: uppercase; font-weight: 600; margin-bottom: 8px; }
            .email-address { color: #2d3748; font-weight: 600; font-size: 14px; font-family: 'Courier New', monospace; }
            .button-wrapper { text-align: center; margin: 30px 0; }
            .button { display: inline-block; padding: 14px 40px; background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 15px rgba(99,102,241,0.4); }
            .footer { background: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #718096; }
            .footer p { margin: 5px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="container">
              <div class="header">
                <h1>🔍 Account Not Found</h1>
                <p>We couldn't find an account with this email</p>
              </div>
              <div class="content">
                <div class="greeting">Hi there!</div>
                <div class="info-box">
                  <div class="info-title">ℹ️ No Account Found</div>
                  <div class="info-message">We received a password reset request for the email address below, but we couldn't find an account associated with it.</div>
                </div>
                <div class="email-display">
                  <div class="email-label">Email Used</div>
                  <div class="email-address">${email}</div>
                </div>
                <p class="message">If you'd like to create a new account, click the button below to get started.</p>
                <div class="button-wrapper">
                  <a href="${registrationUri}" class="button" style="color: white !important;">Create Account</a>
                </div>
              </div>
              <div class="footer">
                <p style="font-weight: 700;">${envVariables.product.companyName}</p>
                <p>© 2026 All rights reserved</p>
                <p style="margin-top: 10px; color: #a0aec0;">Questions? <a href="mailto:${envVariables.emailConfiguration.supportEmail}" style="color: #667eea; text-decoration: none;">Contact support</a></p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  // Generates HTML email for password reset success
  private generatePasswordResetSuccessEmailHtml(loginUri: string): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; background: #f7fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
            .wrapper { max-width: 600px; width: 100%; }
            .container { background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.15); }
            .header { background: linear-gradient(135deg, #059669 0%, #047857 100%); padding: 40px 30px; text-align: center; color: white; }
            .header h1 { font-size: 28px; font-weight: 700; margin-bottom: 8px; }
            .content { padding: 40px 30px; color: #2d3748; }
            .greeting { font-size: 16px; font-weight: 500; margin-bottom: 20px; }
            .success-badge { background: #ecfdf5; border: 2px solid #a7f3d0; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center; }
            .success-icon { font-size: 32px; margin-bottom: 10px; }
            .success-title { color: #059669; font-weight: 700; font-size: 16px; margin-bottom: 8px; }
            .success-message { color: #047857; font-size: 14px; line-height: 1.6; }
            .message { font-size: 15px; color: #4a5568; line-height: 1.8; margin: 20px 0; }
            .button-wrapper { text-align: center; margin: 30px 0; }
            .button { display: inline-block; padding: 14px 40px; background: linear-gradient(135deg, #059669 0%, #047857 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 15px rgba(5,150,105,0.4); }
            .info-box { background: #f0fdf4; border: 2px solid #86efac; border-radius: 8px; padding: 15px; margin: 20px 0; font-size: 14px; color: #166534; }
            .footer { background: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #718096; }
            .footer p { margin: 5px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="container">
              <div class="header">
                <h1>🔐 Password Reset Successful</h1>
                <p>Your account is now secured</p>
              </div>
              <div class="content">
                <div class="greeting">Great job! ✅</div>
                <div class="success-badge">
                  <div class="success-icon">🎉</div>
                  <div class="success-title">Password Reset Complete</div>
                  <div class="success-message">Your password has been successfully updated. You can now log in with your new password.</div>
                </div>
                <p class="message">Your account is now secured with your new password. If you didn't make this change, please reset your password again immediately.</p>
                <div class="button-wrapper">
                  <a href="${loginUri}" class="button" style="color: white !important;">Go to Login</a>
                </div>
                <div class="info-box">🔒 <strong>Security Tip:</strong> For your protection, never share your password with anyone. We will never ask for your password via email.</div>
              </div>
              <div class="footer">
                <p style="font-weight: 700;">${envVariables.product.companyName}</p>
                <p>© 2026 All rights reserved</p>
                <p style="margin-top: 10px; color: #a0aec0;">Questions? <a href="mailto:${envVariables.emailConfiguration.supportEmail}" style="color: #1f2937; text-decoration: none;">Contact support</a></p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }
}
