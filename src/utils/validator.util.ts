import * as bcrypt from 'bcrypt';

export const doPasswordsMatch = async (
  plainPassword: string,
  hashedPassword: string,
): Promise<boolean> => {
  return bcrypt.compare(plainPassword, hashedPassword);
};
