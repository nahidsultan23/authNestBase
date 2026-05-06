import { Module, HttpStatus } from '@nestjs/common';
import { EmailService } from './email.service';

/**
 * Email Module for Testing
 * Provides a mocked EmailService for testing purposes.
 * Prevents real emails from being sent during tests.
 * Should only be used for e2e tests and integration tests.
 */
@Module({
  providers: [
    {
      provide: EmailService,
      useValue: {
        sendEmail: jest.fn().mockResolvedValue({
          statusCode: HttpStatus.OK,
          message: 'Email sent successfully',
          data: {
            messageId: '<mocked-message-id@example.com>',
            timestamp: new Date().toISOString(),
          },
          errors: null,
        }),
      },
    },
  ],
  exports: [EmailService],
})
export class EmailTestModule {}
