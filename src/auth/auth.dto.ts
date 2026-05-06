import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class RegistrationDto {
  @IsNotEmpty({ message: 'Email is required' })
  @IsString({ message: 'Must be a string' })
  @IsEmail({}, { message: 'Must be a valid email address' })
  @MaxLength(320, { message: 'Must not exceed 320 characters' })
  email: string;

  @IsNotEmpty({ message: 'Password is required' })
  @IsString({ message: 'Must be a string' })
  @MinLength(8, { message: 'Must be at least 8 characters long' })
  @MaxLength(100, { message: 'Must not exceed 100 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/, {
    message:
      'Password must contain at least 1 lowercase letter, 1 uppercase letter, 1 number, and 1 special character (@$!%*?&)',
  })
  password: string;
}

export class VerificationDto {
  @IsNotEmpty({ message: 'Verification code is required' })
  @IsString({ message: 'Must be a string' })
  @MaxLength(300, { message: 'Invalid verification code' })
  verificationCode: string;
}

export class LoginDto {
  @IsNotEmpty({ message: 'Email is required' })
  @IsString({ message: 'Must be a string' })
  @IsEmail({}, { message: 'Must be a valid email address' })
  @MaxLength(320, { message: 'Must not exceed 320 characters' })
  email: string;

  @IsNotEmpty({ message: 'Password is required' })
  @IsString({ message: 'Must be a string' })
  @MinLength(8, { message: 'Must be at least 8 characters long' })
  @MaxLength(100, { message: 'Must not exceed 100 characters' })
  password: string;
}

export class LoginWithRefreshTokenDto {
  @IsNotEmpty({ message: 'Refresh token is required' })
  @IsString({ message: 'Must be a string' })
  refreshToken: string;
}

export class ResetPasswordDto {
  @IsNotEmpty({ message: 'Email is required' })
  @IsString({ message: 'Must be a string' })
  @IsEmail({}, { message: 'Must be a valid email address' })
  @MaxLength(320, { message: 'Must not exceed 320 characters' })
  email: string;
}

export class ResetPasswordVerificationDto {
  @IsNotEmpty({ message: 'Verification code is required' })
  @IsString({ message: 'Must be a string' })
  @MaxLength(300, { message: 'Invalid verification code' })
  verificationCode: string;
}

export class ResetPasswordSetDto {
  @IsNotEmpty({ message: 'Verification code is required' })
  @IsString({ message: 'Must be a string' })
  @MaxLength(300, { message: 'Invalid verification code' })
  verificationCode: string;

  @IsNotEmpty({ message: 'Password is required' })
  @IsString({ message: 'Must be a string' })
  @MinLength(8, { message: 'Must be at least 8 characters long' })
  @MaxLength(100, { message: 'Must not exceed 100 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/, {
    message:
      'Password must contain at least 1 lowercase letter, 1 uppercase letter, 1 number, and 1 special character (@$!%*?&)',
  })
  password: string;
}
