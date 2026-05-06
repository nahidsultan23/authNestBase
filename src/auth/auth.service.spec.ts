import { HttpStatus } from '@nestjs/common';
import { Model } from 'mongoose';
import { AuthService } from './auth.service';
import { RegistrationDto } from './auth.dto';
import { refreshTokenDocument } from './schemas/refreshToken.schema';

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

describe('AuthService', () => {
  let service: AuthService;
  let mockUserModel: any;
  let mockUserTempModel: any;
  let mockUserPasswordResetTempModel: any;
  let mockRefreshTokenModel: Model<refreshTokenDocument>;
  let mockEmailService: any;
  let mockJwtService: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockUserModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    };

    mockUserTempModel = {
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      }),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
      create: jest.fn().mockResolvedValue({
        _id: 'dummy-temp-id-12345',
        verificationCode: 'code-12345-abcde-verification',
        email: 'user@example.com',
        password: 'hashed-password',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-01-02T00:00:00Z'),
      }),
    };

    mockUserPasswordResetTempModel = {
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

    mockEmailService = {
      sendEmail: jest.fn().mockResolvedValue({
        statusCode: HttpStatus.OK,
        message: 'Email sent successfully',
        data: null,
        errors: null,
      }),
    };

    mockJwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
      verify: jest.fn().mockReturnValue({
        id: 'user-id-123',
        email: 'user@example.com',
        sid: 'mock-sid-value',
      }),
    };

    mockRefreshTokenModel = {
      create: jest.fn().mockResolvedValue({
        token: 'mock-refresh-token',
        userId: 'user-id',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sid: 'mock-sid-value',
      }),
      findOneAndDelete: jest.fn().mockResolvedValue(null),
    } as unknown as Model<refreshTokenDocument>;

    service = new AuthService(
      mockUserModel,
      mockUserTempModel,
      mockUserPasswordResetTempModel,
      mockRefreshTokenModel,
      mockEmailService,
      mockJwtService,
    );
  });

  describe('registration', () => {
    it('should return success response with OK status code', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      const result = await service.registration(registrationDto);

      expect(result.statusCode).toBe(HttpStatus.OK);
    });

    it('should return success message', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      const result = await service.registration(registrationDto);

      expect(result.message).toBe('Registration request successful');
    });

    it('should have null data field on success', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      const result = await service.registration(registrationDto);

      expect(result.data).toBeNull();
    });

    it('should have null errors field on success', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      const result = await service.registration(registrationDto);

      expect(result.errors).toBeNull();
    });

    it('should contain expected response structure', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      const result = await service.registration(registrationDto);

      expect(result).toHaveProperty('statusCode');
      expect(result).toHaveProperty('message');
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('errors');
    });

    it('should call emailService.sendEmail with correct parameters', async () => {
      const registrationDto: RegistrationDto = {
        email: 'test@example.com',
        password: 'Test@Pass123',
      };

      await service.registration(registrationDto);

      expect(mockEmailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['test@example.com'],
          subject: 'Verify Your Email Address',
          body: expect.any(String),
        }),
      );
    });

    it('should create a temporary user record', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      await service.registration(registrationDto);

      expect(mockUserTempModel.create).toHaveBeenCalled();
    });

    it('should hash the password before storing', async () => {
      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      await service.registration(registrationDto);

      const createCall = mockUserTempModel.create.mock.calls[0][0];
      expect(createCall.password).not.toBe('Secure@Pass123');
    });

    it('should search by uniqueEmail with lowercase normalization', async () => {
      const registrationDto: RegistrationDto = {
        email: 'User@Example.COM',
        password: 'Secure@Pass123',
      };

      await service.registration(registrationDto);

      const queries = mockUserModel.findOne.mock.calls;
      const queryParams = queries[0][0];
      expect(queryParams.uniqueEmail).toBe('user@example.com');
      expect(queryParams.email).toBeUndefined();
      expect(queryParams.status).toBeUndefined();
    });

    it('should send email when registering new user', async () => {
      const registrationDto: RegistrationDto = {
        email: 'newuser@example.com',
        password: 'Password@123456',
      };

      const result = await service.registration(registrationDto);

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(mockEmailService.sendEmail).toHaveBeenCalled();
    });

    it('should handle existing user with local auth', async () => {
      mockUserModel.findOne.mockResolvedValueOnce({
        email: 'existing@example.com',
        authProviders: [{ type: 'local' }],
      });

      const registrationDto: RegistrationDto = {
        email: 'existing@example.com',
        password: 'Password@123456',
      };

      const result = await service.registration(registrationDto);

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(result.message).toBe('Registration request successful');
      expect(mockEmailService.sendEmail).toHaveBeenCalled();
    });

    it('should cleanup old temporary records when limit exceeds 10', async () => {
      const oldRecords = Array.from({ length: 15 }, (_, i) => ({
        _id: `id-${i}`,
        email: 'user@example.com',
        createdAt: new Date(Date.now() - i * 1000),
      }));

      mockUserTempModel.find.mockReturnValueOnce({
        sort: jest.fn().mockResolvedValueOnce(oldRecords),
      });

      const registrationDto: RegistrationDto = {
        email: 'user@example.com',
        password: 'Secure@Pass123',
      };

      await service.registration(registrationDto);

      expect(mockUserTempModel.deleteMany).toHaveBeenCalled();
    });
  });

  describe('registrationVerification', () => {
    it('should return success response with OK status code', async () => {
      mockUserTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        password: 'hashed-password',
      });
      mockUserModel.findOne.mockResolvedValueOnce(null);
      mockUserModel.create.mockResolvedValueOnce({
        email: 'user@example.com',
        authProviders: [{ type: 'local', password: 'hashed-password' }],
        status: 'Active',
      });

      const result = await service.registrationVerification({
        verificationCode: 'valid-code',
      });

      expect(result.statusCode).toBe(HttpStatus.OK);
    });

    it('should return success message', async () => {
      mockUserTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        password: 'hashed-password',
      });
      mockUserModel.findOne.mockResolvedValueOnce(null);
      mockUserModel.create.mockResolvedValueOnce({
        email: 'user@example.com',
        authProviders: [{ type: 'local', password: 'hashed-password' }],
        status: 'Active',
      });

      const result = await service.registrationVerification({
        verificationCode: 'valid-code',
      });

      expect(result.message).toBe('Email verification successful');
    });

    it('should return NOT_FOUND when verification code does not exist', async () => {
      mockUserTempModel.findOne.mockResolvedValueOnce(null);

      const result = await service.registrationVerification({
        verificationCode: 'invalid-code',
      });

      expect(result.statusCode).toBe(HttpStatus.NOT_FOUND);
      expect(result.message).toBe('Invalid or expired verification code');
    });

    it('should create user if does not exist', async () => {
      mockUserTempModel.findOne.mockResolvedValueOnce({
        email: 'newuser@example.com',
        password: 'hashed-password',
      });
      mockUserModel.findOne.mockResolvedValueOnce(null);
      mockUserModel.create.mockResolvedValueOnce({
        email: 'newuser@example.com',
        authProviders: [{ type: 'local', password: 'hashed-password' }],
      });

      await service.registrationVerification({
        verificationCode: 'valid-code',
      });

      expect(mockUserModel.create).toHaveBeenCalled();
    });

    it('should update existing user with local auth if not present', async () => {
      const mockUser = {
        email: 'user@example.com',
        authProviders: [],
        save: jest.fn().mockResolvedValue({
          email: 'user@example.com',
          authProviders: [{ type: 'local', password: 'hashed-password' }],
        }),
      };

      mockUserTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        password: 'hashed-password',
      });
      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      await service.registrationVerification({
        verificationCode: 'valid-code',
      });

      expect(mockUser.save).toHaveBeenCalled();
    });

    it('should delete all temp records for the email', async () => {
      mockUserTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        password: 'hashed-password',
      });
      mockUserModel.create.mockResolvedValueOnce({
        email: 'user@example.com',
      });

      await service.registrationVerification({
        verificationCode: 'valid-code',
      });

      expect(mockUserTempModel.deleteMany).toHaveBeenCalledWith({
        email: 'user@example.com',
      });
    });

    it('should search existing user by uniqueEmail', async () => {
      const mockUser = {
        email: 'user@example.com',
        authProviders: [],
        save: jest.fn().mockResolvedValue({
          email: 'user@example.com',
          uniqueEmail: 'user@example.com',
          authProviders: [{ type: 'local', password: 'hashed-password' }],
        }),
      };

      mockUserTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        password: 'hashed-password',
      });
      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      await service.registrationVerification({
        verificationCode: 'valid-code',
      });

      const queries = mockUserModel.findOne.mock.calls;
      const queryParams = queries[0][0];
      expect(queryParams.uniqueEmail).toBe('user@example.com');
      expect(queryParams.status).toBeUndefined();
    });

    it('should set uniqueEmail when creating new user', async () => {
      mockUserTempModel.findOne.mockResolvedValueOnce({
        email: 'newuser@example.com',
        password: 'hashed-password',
      });
      mockUserModel.findOne.mockResolvedValueOnce(null);
      mockUserModel.create.mockResolvedValueOnce({
        email: 'newuser@example.com',
        uniqueEmail: 'newuser@example.com',
        authProviders: [{ type: 'local', password: 'hashed-password' }],
        status: 'Active',
      });

      await service.registrationVerification({
        verificationCode: 'valid-code',
      });

      const createCall = mockUserModel.create.mock.calls[0][0];
      expect(createCall.uniqueEmail).toBe('newuser@example.com');
    });
  });

  describe('login', () => {
    it('should return success response with access and refresh tokens', async () => {
      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        uniqueEmail: 'user@example.com',
        status: 'Active',
        authProviders: [
          {
            type: 'local',
            password: '$2b$10$hashedpasswordhere',
          },
        ],
      };

      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.login({
        email: 'user@example.com',
        password: 'TestPassword@123',
      });

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(result.message).toBe('Login successful');
      expect(result.data).toHaveProperty('accessToken');
      expect(result.data).toHaveProperty('refreshToken');
    });

    it('should return unauthorized for non-existent user', async () => {
      mockUserModel.findOne.mockResolvedValueOnce(null);

      const result = await service.login({
        email: 'nonexistent@example.com',
        password: 'TestPassword@123',
      });

      expect(result.statusCode).toBe(HttpStatus.UNAUTHORIZED);
      expect(result.message).toBe('Invalid email or password');
      expect(result.errors).toHaveProperty('login');
    });

    it('should return forbidden for inactive user', async () => {
      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        uniqueEmail: 'user@example.com',
        status: 'Blocked',
        authProviders: [
          {
            type: 'local',
            password: '$2b$10$hashedpasswordhere',
          },
        ],
      };

      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.login({
        email: 'user@example.com',
        password: 'TestPassword@123',
      });

      expect(result.statusCode).toBe(HttpStatus.FORBIDDEN);
      expect(result.message).toBe('Account is inactive');
    });

    it('should return unauthorized when password is wrong', async () => {
      const { compareHashedValue } = require('../utils/helper.util');
      compareHashedValue.mockResolvedValueOnce(false);

      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        uniqueEmail: 'user@example.com',
        status: 'Active',
        authProviders: [
          {
            type: 'local',
            password: '$2b$10$hashedpasswordhere',
          },
        ],
      };

      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.login({
        email: 'user@example.com',
        password: 'WrongPassword',
      });

      expect(result.statusCode).toBe(HttpStatus.UNAUTHORIZED);
      expect(result.message).toBe('Invalid email or password');
    });

    it('should return tokens on successful login', async () => {
      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        uniqueEmail: 'user@example.com',
        status: 'Active',
        authProviders: [{ type: 'local', password: 'hashed-password' }],
      };

      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.login({
        email: 'user@example.com',
        password: 'TestPassword@123',
      });

      expect(result.data.accessToken).toBe('mock-jwt-token');
      expect(result.data.refreshToken).toBe('mock-jwt-token');
    });

    it('should return unauthorized when user has no local auth provider', async () => {
      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        uniqueEmail: 'user@example.com',
        status: 'Active',
        authProviders: [{ type: 'google' }],
      };

      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.login({
        email: 'user@example.com',
        password: 'TestPassword@123',
      });

      expect(result.statusCode).toBe(HttpStatus.UNAUTHORIZED);
      expect(result.message).toBe('Invalid email or password');
    });
  });

  describe('loginWithRefreshToken', () => {
    it('should return UNAUTHORIZED when refresh token record not found', async () => {
      (mockRefreshTokenModel as any).findOneAndDelete.mockResolvedValueOnce(
        null,
      );

      const result = await service.loginWithRefreshToken({
        refreshToken: 'invalid-refresh-token',
      });

      expect(result.statusCode).toBe(HttpStatus.UNAUTHORIZED);
      expect(result.message).toBe('Invalid or expired refresh token');
    });

    it('should return new tokens when refresh token is valid', async () => {
      (mockRefreshTokenModel as any).findOneAndDelete.mockResolvedValueOnce({
        token: 'valid-refresh-token',
        userId: 'user-id-123',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sid: 'mock-sid-value',
      });

      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        status: 'Active',
      };

      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.loginWithRefreshToken({
        refreshToken: 'valid-refresh-token',
      });

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(result.data).toHaveProperty('accessToken');
      expect(result.data).toHaveProperty('refreshToken');
    });

    it('should return UNAUTHORIZED when user is not found', async () => {
      (mockRefreshTokenModel as any).findOneAndDelete.mockResolvedValueOnce({
        token: 'valid-refresh-token',
        userId: 'user-id-123',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sid: 'mock-sid-value',
      });

      mockUserModel.findOne.mockResolvedValueOnce(null);

      const result = await service.loginWithRefreshToken({
        refreshToken: 'valid-refresh-token',
      });

      expect(result.statusCode).toBe(HttpStatus.UNAUTHORIZED);
    });

    it('should return FORBIDDEN when user is not active', async () => {
      (mockRefreshTokenModel as any).findOneAndDelete.mockResolvedValueOnce({
        token: 'valid-refresh-token',
        userId: 'user-id-123',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sid: 'mock-sid-value',
      });

      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        status: 'Blocked',
      };

      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.loginWithRefreshToken({
        refreshToken: 'valid-refresh-token',
      });

      expect(result.statusCode).toBe(HttpStatus.FORBIDDEN);
      expect(result.message).toBe('Account is inactive');
    });
  });

  describe('resetPassword', () => {
    it('should return success response with OK status code', async () => {
      const result = await service.resetPassword({
        email: 'user@example.com',
      });

      expect(result.statusCode).toBe(HttpStatus.OK);
    });

    it('should return success message', async () => {
      const result = await service.resetPassword({
        email: 'user@example.com',
      });

      expect(result.message).toBe('Password reset request successful');
    });

    it('should call emailService.sendEmail when user exists', async () => {
      mockUserModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        status: 'Active',
      });

      await service.resetPassword({ email: 'user@example.com' });

      expect(mockEmailService.sendEmail).toHaveBeenCalled();
    });

    it('should call emailService.sendEmail even when user does not exist', async () => {
      mockUserModel.findOne.mockResolvedValueOnce(null);

      await service.resetPassword({ email: 'nonexistent@example.com' });

      expect(mockEmailService.sendEmail).toHaveBeenCalled();
    });

    it('should use lowercase email for lookup', async () => {
      await service.resetPassword({ email: 'User@Example.COM' });

      const queries = mockUserModel.findOne.mock.calls;
      const queryParams = queries[0][0];
      expect(queryParams.uniqueEmail).toBe('user@example.com');
    });

    it('should cleanup old password reset temp records when limit exceeds 10', async () => {
      const oldRecords = Array.from({ length: 15 }, (_, i) => ({
        _id: `id-${i}`,
        email: 'user@example.com',
        createdAt: new Date(Date.now() - i * 1000),
      }));

      mockUserModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        status: 'Active',
      });

      mockUserPasswordResetTempModel.find.mockReturnValueOnce({
        sort: jest.fn().mockResolvedValueOnce(oldRecords),
      });

      await service.resetPassword({ email: 'user@example.com' });

      expect(mockUserPasswordResetTempModel.deleteMany).toHaveBeenCalled();
    });
  });

  describe('resetPasswordVerification', () => {
    it('should return NOT_FOUND when verification code does not exist', async () => {
      mockUserPasswordResetTempModel.findOne.mockResolvedValueOnce(null);

      const result = await service.resetPasswordVerification({
        verificationCode: 'invalid-code',
      });

      expect(result.statusCode).toBe(HttpStatus.NOT_FOUND);
      expect(result.message).toBe('Invalid or expired verification code');
    });

    it('should return success when verification code is valid', async () => {
      mockUserPasswordResetTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        verificationCode: 'valid-code',
      });

      const result = await service.resetPasswordVerification({
        verificationCode: 'valid-code',
      });

      expect(result.statusCode).toBe(HttpStatus.OK);
    });
  });

  describe('resetPasswordSet', () => {
    it('should return NOT_FOUND when verification code does not exist', async () => {
      mockUserPasswordResetTempModel.findOne.mockResolvedValueOnce(null);

      const result = await service.resetPasswordSet({
        verificationCode: 'invalid-code',
        password: 'NewPass@123',
      });

      expect(result.statusCode).toBe(HttpStatus.NOT_FOUND);
      expect(result.message).toBe('Invalid or expired verification code');
    });

    it('should return NOT_FOUND when user does not exist', async () => {
      mockUserPasswordResetTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        verificationCode: 'valid-code',
      });
      mockUserModel.findOne.mockResolvedValueOnce(null);

      const result = await service.resetPasswordSet({
        verificationCode: 'valid-code',
        password: 'NewPass@123',
      });

      expect(result.statusCode).toBe(HttpStatus.NOT_FOUND);
    });

    it('should update password and return success', async () => {
      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        authProviders: [{ type: 'local', password: 'old-hash' }],
        save: jest.fn().mockResolvedValue(true),
      };

      mockUserPasswordResetTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        verificationCode: 'valid-code',
      });
      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      const result = await service.resetPasswordSet({
        verificationCode: 'valid-code',
        password: 'NewPass@123',
      });

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(mockUser.save).toHaveBeenCalled();
    });

    it('should delete all password reset temp records for the email after success', async () => {
      const mockUser = {
        _id: 'user-id-123',
        email: 'user@example.com',
        authProviders: [{ type: 'local', password: 'old-hash' }],
        save: jest.fn().mockResolvedValue(true),
      };

      mockUserPasswordResetTempModel.findOne.mockResolvedValueOnce({
        email: 'user@example.com',
        verificationCode: 'valid-code',
      });
      mockUserModel.findOne.mockResolvedValueOnce(mockUser);

      await service.resetPasswordSet({
        verificationCode: 'valid-code',
        password: 'NewPass@123',
      });

      expect(mockUserPasswordResetTempModel.deleteMany).toHaveBeenCalledWith({
        email: 'user@example.com',
      });
    });
  });
});
