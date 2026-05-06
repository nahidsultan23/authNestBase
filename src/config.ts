import * as dotenv from 'dotenv';

dotenv.config();

// Environment variables from .env file
export const envVariables = {
  product: {
    companyName: process.env.COMPANY_NAME || '',
  },
  environment: {
    nodeEnv: process.env.NODE_ENV || '',
  },
  server: {
    port: process.env.PORT || '0',
  },
  cors: {
    allowedOrigins: process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim())
      : [],
  },
  application: {
    appName: process.env.APP_NAME || '',
    appVersion: process.env.APP_VERSION || '',
  },
  mongoDbConfiguration: {
    mongoDbDatabase: process.env.MONGODB_DATABASE || '',
    mongoDbUser: process.env.MONGODB_USER || '',
    mongoDbPassword: process.env.MONGODB_PASSWORD || '',
    mongoDbHost: process.env.MONGODB_HOST || '',
    mongoDbCluster: process.env.MONGODB_CLUSTER || '',
  },
  emailConfiguration: {
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: process.env.SMTP_PORT || '',
    smtpUser: process.env.SMTP_USER || '',
    smtpPassword: process.env.SMTP_PASSWORD || '',
    authFromEmail: process.env.AUTH_FROM_EMAIL || '',
    supportEmail: process.env.SUPPORT_EMAIL || '',
  },
  client: {
    registrationClientUri: process.env.REGISTRATION_CLIENT_URI || '',
    registrationVerificationClientUri:
      process.env.REGISTRATION_VERIFICATION_CLIENT_URI || '',
    loginClientUri: process.env.LOGIN_CLIENT_URI || '',
    resetPasswordClientUri: process.env.RESET_PASSWORD_CLIENT_URI || '',
    resetPasswordVerificationClientUri:
      process.env.RESET_PASSWORD_VERIFICATION_CLIENT_URI || '',
  },
  jwt: {
    jwtAccessTokenSecret: process.env.JWT_ACCESS_TOKEN_SECRET || '',
    jwtRefreshTokenSecret: process.env.JWT_REFRESH_TOKEN_SECRET || '',
    jwtAccessTokenExpiry: process.env.JWT_ACCESS_TOKEN_EXPIRY || '',
    jwtRefreshTokenExpiry: process.env.JWT_REFRESH_TOKEN_EXPIRY || '',
  },
};

export const mongoDbUri = `mongodb+srv://${envVariables.mongoDbConfiguration.mongoDbUser}:${envVariables.mongoDbConfiguration.mongoDbPassword}@${envVariables.mongoDbConfiguration.mongoDbHost}/${envVariables.mongoDbConfiguration.mongoDbDatabase}?retryWrites=true&w=majority&appName=${envVariables.mongoDbConfiguration.mongoDbCluster}`;
