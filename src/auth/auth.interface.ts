export interface IAuthProvider {
  type: 'local' | 'google';
  password?: string; // for local provider
  googleId?: string; // for google provider
}
