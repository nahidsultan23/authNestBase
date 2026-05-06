import * as bcrypt from 'bcrypt';
import { doPasswordsMatch } from './validator.util';

describe('Validator Utilities', () => {
  describe('doPasswordsMatch', () => {
    let hashedPassword: string;
    const plainPassword = 'MySecurePassword123!';

    beforeAll(async () => {
      // Create a hashed password for testing
      hashedPassword = await bcrypt.hash(plainPassword, 10);
    });

    it('should return true when passwords match', async () => {
      const result = await doPasswordsMatch(plainPassword, hashedPassword);
      expect(result).toBe(true);
    });

    it('should return false when passwords do not match', async () => {
      const wrongPassword = 'WrongPassword123!';
      const result = await doPasswordsMatch(wrongPassword, hashedPassword);
      expect(result).toBe(false);
    });

    it('should be case sensitive', async () => {
      const upperCasePassword = plainPassword.toUpperCase();
      const result = await doPasswordsMatch(upperCasePassword, hashedPassword);
      expect(result).toBe(false);
    });

    it('should handle passwords with special characters', async () => {
      const specialPassword = 'P@ss!#$%^&*()_-+=[]{}';
      const hashed = await bcrypt.hash(specialPassword, 10);
      const result = await doPasswordsMatch(specialPassword, hashed);
      expect(result).toBe(true);
    });

    it('should handle passwords with spaces', async () => {
      const spacedPassword = 'password with spaces 123';
      const hashed = await bcrypt.hash(spacedPassword, 10);
      const result = await doPasswordsMatch(spacedPassword, hashed);
      expect(result).toBe(true);
    });

    it('should handle unicode characters in passwords', async () => {
      const unicodePassword = 'pässwörd123💻🔐';
      const hashed = await bcrypt.hash(unicodePassword, 10);
      const result = await doPasswordsMatch(unicodePassword, hashed);
      expect(result).toBe(true);
    });

    it('should return false for empty password compared to hashed password', async () => {
      const result = await doPasswordsMatch('', hashedPassword);
      expect(result).toBe(false);
    });

    it('should handle very long passwords', async () => {
      const longPassword = 'a'.repeat(1000);
      const hashed = await bcrypt.hash(longPassword, 10);
      const result = await doPasswordsMatch(longPassword, hashed);
      expect(result).toBe(true);
    });
  });
});
