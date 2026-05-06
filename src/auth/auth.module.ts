import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { User, UserSchema } from './schemas/user.schema';
import { UserTemp, UserTempSchema } from './schemas/user-temp.schema';
import {
  UserPasswordResetTemp,
  UserPasswordResetTempSchema,
} from './schemas/user-password-reset-temp.schema';
import {
  RefreshToken,
  RefreshTokenSchema,
} from './schemas/refreshToken.schema';
import { EmailModule } from '../email/email.module';

let EmailModuleToImport = EmailModule;
if (process.env.JEST_WORKER_ID !== undefined) {
  // eslint-disable-next-line global-require
  EmailModuleToImport = require('../email/email.module-test').EmailTestModule;
}

@Module({
  imports: [
    EmailModuleToImport,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: UserTemp.name, schema: UserTempSchema },
      { name: UserPasswordResetTemp.name, schema: UserPasswordResetTempSchema },
      { name: RefreshToken.name, schema: RefreshTokenSchema },
    ]),
    JwtModule.register({
      secret: '', // just a placeholder, actual secrets will be provided dynamically in the service
      signOptions: {
        expiresIn: 0, // just a placeholder, actual expiry will be provided dynamically in the service
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
