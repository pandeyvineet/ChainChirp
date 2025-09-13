import { ISocialAuthProvider } from '../../interfaces/IAuthenticationService';
import { SocialLoginProvider } from '../../types/auth';
import axios from 'axios';

export class TwitterAuthProvider implements ISocialAuthProvider {
  private readonly bearerToken: string;

  constructor(bearerToken?: string) {
    this.bearerToken = bearerToken || process.env.TWITTER_BEARER_TOKEN || '';
    if (!this.bearerToken) {
      console.warn('Twitter Bearer Token not configured');
    }
  }

  async verifyToken(token: string): Promise<SocialLoginProvider | null> {
    try {
      if (!this.bearerToken) {
        throw new Error('Twitter Bearer Token not configured');
      }

      // For Twitter OAuth 2.0, we would verify the token here
      // This is a simplified implementation
      return this.getProfile(token);
    } catch (error) {
      console.error('Twitter token verification error:', error);
      return null;
    }
  }

  async getProfile(token: string): Promise<SocialLoginProvider | null> {
    try {
      const response = await axios.get(
        'https://api.twitter.com/2/users/me?user.fields=profile_image_url,public_metrics',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const profile = response.data.data;
      
      return {
        provider: 'twitter',
        providerId: profile.id,
        username: profile.username,
        displayName: profile.name,
        avatar: profile.profile_image_url
      };
    } catch (error) {
      console.error('Twitter profile fetch error:', error);
      return null;
    }
  }
}