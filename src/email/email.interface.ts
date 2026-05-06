export interface IEmailSendResult {
  messageId: string;
  timestamp: string;
}

export interface IEmailPayload {
  to: string[];
  subject: string;
  body: string;
  from?: string;
  replyTo?: string[];
}

export interface IEmailConfiguration {
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPassword: string;
}
