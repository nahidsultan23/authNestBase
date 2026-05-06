import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailService } from '../email/email.service';
import { RegistrationDto, VerificationDto, LoginDto } from './auth.dto';

jest.mock('../utils/helper.util', () => ({
  getHashedValue: jest.fn().mockResolvedValue('mocked-hashed-password'),
  compareHashedValue: jest.fn().mockResolvedValue(true),
  generateRandomString: jest.fn().mockReturnValue('mocked-random-string'),
  parseExpiryToMs: jest.fn((expiry: string) => {
    const value = parseInt(expiry);
    if (expiry.endsWith('d')) return value * 24 * 60 * 60 * 1000;
    if (expiry.endsWith('h')) return value * 60 * 60 * 1000;
    if (expiry.endsWith('m')) return value * 60 * 1000;
    if (expiry.endsWith('s')) return value * 1000;
    return value * 1000;
  }),
  getTimestamp: jest.fn(() => new Date().toISOString()),
}));

describe('AuthController', () => {
  let authController: AuthController;
  let authService: AuthService;

  beforeEach(async () => {
    const mockUserModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    };

    const mockUserTempModel = {
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      }),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
      create: jest.fn().mockResolvedValue({
        _id: 'dummy-temp-id-12345',
        verificationCode: 'code-12345-abcde',
        email: 'user@example.com',
        password: 'hashed-password',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-01-02T00:00:00Z'),
      }),
    };

    const mockEmailService = {
      sendEmail: jest.fn().mockResolvedValue({
        statusCode: 200,
        message: 'Email sent successfully',
      }),
    };

    const mockJwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
    };

    const mockRefreshTokenModel = {
      create: jest.fn().mockResolvedValue({
        token: 'mock-refresh-token',
        userId: 'user-id',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sid: 'pair-id',
      }),
    };

    const mockUserPasswordResetTempModel = {
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      }),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
      create: jest.fn().mockResolvedValue({
        _id: 'dummy-password-reset-user-id',
        verificationCode: 'reset-code-user-12345',
        email: 'user@example.com',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-01-02T00:00:00Z'),
      }),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: 'UserModel', useValue: mockUserModel },
        { provide: 'UserTempModel', useValue: mockUserTempModel },
        {
          provide: 'UserPasswordResetTempModel',
          useValue: mockUserPasswordResetTempModel,
        },
        { provide: 'RefreshTokenModel', useValue: mockRefreshTokenModel },
        { provide: EmailService, useValue: mockEmailService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    authController = app.get<AuthController>(AuthController);
    authService = app.get<AuthService>(AuthService);
  });

  describe('registration', () => {
    it('should call authService.registration with correct DTO', async () => {
      const registrationSpy = jest.spyOn(authService, 'registration');
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.registration(registrationDto, mockRes as any);

      expect(registrationSpy).toHaveBeenCalledWith(registrationDto);
    });

    it('should return response with OK status code', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'securePassword123',
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.registration(registrationDto, mockRes as any);

      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should call res.json with formatted response', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'securePassword123',
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.registration(registrationDto, mockRes as any);

      expect(mockRes.json).toHaveBeenCalled();
      const callArg = mockRes.json.mock.calls[0][0];
      expect(callArg).toHaveProperty('status');
      expect(callArg).toHaveProperty('statusCode');
      expect(callArg).toHaveProperty('message');
      expect(callArg).toHaveProperty('meta');
    });

    it('should have null errors field on success', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'securePassword123',
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.registration(registrationDto, mockRes as any);

      const callArg = mockRes.json.mock.calls[0][0];
      expect(callArg.errors).toBeNull();
    });
  });

  describe('registrationVerification', () => {
    it('should call authService.registrationVerification with correct DTO', async () => {
      const verificationSpy = jest.spyOn(
        authService,
        'registrationVerification',
      );
      const verificationDto: VerificationDto = {
        verificationCode: 'valid-verification-code-12345',
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.registrationVerification(
        verificationDto,
        mockRes as any,
      );

      expect(verificationSpy).toHaveBeenCalledWith(verificationDto);
    });

    it('should return response with status code from service', async () => {
      const verificationDto: VerificationDto = {
        verificationCode: 'valid-code',
      };

      jest
        .spyOn(authService, 'registrationVerification')
        .mockResolvedValueOnce({
          statusCode: 200,
          message: 'Email verified successfully',
          data: { email: 'user@example.com' },
          errors: null,
        });

      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.registrationVerification(
        verificationDto,
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should call res.json with formatted response', async () => {
      const verificationDto: VerificationDto = {
        verificationCode: 'valid-code',
      };

      jest
        .spyOn(authService, 'registrationVerification')
        .mockResolvedValueOnce({
          statusCode: 200,
          message: 'Email verified successfully',
          data: { email: 'user@example.com' },
          errors: null,
        });

      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.registrationVerification(
        verificationDto,
        mockRes as any,
      );

      expect(mockRes.json).toHaveBeenCalled();
      const callArg = mockRes.json.mock.calls[0][0];
      expect(callArg).toHaveProperty('status');
      expect(callArg).toHaveProperty('statusCode');
      expect(callArg).toHaveProperty('message');
      expect(callArg).toHaveProperty('meta');
    });
  });

  describe('login', () => {
    it('should call authService.login with correct DTO', async () => {
      const loginSpy = jest.spyOn(authService, 'login');
      const loginDto: LoginDto = {
        email: 'user@example.com',
        password: 'TestPassword@123',
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.login(loginDto, mockRes as any);

      expect(loginSpy).toHaveBeenCalledWith(loginDto);
    });

    it('should return response with status code from service', async () => {
      jest.spyOn(authService, 'login').mockResolvedValueOnce({
        statusCode: 200,
        message: 'Login successful',
        data: {
          accessToken: 'test-access-token',
          refreshToken: 'test-refresh-token',
        },
        errors: null,
      });

      const loginDto: LoginDto = {
        email: 'user@example.com',
        password: 'TestPassword@123',
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.login(loginDto, mockRes as any);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('should call authService.resetPassword with correct DTO', async () => {
      const resetPasswordSpy = jest.spyOn(authService, 'resetPassword');
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.resetPassword(
        { email: 'user@example.com' },
        mockRes as any,
      );

      expect(resetPasswordSpy).toHaveBeenCalledWith({
        email: 'user@example.com',
      });
    });

    it('should return response with OK status code', async () => {
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.resetPassword(
        { email: 'user@example.com' },
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(200);
    });
  });

  describe('resetPasswordVerification', () => {
    it('should call authService.resetPasswordVerification with correct DTO', async () => {
      const resetPasswordVerificationSpy = jest.spyOn(
        authService,
        'resetPasswordVerification',
      );
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.resetPasswordVerification(
        { verificationCode: 'some-code' },
        mockRes as any,
      );

      expect(resetPasswordVerificationSpy).toHaveBeenCalledWith({
        verificationCode: 'some-code',
      });
    });
  });

  describe('resetPasswordSet', () => {
    it('should call authService.resetPasswordSet with correct DTO', async () => {
      const resetPasswordSetSpy = jest.spyOn(authService, 'resetPasswordSet');
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await authController.resetPasswordSet(
        { verificationCode: 'some-code', password: 'NewPass@123' },
        mockRes as any,
      );

      expect(resetPasswordSetSpy).toHaveBeenCalledWith({
        verificationCode: 'some-code',
        password: 'NewPass@123',
      });
    });
  });
});
