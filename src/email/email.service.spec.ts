import { HttpStatus } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { EmailService } from './email.service';
import { IEmailConfiguration } from './email.interface';

jest.mock('nodemailer');

describe('EmailService', () => {
  let service: EmailService;
  let mockSendMail: jest.Mock;
  let mockVerify: jest.Mock;
  let mockEmailConfig: IEmailConfiguration;

  beforeEach(() => {
    jest.clearAllMocks();

    // Create a mock email configuration
    mockEmailConfig = {
      smtpHost: 'smtp.example.com',
      smtpPort: '587',
      smtpUser: 'user@example.com',
      smtpPassword: 'password123',
    };

    mockSendMail = jest.fn().mockResolvedValue({
      messageId: '<mocked-message-id@example.com>',
    });

    mockVerify = jest.fn().mockResolvedValue(true);

    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: mockSendMail,
      verify: mockVerify,
    });

    // Inject the mock config into the service
    service = new EmailService(mockEmailConfig);
  });

  describe('sendEmail', () => {
    it('should return success response with OK status code', async () => {
      const emailPayload = {
        to: ['recipient@example.com'],
        subject: 'Test Email',
        body: 'This is a test email body',
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.statusCode).toBe(HttpStatus.OK);
    });

    it('should return success message', async () => {
      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.message).toBe('Email sent successfully');
    });

    it('should include messageId in response data', async () => {
      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.data).toBeDefined();
      expect(result.data).toHaveProperty('messageId');
      if (result.data) {
        expect(typeof result.data.messageId).toBe('string');
      }
    });

    it('should include timestamp in response data', async () => {
      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.data).toBeDefined();
      expect(result.data).toHaveProperty('timestamp');
      if (result.data) {
        expect(typeof result.data.timestamp).toBe('string');
      }
    });

    it('should return null errors on success', async () => {
      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.errors).toBeNull();
    });

    it('should accept optional from parameter', async () => {
      const emailPayload = {
        to: ['recipient@example.com'],
        subject: 'Test Email',
        body: 'This is a test email',
        from: 'sender@example.com',
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'sender@example.com',
        }),
      );
    });

    it('should accept optional replyTo parameter', async () => {
      const emailPayload = {
        to: ['recipient@example.com'],
        subject: 'Test Email',
        body: 'This is a test email',
        replyTo: ['replyto@example.com'],
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          replyTo: 'replyto@example.com',
        }),
      );
    });

    it('should call transporter.sendMail with correct parameters', async () => {
      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      await service.sendEmail(emailPayload);

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test@example.com',
          subject: 'Test Subject',
          html: 'Test body content',
        }),
      );
    });

    it('should handle multiple recipients', async () => {
      const emailPayload = {
        to: ['test1@example.com', 'test2@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      await service.sendEmail(emailPayload);

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test1@example.com,test2@example.com',
        }),
      );
    });

    it('should throw error when email sending fails', async () => {
      mockSendMail.mockRejectedValueOnce(new Error('SMTP error'));

      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const promise = service.sendEmail(emailPayload);

      await expect(promise).rejects.toMatchObject({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: expect.stringContaining('SMTP error'),
        errors: expect.objectContaining({
          email: expect.arrayContaining(['SMTP error']),
        }),
      });
    });

    it('should return ISO 8601 formatted timestamp', async () => {
      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const result = await service.sendEmail(emailPayload);

      if (result.data) {
        expect(result.data.timestamp).toMatch(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
        );
      }
    });

    it('should handle email with all optional parameters', async () => {
      const emailPayload = {
        to: ['recipient@example.com'],
        subject: 'Test Email',
        body: 'This is a test email body',
        from: 'sender@example.com',
        replyTo: ['replyto@example.com'],
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.statusCode).toBe(HttpStatus.OK);
      expect(result.message).toBe('Email sent successfully');
      expect(result.data).toBeDefined();
    });

    it('should have data property with both messageId and timestamp', async () => {
      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const result = await service.sendEmail(emailPayload);

      expect(result.data).toEqual({
        messageId: expect.any(String),
        timestamp: expect.any(String),
      });
    });
  });

  describe('messageId generation', () => {
    it('should generate unique messageIds for multiple calls', async () => {
      mockSendMail.mockResolvedValueOnce({}); // No messageId from SMTP
      mockSendMail.mockResolvedValueOnce({}); // No messageId from SMTP

      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const result1 = await service.sendEmail(emailPayload);
      const result2 = await service.sendEmail(emailPayload);

      if (result1.data && result2.data) {
        expect(result1.data.messageId).not.toBe(result2.data.messageId);
      }
    });
  });

  describe('Configuration validation', () => {
    it('should throw SERVICE_UNAVAILABLE when SMTP config is incomplete', async () => {
      const incompleteConfig: IEmailConfiguration = {
        smtpHost: '',
        smtpPort: '',
        smtpUser: '',
        smtpPassword: '',
      };

      const serviceWithBadConfig = new EmailService(incompleteConfig);

      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const promise = serviceWithBadConfig.sendEmail(emailPayload);

      await expect(promise).rejects.toMatchObject({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Email service is not configured',
      });
    });

    it('should throw when constructor receives incomplete config', async () => {
      const incompleteConfig: IEmailConfiguration = {
        smtpHost: '',
        smtpPort: '',
        smtpUser: '',
        smtpPassword: '',
      };

      const serviceWithoutConfig = new EmailService(incompleteConfig);

      const emailPayload = {
        to: ['test@example.com'],
        subject: 'Test Subject',
        body: 'Test body content',
      };

      const promise = serviceWithoutConfig.sendEmail(emailPayload);

      await expect(promise).rejects.toBeDefined();
      try {
        await serviceWithoutConfig.sendEmail(emailPayload);
      } catch (error: any) {
        expect([
          HttpStatus.SERVICE_UNAVAILABLE,
          HttpStatus.INTERNAL_SERVER_ERROR,
        ]).toContain(error.statusCode);
      }
    });
  });
});
