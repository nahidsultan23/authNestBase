import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { generateRandomString } from '../utils/helper.util';
import { ImethodCommonResponse } from '../common/interfaces/common.interface';
import type {
  IEmailConfiguration,
  IEmailPayload,
  IEmailSendResult,
} from './email.interface';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;
  private readonly logger = new Logger(EmailService.name);
  private readonly emailConfig: IEmailConfiguration;

  constructor(emailConfig?: IEmailConfiguration) {
    // If config is provided (from dependency injection), use it
    // Otherwise, import from the config file (for production)
    if (emailConfig) {
      this.emailConfig = emailConfig;
    } else {
      // Lazy import to avoid circular dependencies
      const { envVariables } = require('../config');
      this.emailConfig = envVariables.emailConfiguration;
    }

    this.initializeTransporter();
  }

  /**
   * Initialize the email transporter with SMTP configuration
   */
  private initializeTransporter(): void {
    const { smtpHost, smtpPort, smtpUser, smtpPassword } = this.emailConfig;

    // Only initialize if SMTP credentials are configured
    if (smtpHost && smtpPort && smtpUser && smtpPassword) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: parseInt(smtpPort, 10),
        secure: parseInt(smtpPort, 10) === 465, // true for 465, false for other ports
        auth: {
          user: smtpUser,
          pass: smtpPassword,
        },
      });

      this.logger.log('Email transporter initialized successfully');
    } else {
      this.logger.warn(
        'SMTP configuration incomplete. Email service will not send emails.',
      );
    }
  }

  async sendEmail(
    emailPayload: IEmailPayload,
  ): Promise<ImethodCommonResponse<IEmailSendResult>> {
    const res: ImethodCommonResponse<IEmailSendResult> = {
      statusCode: 0,
      message: '',
      data: null,
      errors: null,
    };

    try {
      if (!this.transporter) {
        res.statusCode = HttpStatus.SERVICE_UNAVAILABLE;
        res.message = 'Email service is not configured';
        res.errors = { email: ['SMTP configuration is missing'] };
        throw res;
      }

      // Prepare mail options
      const mailOptions = {
        from: emailPayload.from,
        to: emailPayload.to.join(','),
        subject: emailPayload.subject,
        html: emailPayload.body,
        replyTo: emailPayload.replyTo
          ? emailPayload.replyTo.join(',')
          : undefined,
      };

      // Send email
      const info = await this.transporter.sendMail(mailOptions);

      const timestamp = new Date().toISOString();
      res.statusCode = HttpStatus.OK;
      res.message = 'Email sent successfully';
      res.data = {
        messageId: info.messageId || this.generateMessageId(),
        timestamp,
      };

      this.logger.log(
        `Email sent successfully to ${emailPayload.to.join(', ')} with ID: ${res.data.messageId}`,
      );

      return res;
    } catch (error) {
      res.statusCode = error.statusCode || HttpStatus.INTERNAL_SERVER_ERROR;
      res.message = error.message || 'Internal server error';
      res.errors = error.errors || {
        email: [error.message || 'Something went wrong'],
      };

      this.logger.error(
        `Failed to send email to ${emailPayload.to.join(', ')}: ${res.message}`,
      );

      throw res;
    }
  }

  /**
   * Generates a unique message ID for email tracking
   */
  private generateMessageId(): string {
    const timestamp = Date.now();
    const random = generateRandomString(12);
    return `email_${timestamp}_${random}`;
  }
}
