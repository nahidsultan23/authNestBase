import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { envVariables } from '../config';

/**
 * Email Module
 * Provides email sending capabilities to the application.
 */
@Module({
  providers: [
    {
      provide: EmailService,
      useValue: new EmailService(envVariables.emailConfiguration),
    },
  ],
  exports: [EmailService],
})
export class EmailModule {}
