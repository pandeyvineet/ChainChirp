import { ISocialAuthProvider } from '../../interfaces/IAuthenticationService';
import { SocialLoginProvider } from '../../types/auth';
import axios from 'axios';

export class GoogleAuthProvider implements ISocialAuthProvider {
  private readonly clientId: string;

  constructor(clientId?: string) {
    this.clientId = clientId || process.env.GOOGLE_CLIENT_ID || '';
    if (!this.clientId) {
      console.warn('Google Client ID not configured');
    }
  }

  async verifyToken(token: string): Promise<SocialLoginProvider | null> {
    try {
      if (!this.clientId) {
        throw new Error('Google Client ID not configured');
      }

      const response = await axios.get(
        `https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=${token}`
      );

      if (response.data.audience !== this.clientId) {
        return null;
      }

      return this.getProfile(token);
    } catch (error) {
      console.error('Google token verification error:', error);
      return null;
    }
  }

  async getProfile(token: string): Promise<SocialLoginProvider | null> {
    try {
      const response = await axios.get(
        'https://www.googleapis.com/oauth2/v2/userinfo',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const profile = response.data;
      
      return {
        provider: 'google',
        providerId: profile.id,
        email: profile.email,
        username: profile.email?.split('@')[0],
        displayName: profile.name,
        avatar: profile.picture
      };
    } catch (error) {
      console.error('Google profile fetch error:', error);
      return null;
    }
  }
}