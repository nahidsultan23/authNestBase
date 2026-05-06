import * as bcrypt from 'bcrypt';

/**
 * Generates an ISO 8601 timestamp for response metadata
 * @returns ISO 8601 formatted timestamp string
 */
export const getTimestamp = (): string => {
  return new Date().toISOString();
};

export const getHashedValue = async (password: string): Promise<string> => {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
};

export const compareHashedValue = async (
  password: string,
  hashedPassword: string,
): Promise<boolean> => {
  return bcrypt.compare(password, hashedPassword);
};

/**
 * Generates a random string of specified length
 * Uses characters: A-Z, a-z, 0-9
 */
export const generateRandomString = (length: number): string => {
  const charset =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';

  for (let i = 0; i < length; i++) {
    result += charset.charAt(Math.floor(Math.random() * charset.length));
  }

  return result;
};

/**
 * Parses expiry time string (e.g., "7d", "24h", "60m", "30s") to milliseconds
 * Also accepts numeric values (milliseconds) and returns them as-is
 */
export const parseExpiryToMs = (expiresIn: string | number): number => {
  if (typeof expiresIn === 'number') {
    return expiresIn;
  }

  const match = expiresIn.match(/^(\d+)([smhd])$/);
  if (!match) {
    throw new Error(`Invalid expiry format: ${expiresIn}`);
  }

  const value = parseInt(match[1], 10);
  const unit = match[2];

  const unitToMs: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * unitToMs[unit];
};
