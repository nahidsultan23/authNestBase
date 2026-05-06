# Auth Base

A generic NestJS authentication server that can be used as the foundation for any application. Provides a complete authentication system with:

- User registration with email verification
- Login with JWT access and refresh tokens
- Token rotation via refresh token endpoint
- Password reset with email verification
- Rate limiting (60 requests per minute per IP)
- MongoDB with Mongoose
- Nodemailer for email sending
- Mongo-sanitize for NoSQL injection prevention
- Helmet for HTTP security headers
- CORS configuration
- Unit tests and E2E tests

## Endpoints

| Method | Path                              | Description                   |
| ------ | --------------------------------- | ----------------------------- |
| POST   | /auth/registration                | Register a new account        |
| POST   | /auth/registration/verification   | Verify registration email     |
| POST   | /auth/login                       | Login with email and password |
| POST   | /auth/login/refresh-token         | Refresh access token          |
| POST   | /auth/reset-password              | Request password reset        |
| POST   | /auth/reset-password/verification | Verify password reset code    |
| POST   | /auth/reset-password/set-password | Set new password              |
| GET    | /                                 | Hello world                   |
| GET    | /status                           | Server status                 |

## Environment Variables

Copy `.env.example` to `.env` and fill in the required values.

## Running the App

```bash
npm install
npm run start:dev
```

## Tests

```bash
# unit tests
npm run test

# e2e tests
npm run test:e2e

# all tests
npm run test:all
```
