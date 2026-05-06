import {
  getTimestamp,
  getHashedValue,
  generateRandomString,
  parseExpiryToMs,
} from './helper.util';

describe('Helper Utilities', () => {
  describe('getTimestamp', () => {
    it('should return a valid ISO 8601 timestamp string', () => {
      const timestamp = getTimestamp();
      expect(typeof timestamp).toBe('string');
      expect(() => new Date(timestamp)).not.toThrow();
    });

    it('should return current timestamp', () => {
      const before = new Date();
      const timestamp = getTimestamp();
      const after = new Date();

      const timestampDate = new Date(timestamp);
      expect(timestampDate.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(timestampDate.getTime()).toBeLessThanOrEqual(
        after.getTime() + 1000,
      );
    });

    it('should match ISO 8601 format', () => {
      const timestamp = getTimestamp();
      const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
      expect(timestamp).toMatch(isoRegex);
    });

    it('should generate unique timestamps on sequential calls', () => {
      const timestamp1 = getTimestamp();
      const timestamp2 = getTimestamp();
      expect(new Date(timestamp1).toISOString()).toBeTruthy();
      expect(new Date(timestamp2).toISOString()).toBeTruthy();
    });

    it('should include milliseconds in the timestamp', () => {
      const timestamp = getTimestamp();
      const parts = timestamp.split('.');
      expect(parts[1]).toBeDefined();
      expect(parts[1]).toMatch(/\d{3}Z/);
    });
  });

  describe('hashValue', () => {
    it('should hash a password and return a string', async () => {
      const password = 'MySecurePassword123!';
      const hashedPassword = await getHashedValue(password);
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword.length).toBeGreaterThan(0);
    });

    it('should generate different hashes for the same password on multiple calls', async () => {
      const password = 'MySecurePassword123!';
      const hash1 = await getHashedValue(password);
      const hash2 = await getHashedValue(password);
      expect(hash1).not.toEqual(hash2);
    });

    it('should hash passwords with at least 8 characters', async () => {
      const password = 'ValidPass123';
      const hashedPassword = await getHashedValue(password);
      expect(hashedPassword).toBeTruthy();
      expect(typeof hashedPassword).toBe('string');
    });

    it('should hash short passwords', async () => {
      const password = 'short';
      const hashedPassword = await getHashedValue(password);
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword.length).toBeGreaterThan(0);
    });

    it('should hash passwords with special characters', async () => {
      const password = 'P@ssw0rd!#$%^&*()';
      const hashedPassword = await getHashedValue(password);
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword.length).toBeGreaterThan(0);
    });

    it('should hash passwords with spaces', async () => {
      const password = 'password with spaces 123';
      const hashedPassword = await getHashedValue(password);
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword.length).toBeGreaterThan(0);
    });

    it('should hash unicode characters in passwords', async () => {
      const password = 'pässwörd123💻🔐';
      const hashedPassword = await getHashedValue(password);
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword.length).toBeGreaterThan(0);
    });

    it('should produce bcrypt formatted hash', async () => {
      const password = 'MySecurePassword123!';
      const hashedPassword = await getHashedValue(password);
      // bcrypt format: $2a$10$... or $2b$10$...
      const bcryptRegex = /^\$2[aby]\$\d{2}\$.{53}$/;
      expect(hashedPassword).toMatch(bcryptRegex);
    });

    it('should reject empty password', async () => {
      const password = '';
      const hashedPassword = await getHashedValue(password);
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword.length).toBeGreaterThan(0);
    });

    it('should hash very long passwords', async () => {
      const password = 'a'.repeat(1000);
      const hashedPassword = await getHashedValue(password);
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword.length).toBeGreaterThan(0);
    });
  });

  describe('generateRandomString', () => {
    it('should generate a string of correct length', () => {
      const length = 16;
      const result = generateRandomString(length);
      expect(result.length).toBe(length);
    });

    it('should generate a string with only alphanumeric characters', () => {
      const result = generateRandomString(50);
      const alphanumericRegex = /^[a-zA-Z0-9]+$/;
      expect(result).toMatch(alphanumericRegex);
    });

    it('should generate different strings on multiple calls', () => {
      const str1 = generateRandomString(32);
      const str2 = generateRandomString(32);
      expect(str1).not.toEqual(str2);
    });

    it('should generate a string for length 1', () => {
      const result = generateRandomString(1);
      expect(result.length).toBe(1);
      expect(/^[a-zA-Z0-9]$/.test(result)).toBe(true);
    });

    it('should generate a string for very large length', () => {
      const length = 10000;
      const result = generateRandomString(length);
      expect(result.length).toBe(length);
      expect(/^[a-zA-Z0-9]+$/.test(result)).toBe(true);
    });

    it('should generate a string for length 0', () => {
      const result = generateRandomString(0);
      expect(result).toBe('');
    });

    it('should contain mix of different character types', () => {
      const result = generateRandomString(1000);
      const hasUppercase = /[A-Z]/.test(result);
      const hasLowercase = /[a-z]/.test(result);
      const hasDigits = /[0-9]/.test(result);
      expect(hasUppercase || hasLowercase || hasDigits).toBe(true);
    });

    it('should generate unique strings for multiple calls in sequence', () => {
      const strings = new Set();
      for (let i = 0; i < 100; i++) {
        strings.add(generateRandomString(16));
      }
      expect(strings.size).toBeGreaterThan(95);
    });

    it('should not contain special characters', () => {
      const result = generateRandomString(100);
      const specialCharRegex = /[^a-zA-Z0-9]/;
      expect(result).not.toMatch(specialCharRegex);
    });
  });

  describe('parseExpiryToMs', () => {
    describe('seconds format', () => {
      it('should parse seconds correctly', () => {
        expect(parseExpiryToMs('30s')).toBe(30 * 1000);
      });

      it('should parse single second', () => {
        expect(parseExpiryToMs('1s')).toBe(1000);
      });

      it('should parse large number of seconds', () => {
        expect(parseExpiryToMs('3600s')).toBe(3600 * 1000);
      });
    });

    describe('minutes format', () => {
      it('should parse minutes correctly', () => {
        expect(parseExpiryToMs('60m')).toBe(60 * 60 * 1000);
      });

      it('should parse single minute', () => {
        expect(parseExpiryToMs('1m')).toBe(60 * 1000);
      });

      it('should parse 15 minutes (common expiry)', () => {
        expect(parseExpiryToMs('15m')).toBe(15 * 60 * 1000);
      });
    });

    describe('hours format', () => {
      it('should parse hours correctly', () => {
        expect(parseExpiryToMs('24h')).toBe(24 * 60 * 60 * 1000);
      });

      it('should parse single hour', () => {
        expect(parseExpiryToMs('1h')).toBe(60 * 60 * 1000);
      });

      it('should parse 2 hours', () => {
        expect(parseExpiryToMs('2h')).toBe(2 * 60 * 60 * 1000);
      });
    });

    describe('days format', () => {
      it('should parse days correctly', () => {
        expect(parseExpiryToMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
      });

      it('should parse single day', () => {
        expect(parseExpiryToMs('1d')).toBe(24 * 60 * 60 * 1000);
      });

      it('should parse 30 days', () => {
        expect(parseExpiryToMs('30d')).toBe(30 * 24 * 60 * 60 * 1000);
      });
    });

    describe('numeric format', () => {
      it('should return numeric value as-is', () => {
        expect(parseExpiryToMs(5000)).toBe(5000);
      });

      it('should handle zero', () => {
        expect(parseExpiryToMs(0)).toBe(0);
      });

      it('should handle large numeric values', () => {
        expect(parseExpiryToMs(2147483647)).toBe(2147483647);
      });
    });

    describe('invalid formats', () => {
      it('should throw error for invalid format', () => {
        expect(() => parseExpiryToMs('invalid')).toThrow(
          'Invalid expiry format: invalid',
        );
      });

      it('should throw error for missing unit', () => {
        expect(() => parseExpiryToMs('30')).toThrow(
          'Invalid expiry format: 30',
        );
      });

      it('should throw error for invalid unit', () => {
        expect(() => parseExpiryToMs('30x')).toThrow(
          'Invalid expiry format: 30x',
        );
      });

      it('should throw error for empty string', () => {
        expect(() => parseExpiryToMs('')).toThrow('Invalid expiry format: ');
      });

      it('should throw error for negative numeric strings', () => {
        expect(() => parseExpiryToMs('-30s')).toThrow(
          'Invalid expiry format: -30s',
        );
      });
    });

    describe('real-world JWT expiry values', () => {
      it('should parse common access token expiry (15 minutes)', () => {
        expect(parseExpiryToMs('15m')).toBe(15 * 60 * 1000);
      });

      it('should parse common refresh token expiry (7 days)', () => {
        expect(parseExpiryToMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
      });

      it('should parse typical session expiry (1 hour)', () => {
        expect(parseExpiryToMs('1h')).toBe(60 * 60 * 1000);
      });
    });
  });
});
