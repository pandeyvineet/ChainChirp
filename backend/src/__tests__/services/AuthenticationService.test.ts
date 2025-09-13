import { AuthenticationService } from '../../services/AuthenticationService';
import { InMemoryUserRepository } from '../../repositories/InMemoryUserRepository';
import { InMemorySessionRepository } from '../../repositories/InMemorySessionRepository';
import { WalletConnection, SocialLoginProvider, VerificationLevel } from '../../types/auth';
import { ethers } from 'ethers';

describe('AuthenticationService', () => {
  let authService: AuthenticationService;
  let userRepository: InMemoryUserRepository;
  let sessionRepository: InMemorySessionRepository;
  let wallet: any;

  beforeEach(() => {
    userRepository = new InMemoryUserRepository();
    sessionRepository = new InMemorySessionRepository();
    authService = new AuthenticationService(userRepository, sessionRepository);
    wallet = ethers.Wallet.createRandom();
  });

  afterEach(() => {
    userRepository.clear();
    sessionRepository.clear();
  });

  describe('Wallet Authentication', () => {
    it('should authenticate a valid wallet signature', async () => {
      const nonce = authService.generateNonce();
      const message = authService.generateWalletMessage(wallet.address, nonce);
      const signature = await wallet.signMessage(message);
      const timestamp = Date.now();

      const walletConnection: WalletConnection = {
        address: wallet.address,
        signature,
        message,
        timestamp,
        chainId: 1
      };

      const result = await authService.authenticateWallet(walletConnection);

      expect(result.success).toBe(true);
      expect(result.user).toBeDefined();
      expect(result.user?.address).toBe(wallet.address.toLowerCase());
      expect(result.user?.verificationStatus).toBe(VerificationLevel.WALLET_VERIFIED);
      expect(result.session).toBeDefined();
    });

    it('should reject invalid wallet signature', async () => {
      const nonce = authService.generateNonce();
      const message = authService.generateWalletMessage(wallet.address, nonce);
      const invalidSignature = '0xinvalidsignature';
      const timestamp = Date.now();

      const walletConnection: WalletConnection = {
        address: wallet.address,
        signature: invalidSignature,
        message,
        timestamp,
        chainId: 1
      };

      const result = await authService.authenticateWallet(walletConnection);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid wallet signature');
    });

    it('should reject expired timestamp', async () => {
      const nonce = authService.generateNonce();
      const message = authService.generateWalletMessage(wallet.address, nonce);
      const signature = await wallet.signMessage(message);
      const expiredTimestamp = Date.now() - (10 * 60 * 1000); // 10 minutes ago

      const walletConnection: WalletConnection = {
        address: wallet.address,
        signature,
        message,
        timestamp: expiredTimestamp,
        chainId: 1
      };

      const result = await authService.authenticateWallet(walletConnection);

      expect(result.success).toBe(false);
      expect(result.error).toContain('timestamp expired');
    });

    it('should return existing user for known wallet address', async () => {
      // First authentication
      const nonce1 = authService.generateNonce();
      const message1 = authService.generateWalletMessage(wallet.address, nonce1);
      const signature1 = await wallet.signMessage(message1);
      const timestamp1 = Date.now();

      const walletConnection1: WalletConnection = {
        address: wallet.address,
        signature: signature1,
        message: message1,
        timestamp: timestamp1,
        chainId: 1
      };

      const result1 = await authService.authenticateWallet(walletConnection1);
      expect(result1.success).toBe(true);
      const userId1 = result1.user?.id;

      // Second authentication with same wallet
      const nonce2 = authService.generateNonce();
      const message2 = authService.generateWalletMessage(wallet.address, nonce2);
      const signature2 = await wallet.signMessage(message2);
      const timestamp2 = Date.now();

      const walletConnection2: WalletConnection = {
        address: wallet.address,
        signature: signature2,
        message: message2,
        timestamp: timestamp2,
        chainId: 1
      };

      const result2 = await authService.authenticateWallet(walletConnection2);
      expect(result2.success).toBe(true);
      expect(result2.user?.id).toBe(userId1);
    });
  });

  describe('Social Login Authentication', () => {
    it('should authenticate with valid social login', async () => {
      const mockSocialProvider = {
        verifyToken: jest.fn().mockResolvedValue({
          provider: 'google',
          providerId: '123456',
          email: 'test@example.com',
          username: 'testuser',
          displayName: 'Test User'
        }),
        getProfile: jest.fn()
      };

      const socialProviders = new Map();
      socialProviders.set('google', mockSocialProvider);
      
      const authServiceWithSocial = new AuthenticationService(
        userRepository, 
        sessionRepository, 
        socialProviders
      );

      const socialLogin: SocialLoginProvider = {
        provider: 'google',
        providerId: '123456',
        email: 'test@example.com',
        username: 'testuser',
        displayName: 'Test User'
      };

      const result = await authServiceWithSocial.authenticateSocialLogin(socialLogin);

      expect(result.success).toBe(true);
      expect(result.user).toBeDefined();
      expect(result.user?.email).toBe('test@example.com');
      expect(result.user?.verificationStatus).toBe(VerificationLevel.SOCIAL_VERIFIED);
      expect(mockSocialProvider.verifyToken).toHaveBeenCalledWith('123456');
    });

    it('should reject unsupported social provider', async () => {
      const socialLogin: SocialLoginProvider = {
        provider: 'unsupported' as any,
        providerId: '123456'
      };

      const result = await authService.authenticateSocialLogin(socialLogin);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Unsupported social provider');
    });
  });

  describe('Session Management', () => {
    it('should create and validate session', async () => {
      const userId = 'test-user-id';
      
      const session = await authService.createSession(userId);
      
      expect(session.userId).toBe(userId);
      expect(session.sessionId).toBeDefined();
      expect(session.accessToken).toBeDefined();
      expect(session.refreshToken).toBeDefined();

      const validatedSession = await authService.validateSession(session.sessionId);
      expect(validatedSession).toBeDefined();
      expect(validatedSession?.userId).toBe(userId);
    });

    it('should refresh session with valid refresh token', async () => {
      const userId = 'test-user-id';
      
      // Create user first
      await userRepository.create({
        id: userId,
        username: 'testuser',
        displayName: 'Test User',
        verificationStatus: VerificationLevel.UNVERIFIED,
        reputation: 0,
        joinDate: new Date(),
        socialLinks: [],
        preferences: {
          theme: 'auto',
          language: 'en',
          notifications: {
            email: true,
            push: true,
            engagement: true,
            rewards: true,
            governance: false
          },
          privacy: {
            profileVisibility: 'public',
            showWalletAddress: false,
            showRewards: true,
            allowDirectMessages: true
          }
        },
        socialLogins: []
      });

      const session = await authService.createSession(userId);
      
      const refreshResult = await authService.refreshSession(session.refreshToken);
      
      expect(refreshResult.success).toBe(true);
      expect(refreshResult.session).toBeDefined();
      expect(refreshResult.user).toBeDefined();
    });

    it('should revoke session', async () => {
      const userId = 'test-user-id';
      const session = await authService.createSession(userId);
      
      const revokeResult = await authService.revokeSession(session.sessionId);
      expect(revokeResult).toBe(true);

      const validatedSession = await authService.validateSession(session.sessionId);
      expect(validatedSession).toBeNull();
    });

    it('should revoke all user sessions', async () => {
      const userId = 'test-user-id';
      const session1 = await authService.createSession(userId);
      const session2 = await authService.createSession(userId);
      
      const revokeAllResult = await authService.revokeAllSessions(userId);
      expect(revokeAllResult).toBe(true);

      const validatedSession1 = await authService.validateSession(session1.sessionId);
      const validatedSession2 = await authService.validateSession(session2.sessionId);
      
      expect(validatedSession1).toBeNull();
      expect(validatedSession2).toBeNull();
    });
  });

  describe('Token Management', () => {
    it('should generate and verify access tokens', async () => {
      const userId = 'test-user-id';
      const sessionId = 'test-session-id';
      
      const tokens = await authService.generateTokens(userId, sessionId);
      
      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).toBeDefined();

      const payload = await authService.verifyAccessToken(tokens.accessToken);
      
      expect(payload).toBeDefined();
      expect(payload?.userId).toBe(userId);
      expect(payload?.sessionId).toBe(sessionId);
    });

    it('should reject invalid access token', async () => {
      const invalidToken = 'invalid.token.here';
      
      const payload = await authService.verifyAccessToken(invalidToken);
      
      expect(payload).toBeNull();
    });

    it('should verify refresh tokens', async () => {
      const userId = 'test-user-id';
      const sessionId = 'test-session-id';
      
      const tokens = await authService.generateTokens(userId, sessionId);
      
      const payload = await authService.verifyRefreshToken(tokens.refreshToken);
      
      expect(payload).toBeDefined();
      expect(payload?.userId).toBe(userId);
      expect(payload?.sessionId).toBe(sessionId);
    });
  });

  describe('User Management', () => {
    it('should get user profile', async () => {
      const user = await userRepository.create({
        username: 'testuser',
        displayName: 'Test User',
        email: 'test@example.com',
        verificationStatus: VerificationLevel.EMAIL_VERIFIED,
        reputation: 100,
        joinDate: new Date(),
        socialLinks: [],
        preferences: {
          theme: 'dark',
          language: 'en',
          notifications: {
            email: true,
            push: false,
            engagement: true,
            rewards: true,
            governance: true
          },
          privacy: {
            profileVisibility: 'public',
            showWalletAddress: true,
            showRewards: true,
            allowDirectMessages: false
          }
        },
        socialLogins: []
      });

      const profile = await authService.getUserProfile(user.id);
      
      expect(profile).toBeDefined();
      expect(profile?.username).toBe('testuser');
      expect(profile?.email).toBe('test@example.com');
    });

    it('should update user profile', async () => {
      const user = await userRepository.create({
        username: 'testuser',
        displayName: 'Test User',
        verificationStatus: VerificationLevel.UNVERIFIED,
        reputation: 0,
        joinDate: new Date(),
        socialLinks: [],
        preferences: {
          theme: 'auto',
          language: 'en',
          notifications: {
            email: true,
            push: true,
            engagement: true,
            rewards: true,
            governance: false
          },
          privacy: {
            profileVisibility: 'public',
            showWalletAddress: false,
            showRewards: true,
            allowDirectMessages: true
          }
        },
        socialLogins: []
      });

      const updates = {
        displayName: 'Updated Name',
        bio: 'Updated bio'
      };

      const updatedProfile = await authService.updateUserProfile(user.id, updates);
      
      expect(updatedProfile.displayName).toBe('Updated Name');
      expect(updatedProfile.bio).toBe('Updated bio');
      expect(updatedProfile.username).toBe('testuser'); // Should remain unchanged
    });
  });

  describe('Security', () => {
    it('should generate unique nonces', () => {
      const nonce1 = authService.generateNonce();
      const nonce2 = authService.generateNonce();
      
      expect(nonce1).toBeDefined();
      expect(nonce2).toBeDefined();
      expect(nonce1).not.toBe(nonce2);
      expect(nonce1.length).toBeGreaterThan(0);
    });

    it('should hash and verify passwords', async () => {
      const password = 'testpassword123';
      
      const hash = await authService.hashPassword(password);
      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);

      const isValid = await authService.verifyPassword(password, hash);
      expect(isValid).toBe(true);

      const isInvalid = await authService.verifyPassword('wrongpassword', hash);
      expect(isInvalid).toBe(false);
    });
  });
});