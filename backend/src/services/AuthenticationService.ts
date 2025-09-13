import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { ethers } from 'ethers';
import crypto from 'crypto';
import { 
  IAuthenticationService, 
  IUserRepository, 
  ISessionRepository,
  ISocialAuthProvider 
} from '../interfaces/IAuthenticationService';
import {
  AuthRequest,
  AuthResponse,
  UserProfile,
  AuthSession,
  WalletConnection,
  SocialLoginProvider,
  TokenPayload,
  RefreshTokenPayload,
  VerificationLevel,
  DeviceInfo
} from '../types/auth';

export class AuthenticationService implements IAuthenticationService {
  private readonly JWT_SECRET: string;
  private readonly JWT_REFRESH_SECRET: string;
  // Token expiry constants (used in generateTokens method)
  // private readonly ACCESS_TOKEN_EXPIRY = '15m';
  // private readonly REFRESH_TOKEN_EXPIRY = '7d';
  private readonly WALLET_MESSAGE_TEMPLATE = 'Sign this message to authenticate with Decentralized Social Platform.\n\nNonce: {nonce}\nTimestamp: {timestamp}';

  constructor(
    private userRepository: IUserRepository,
    private sessionRepository: ISessionRepository,
    private socialProviders: Map<string, ISocialAuthProvider> = new Map()
  ) {
    this.JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
    this.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';
    
    if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
      console.warn('JWT secrets not set in environment variables. Using default values for development.');
    }
  }

  // Wallet Authentication
  async authenticateWallet(walletConnection: WalletConnection): Promise<AuthResponse> {
    try {
      const { address, signature, message, timestamp } = walletConnection;

      // Verify timestamp (should be within 5 minutes)
      const now = Date.now();
      if (Math.abs(now - timestamp) > 5 * 60 * 1000) {
        return { success: false, error: 'Message timestamp expired' };
      }

      // Verify signature
      const isValidSignature = await this.verifyWalletSignature(address, signature, message);
      if (!isValidSignature) {
        return { success: false, error: 'Invalid wallet signature' };
      }

      // Find or create user
      let user = await this.userRepository.findByAddress(address);
      if (!user) {
        user = await this.userRepository.create({
          address: address.toLowerCase(),
          username: `user_${address.slice(0, 8)}`,
          displayName: `User ${address.slice(0, 8)}`,
          verificationStatus: VerificationLevel.WALLET_VERIFIED,
          reputation: 0,
          joinDate: new Date(),
          socialLinks: [],
          preferences: this.getDefaultPreferences(),
          socialLogins: []
        });
      }

      // Create session
      const session = await this.createSession(user.id);
      
      return {
        success: true,
        user,
        session
      };
    } catch (error) {
      console.error('Wallet authentication error:', error);
      return { success: false, error: 'Authentication failed' };
    }
  }

  async verifyWalletSignature(address: string, signature: string, message: string): Promise<boolean> {
    try {
      const recoveredAddress = ethers.verifyMessage(message, signature);
      return recoveredAddress.toLowerCase() === address.toLowerCase();
    } catch (error) {
      console.error('Signature verification error:', error);
      return false;
    }
  }

  generateWalletMessage(_address: string, nonce: string): string {
    const timestamp = Date.now();
    return this.WALLET_MESSAGE_TEMPLATE
      .replace('{nonce}', nonce)
      .replace('{timestamp}', timestamp.toString());
  }

  // Social Login Authentication
  async authenticateSocialLogin(socialLogin: SocialLoginProvider): Promise<AuthResponse> {
    try {
      const provider = this.socialProviders.get(socialLogin.provider);
      if (!provider) {
        return { success: false, error: `Unsupported social provider: ${socialLogin.provider}` };
      }

      // Verify the social login token/credentials
      const verifiedProfile = await provider.verifyToken(socialLogin.providerId);
      if (!verifiedProfile) {
        return { success: false, error: 'Invalid social login credentials' };
      }

      // Find existing user by social login
      let user = await this.userRepository.findBySocialLogin(socialLogin.provider, socialLogin.providerId);
      
      if (!user) {
        // Create new user
        user = await this.userRepository.create({
          username: socialLogin.username || `${socialLogin.provider}_${socialLogin.providerId.slice(0, 8)}`,
          displayName: socialLogin.displayName || socialLogin.username || 'Anonymous User',
          email: socialLogin.email,
          verificationStatus: VerificationLevel.SOCIAL_VERIFIED,
          reputation: 0,
          joinDate: new Date(),
          socialLinks: [],
          preferences: this.getDefaultPreferences(),
          socialLogins: [socialLogin]
        });
      }

      // Create session
      const session = await this.createSession(user.id);
      
      return {
        success: true,
        user,
        session
      };
    } catch (error) {
      console.error('Social login authentication error:', error);
      return { success: false, error: 'Social authentication failed' };
    }
  }

  async linkSocialAccount(userId: string, socialLogin: SocialLoginProvider): Promise<boolean> {
    try {
      const user = await this.userRepository.findById(userId);
      if (!user) return false;

      // Check if social account is already linked to another user
      const existingUser = await this.userRepository.findBySocialLogin(socialLogin.provider, socialLogin.providerId);
      if (existingUser && existingUser.id !== userId) {
        return false;
      }

      // Add social login to user's profile
      const updatedSocialLogins = user.socialLogins.filter(sl => sl.provider !== socialLogin.provider);
      updatedSocialLogins.push(socialLogin);

      await this.userRepository.update(userId, {
        socialLogins: updatedSocialLogins
      });

      return true;
    } catch (error) {
      console.error('Link social account error:', error);
      return false;
    }
  }

  async unlinkSocialAccount(userId: string, provider: string): Promise<boolean> {
    try {
      const user = await this.userRepository.findById(userId);
      if (!user) return false;

      const updatedSocialLogins = user.socialLogins.filter(sl => sl.provider !== provider);
      
      await this.userRepository.update(userId, {
        socialLogins: updatedSocialLogins
      });

      return true;
    } catch (error) {
      console.error('Unlink social account error:', error);
      return false;
    }
  }

  // Traditional Authentication
  async authenticateEmail(email: string, _password: string): Promise<AuthResponse> {
    try {
      const user = await this.userRepository.findByEmail(email);
      if (!user) {
        return { success: false, error: 'Invalid credentials' };
      }

      // For now, we'll assume password is stored in a separate field
      // In a real implementation, you'd have a password field in the user model
      return { success: false, error: 'Email authentication not fully implemented' };
    } catch (error) {
      console.error('Email authentication error:', error);
      return { success: false, error: 'Authentication failed' };
    }
  }

  async register(authRequest: AuthRequest): Promise<AuthResponse> {
    try {
      if (authRequest.walletConnection) {
        return this.authenticateWallet(authRequest.walletConnection);
      } else if (authRequest.socialLogin) {
        return this.authenticateSocialLogin(authRequest.socialLogin);
      } else if (authRequest.email && authRequest.password) {
        // Email registration would be implemented here
        return { success: false, error: 'Email registration not implemented' };
      }

      return { success: false, error: 'Invalid registration request' };
    } catch (error) {
      console.error('Registration error:', error);
      return { success: false, error: 'Registration failed' };
    }
  }

  // Session Management
  async createSession(userId: string, deviceInfo?: DeviceInfo): Promise<AuthSession> {
    const sessionId = crypto.randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const tokens = await this.generateTokens(userId, sessionId);

    const session: AuthSession = {
      userId,
      sessionId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt,
      createdAt: now,
      lastActivity: now,
      deviceInfo
    };

    return this.sessionRepository.create(session);
  }

  async validateSession(sessionId: string): Promise<AuthSession | null> {
    try {
      const session = await this.sessionRepository.findById(sessionId);
      if (!session) return null;

      // Check if session is expired
      if (session.expiresAt < new Date()) {
        await this.sessionRepository.delete(sessionId);
        return null;
      }

      // Update last activity
      session.lastActivity = new Date();
      await this.sessionRepository.update(sessionId, { lastActivity: session.lastActivity });

      return session;
    } catch (error) {
      console.error('Session validation error:', error);
      return null;
    }
  }

  async refreshSession(refreshToken: string): Promise<AuthResponse> {
    try {
      const payload = await this.verifyRefreshToken(refreshToken);
      if (!payload) {
        return { success: false, error: 'Invalid refresh token' };
      }

      const session = await this.sessionRepository.findById(payload.sessionId);
      if (!session || session.userId !== payload.userId) {
        return { success: false, error: 'Session not found' };
      }

      // Generate new tokens
      const tokens = await this.generateTokens(payload.userId, payload.sessionId);
      
      // Update session
      const updatedSession = await this.sessionRepository.update(payload.sessionId, {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        lastActivity: new Date()
      });

      const user = await this.userRepository.findById(payload.userId);

      return {
        success: true,
        user: user || undefined,
        session: updatedSession
      };
    } catch (error) {
      console.error('Session refresh error:', error);
      return { success: false, error: 'Token refresh failed' };
    }
  }

  async revokeSession(sessionId: string): Promise<boolean> {
    try {
      return await this.sessionRepository.delete(sessionId);
    } catch (error) {
      console.error('Session revocation error:', error);
      return false;
    }
  }

  async revokeAllSessions(userId: string): Promise<boolean> {
    try {
      return await this.sessionRepository.deleteByUserId(userId);
    } catch (error) {
      console.error('All sessions revocation error:', error);
      return false;
    }
  }

  // Token Management
  async generateTokens(userId: string, sessionId: string): Promise<{ accessToken: string; refreshToken: string }> {
    const accessTokenPayload: TokenPayload = {
      userId,
      sessionId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 15 * 60 // 15 minutes
    };

    const refreshTokenPayload: RefreshTokenPayload = {
      userId,
      sessionId,
      tokenVersion: 1,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 // 7 days
    };

    const accessToken = jwt.sign(accessTokenPayload, this.JWT_SECRET);
    const refreshToken = jwt.sign(refreshTokenPayload, this.JWT_REFRESH_SECRET);

    return { accessToken, refreshToken };
  }

  async verifyAccessToken(token: string): Promise<TokenPayload | null> {
    try {
      const payload = jwt.verify(token, this.JWT_SECRET) as TokenPayload;
      return payload;
    } catch (error) {
      return null;
    }
  }

  async verifyRefreshToken(token: string): Promise<RefreshTokenPayload | null> {
    try {
      const payload = jwt.verify(token, this.JWT_REFRESH_SECRET) as RefreshTokenPayload;
      return payload;
    } catch (error) {
      return null;
    }
  }

  // User Management
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    return this.userRepository.findById(userId);
  }

  async updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile> {
    return this.userRepository.update(userId, updates);
  }

  async deleteUser(userId: string): Promise<boolean> {
    // Revoke all sessions first
    await this.revokeAllSessions(userId);
    return this.userRepository.delete(userId);
  }

  // Security
  generateNonce(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  private getDefaultPreferences() {
    return {
      theme: 'auto' as const,
      language: 'en',
      notifications: {
        email: true,
        push: true,
        engagement: true,
        rewards: true,
        governance: false
      },
      privacy: {
        profileVisibility: 'public' as const,
        showWalletAddress: false,
        showRewards: true,
        allowDirectMessages: true
      }
    };
  }
}