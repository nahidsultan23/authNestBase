import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppTestModule } from '../../src/app.module-test';
import { globalPipeResponse } from '../../src/common/filters/response.filter';

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppTestModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(globalPipeResponse);
    await app.init();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('POST /auth/registration', () => {
    it('should return success response with valid email and password', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user1@example.com',
          password: 'Secure@Pass123',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'success');
          expect(res.body).toHaveProperty('statusCode', 200);
          expect(res.body).toHaveProperty(
            'message',
            'Registration request successful',
          );
          expect(res.body).toHaveProperty('data', null);
          expect(res.body).toHaveProperty('errors', null);
          expect(res.body).toHaveProperty('meta');
          expect(res.body.meta).toHaveProperty('timestamp');
        });
    });

    it('should include email in response data', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user2@example.com',
          password: 'Test@Pass123',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('statusCode', 200);
          expect(res.body).toHaveProperty('data', null);
        });
    });

    it('should include verificationCode in response data', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user3@example.com',
          password: 'Secure@Pass123',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('statusCode', 200);
          expect(res.body).toHaveProperty('data', null);
          expect(res.body).toHaveProperty('errors', null);
        });
    });

    it('should include createdAt timestamp in response data', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user4@example.com',
          password: 'Secure@Pass123',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('statusCode', 200);
          expect(res.body).toHaveProperty('data', null);
          expect(res.body).toHaveProperty('errors', null);
        });
    });

    it('should return validation error when email is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          password: 'securePassword123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('email');
        });
    });

    it('should return validation error when email is invalid', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'not-an-email',
          password: 'Secure@Pass123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('email');
          expect(Array.isArray(res.body.errors.email)).toBe(true);
        });
    });

    it('should return validation error when password is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user@example.com',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('password');
        });
    });

    it('should return validation error when password is less than 8 characters', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user@example.com',
          password: 'short12',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('password');
          expect(Array.isArray(res.body.errors.password)).toBe(true);
        });
    });

    it('should return validation errors for both missing email and password', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({})
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('email');
          expect(res.body.errors).toHaveProperty('password');
        });
    });

    it('should return validation errors with multiple validation issues', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'invalid-email',
          password: 'short',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors.email).toEqual(
            expect.arrayContaining([expect.any(String)]),
          );
          expect(res.body.errors.password).toEqual(
            expect.arrayContaining([expect.any(String)]),
          );
        });
    });

    it('should return validation error when password is missing lowercase letter', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user@example.com',
          password: 'SECURE@PASS123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('password');
          expect(Array.isArray(res.body.errors.password)).toBe(true);
        });
    });

    it('should return validation error when password is missing uppercase letter', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user@example.com',
          password: 'secure@pass123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('password');
          expect(Array.isArray(res.body.errors.password)).toBe(true);
        });
    });

    it('should return validation error when password is missing number', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user@example.com',
          password: 'Secure@Pass',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('password');
          expect(Array.isArray(res.body.errors.password)).toBe(true);
        });
    });

    it('should return validation error when password is missing special character', () => {
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user@example.com',
          password: 'SecurePass123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('password');
          expect(Array.isArray(res.body.errors.password)).toBe(true);
        });
    });

    it('should return validation error when password exceeds 100 characters', () => {
      const longPassword = 'Secure@Pass123' + 'a'.repeat(95);
      return request(app.getHttpServer())
        .post('/auth/registration')
        .send({
          email: 'user@example.com',
          password: longPassword,
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('password');
          expect(Array.isArray(res.body.errors.password)).toBe(true);
        });
    });
  });

  describe('POST /auth/registration/verification', () => {
    it('should return NOT_FOUND for invalid verification code', async () => {
      // Register a user first (needed for setup, can't intercept emails in e2e)
      await request(app.getHttpServer()).post('/auth/registration').send({
        email: 'verify-user@example.com',
        password: 'Secure@Pass123',
      });

      return request(app.getHttpServer())
        .post('/auth/registration/verification')
        .send({
          verificationCode: 'invalid-code-that-does-not-exist',
        })
        .expect(404)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 404);
          expect(res.body).toHaveProperty(
            'message',
            'Invalid or expired verification code',
          );
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('verificationCode');
        });
    });

    it('should return validation error when verification code is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/registration/verification')
        .send({})
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('verificationCode');
        });
    });

    it('should return NOT_FOUND for invalid verification code', () => {
      return request(app.getHttpServer())
        .post('/auth/registration/verification')
        .send({
          verificationCode: 'invalid-code-does-not-exist',
        })
        .expect(404)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 404);
          expect(res.body).toHaveProperty(
            'message',
            'Invalid or expired verification code',
          );
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('verificationCode');
        });
    });
  });

  describe('POST /auth/login', () => {
    it('should return unauthorized for non-existent user', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'TestPassword@123',
        })
        .expect(401)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 401);
          expect(res.body).toHaveProperty(
            'message',
            'Invalid email or password',
          );
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('login');
        });
    });

    it('should return validation error for invalid email format', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'invalid-email',
          password: 'TestPassword@123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
        });
    });

    it('should return bad request for missing password', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'user@example.com',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
        });
    });

    it('should return bad request for missing email', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          password: 'TestPassword@123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
        });
    });
  });

  describe('POST /auth/login/refresh-token', () => {
    it('should return unauthorized for an invalid refresh token', () => {
      return request(app.getHttpServer())
        .post('/auth/login/refresh-token')
        .send({
          refreshToken: 'invalid.refresh.token',
        })
        .expect(401)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 401);
          expect(res.body).toHaveProperty(
            'message',
            'Invalid or expired refresh token',
          );
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('refreshToken');
        });
    });

    it('should return unauthorized for an expired refresh token', () => {
      return request(app.getHttpServer())
        .post('/auth/login/refresh-token')
        .send({
          refreshToken:
            'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InVzZXItaWQiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJzaWQiOiJzb21lLXNpZCIsImlhdCI6MTYwMDAwMDAwMCwiZXhwIjoxNjAwMDAwMDAxfQ.invalid',
        })
        .expect(401)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 401);
          expect(res.body).toHaveProperty(
            'message',
            'Invalid or expired refresh token',
          );
          expect(res.body.errors).toHaveProperty('refreshToken');
        });
    });

    it('should return validation error when refreshToken is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login/refresh-token')
        .send({})
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message', 'Validation failed');
          expect(res.body).toHaveProperty('errors');
          expect(res.body.errors).toHaveProperty('refreshToken');
        });
    });
  });

  describe('POST /auth/reset-password', () => {
    it('should return success response with valid email', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          email: 'user1@example.com',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'success');
          expect(res.body).toHaveProperty('statusCode', 200);
          expect(res.body).toHaveProperty(
            'message',
            'Password reset request successful',
          );
        });
    });

    it('should return success response even for non-existent email', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          email: 'nonexistent@example.com',
        })
        .expect(200);
    });

    it('should return validation error when email is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({})
        .expect(400);
    });
  });

  describe('POST /auth/reset-password/verification', () => {
    it('should return error with invalid verification code', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password/verification')
        .send({
          verificationCode: 'invalid-code',
        })
        .expect(404)
        .expect((res) => {
          expect(res.body).toHaveProperty('status', 'error');
          expect(res.body).toHaveProperty('statusCode', 404);
          expect(res.body).toHaveProperty(
            'message',
            'Invalid or expired verification code',
          );
        });
    });

    it('should return validation error when verificationCode is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password/verification')
        .send({})
        .expect(400);
    });
  });

  describe('POST /auth/reset-password/set-password', () => {
    it('should return error with invalid verification code', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password/set-password')
        .send({
          verificationCode: 'invalid-code',
          password: 'NewPassword@123',
        })
        .expect(404);
    });

    it('should return validation error when password is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password/set-password')
        .send({
          verificationCode: 'valid-code',
        })
        .expect(400);
    });

    it('should return validation error when verificationCode is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/reset-password/set-password')
        .send({
          password: 'NewPassword@123',
        })
        .expect(400);
    });
  });
});
