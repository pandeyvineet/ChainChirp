import { ISocialAuthProvider } from '../../interfaces/IAuthenticationService';
import { SocialLoginProvider } from '../../types/auth';
import axios from 'axios';

export class DiscordAuthProvider implements ISocialAuthProvider {
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor(clientId?: string, clientSecret?: string) {
    this.clientId = clientId || process.env.DISCORD_CLIENT_ID || '';
    this.clientSecret = clientSecret || process.env.DISCORD_CLIENT_SECRET || '';
    if (!this.clientId || !this.clientSecret) {
      console.warn('Discord Client ID or Secret not configured');
    }
  }

  async verifyToken(token: string): Promise<SocialLoginProvider | null> {
    try {
      if (!this.clientId || !this.clientSecret) {
        throw new Error('Discord Client ID or Secret not configured');
      }

      // Verify token by attempting to get user profile
      return this.getProfile(token);
    } catch (error) {
      console.error('Discord token verification error:', error);
      return null;
    }
  }

  async getProfile(token: string): Promise<SocialLoginProvider | null> {
    try {
      const response = await axios.get(
        'https://discord.com/api/users/@me',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const profile = response.data;
      
      return {
        provider: 'discord',
        providerId: profile.id,
        username: profile.username,
        displayName: profile.global_name || profile.username,
        email: profile.email,
        avatar: profile.avatar 
          ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
          : undefined
      };
    } catch (error) {
      console.error('Discord profile fetch error:', error);
      return null;
    }
  }
}