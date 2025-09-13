export interface WalletConnection {
  address: string;
  chainId: number;
  signature: string;
  message: string;
  timestamp: number;
}

export interface SocialLoginProvider {
  provider: 'google' | 'twitter' | 'discord';
  providerId: string;
  email?: string;
  username?: string;
  displayName?: string;
  avatar?: string;
}

export interface UserProfile {
  id: string;
  address?: string;
  username: string;
  displayName: string;
  email?: string;
  bio?: string;
  avatarNFT?: string;
  socialLinks: SocialLink[];
  verificationStatus: VerificationLevel;
  reputation: number;
  joinDate: Date;
  preferences: UserPreferences;
  socialLogins: SocialLoginProvider[];
}

export interface SocialLink {
  platform: string;
  url: string;
  verified: boolean;
}

export enum VerificationLevel {
  UNVERIFIED = 'unverified',
  EMAIL_VERIFIED = 'email_verified',
  WALLET_VERIFIED = 'wallet_verified',
  SOCIAL_VERIFIED = 'social_verified',
  FULLY_VERIFIED = 'fully_verified'
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'auto';
  language: string;
  notifications: NotificationSettings;
  privacy: PrivacySettings;
}

export interface NotificationSettings {
  email: boolean;
  push: boolean;
  engagement: boolean;
  rewards: boolean;
  governance: boolean;
}

export interface PrivacySettings {
  profileVisibility: 'public' | 'private' | 'friends';
  showWalletAddress: boolean;
  showRewards: boolean;
  allowDirectMessages: boolean;
}

export interface AuthSession {
  userId: string;
  sessionId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  createdAt: Date;
  lastActivity: Date;
  deviceInfo?: DeviceInfo;
}

export interface DeviceInfo {
  userAgent: string;
  ip: string;
  location?: string;
  deviceType: 'desktop' | 'mobile' | 'tablet';
}

export interface AuthRequest {
  walletConnection?: WalletConnection;
  socialLogin?: SocialLoginProvider;
  email?: string;
  password?: string;
}

export interface AuthResponse {
  success: boolean;
  user?: UserProfile;
  session?: AuthSession;
  error?: string;
  requiresVerification?: boolean;
}

export interface TokenPayload {
  userId: string;
  sessionId: string;
  address?: string;
  iat: number;
  exp: number;
}

export interface RefreshTokenPayload {
  userId: string;
  sessionId: string;
  tokenVersion: number;
  iat: number;
  exp: number;
}