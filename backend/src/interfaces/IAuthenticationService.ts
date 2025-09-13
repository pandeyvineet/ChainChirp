import { 
  AuthRequest, 
  AuthResponse, 
  UserProfile, 
  AuthSession, 
  WalletConnection,
  SocialLoginProvider,
  TokenPayload 
} from '../types/auth';

export interface IAuthenticationService {
  // Wallet Authentication
  authenticateWallet(walletConnection: WalletConnection): Promise<AuthResponse>;
  verifyWalletSignature(address: string, signature: string, message: string): Promise<boolean>;
  generateWalletMessage(address: string, nonce: string): string;
  
  // Social Login Authentication
  authenticateSocialLogin(socialLogin: SocialLoginProvider): Promise<AuthResponse>;
  linkSocialAccount(userId: string, socialLogin: SocialLoginProvider): Promise<boolean>;
  unlinkSocialAccount(userId: string, provider: string): Promise<boolean>;
  
  // Traditional Authentication
  authenticateEmail(email: string, password: string): Promise<AuthResponse>;
  register(authRequest: AuthRequest): Promise<AuthResponse>;
  
  // Session Management
  createSession(userId: string, deviceInfo?: any): Promise<AuthSession>;
  validateSession(sessionId: string): Promise<AuthSession | null>;
  refreshSession(refreshToken: string): Promise<AuthResponse>;
  revokeSession(sessionId: string): Promise<boolean>;
  revokeAllSessions(userId: string): Promise<boolean>;
  
  // Token Management
  generateTokens(userId: string, sessionId: string): Promise<{ accessToken: string; refreshToken: string }>;
  verifyAccessToken(token: string): Promise<TokenPayload | null>;
  verifyRefreshToken(token: string): Promise<any>;
  
  // User Management
  getUserProfile(userId: string): Promise<UserProfile | null>;
  updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile>;
  deleteUser(userId: string): Promise<boolean>;
  
  // Security
  generateNonce(): string;
  hashPassword(password: string): Promise<string>;
  verifyPassword(password: string, hash: string): Promise<boolean>;
}

export interface IUserRepository {
  findById(id: string): Promise<UserProfile | null>;
  findByAddress(address: string): Promise<UserProfile | null>;
  findByEmail(email: string): Promise<UserProfile | null>;
  findBySocialLogin(provider: string, providerId: string): Promise<UserProfile | null>;
  create(user: Partial<UserProfile>): Promise<UserProfile>;
  update(id: string, updates: Partial<UserProfile>): Promise<UserProfile>;
  delete(id: string): Promise<boolean>;
}

export interface ISessionRepository {
  create(session: Omit<AuthSession, 'id'>): Promise<AuthSession>;
  findById(sessionId: string): Promise<AuthSession | null>;
  findByUserId(userId: string): Promise<AuthSession[]>;
  update(sessionId: string, updates: Partial<AuthSession>): Promise<AuthSession>;
  delete(sessionId: string): Promise<boolean>;
  deleteByUserId(userId: string): Promise<boolean>;
  cleanup(): Promise<number>; // Remove expired sessions
}

export interface ISocialAuthProvider {
  verifyToken(token: string): Promise<SocialLoginProvider | null>;
  getProfile(token: string): Promise<SocialLoginProvider | null>;
}