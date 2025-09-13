import request from 'supertest';
import express from 'express';
import { AuthController } from '../../controllers/AuthController';
import { AuthenticationService } from '../../services/AuthenticationService';
import { InMemoryUserRepository } from '../../repositories/InMemoryUserRepository';
import { InMemorySessionRepository } from '../../repositories/InMemorySessionRepository';
import { AuthMiddleware } from '../../middleware/auth';
import { ethers } from 'ethers';

describe('AuthController', () => {
  let app: express.Application;
  let authService: AuthenticationService;
  let authController: AuthController;
  let authMiddleware: AuthMiddleware;
  let userRepository: InMemoryUserRepository;
  let sessionRepository: InMemorySessionRepository;
  let wallet: any;

  beforeEach(() => {
    userRepository = new InMemoryUserRepository();
    sessionRepository = new InMemorySessionRepository();
    authService = new AuthenticationService(userRepository, sessionRepository);
    authController = new AuthController(authService);
    authMiddleware = new AuthMiddleware(authService);
    wallet = ethers.Wallet.createRandom();

    app = express();
    app.use(express.json());

    // Public routes
    app.post('/auth/wallet/message', authController.generateWalletMessage);
    app.post('/auth/wallet/authenticate', AuthController.walletAuthValidation, authController.authenticateWallet);
    app.post('/auth/social/authenticate', AuthController.socialAuthValidation, authController.authenticateSocial);
    app.post('/auth/refresh', authController.refreshToken);

    // Protected routes
    app.get('/auth/profile', authMiddleware.authenticate, authController.getProfile);
    app.put('/auth/profile', authMiddleware.authenticate, AuthController.profileUpdateValidation, authController.updateProfile);
    app.post('/auth/logout', authMiddleware.authenticate, authController.logout);
    app.post('/auth/logout-all', authMiddleware.authenticate, authController.logoutAll);
  });

  afterEach(() => {
    userRepository.clear();
    sessionRepository.clear();
  });

  describe('POST /auth/wallet/message', () => {
    it('should generate wallet message', async () => {
      const response = await request(app)
        .post('/auth/wallet/message')
        .send({ address: wallet.address });

      expect(response.status).toBe(200);
      expect(response.body.message).toBeDefined();
      expect(response.body.nonce).toBeDefined();
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.message).toContain('Sign this message');
      expect(response.body.message).toContain(response.body.nonce);
    });

    it('should return 400 for missing address', async () => {
      const response = await request(app)
        .post('/auth/wallet/message')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Address is required');
    });
  });

  describe('POST /auth/wallet/authenticate', () => {
    it('should authenticate valid wallet signature', async () => {
      // First get the message to sign
      const messageResponse = await request(app)
        .post('/auth/wallet/message')
        .send({ address: wallet.address });

      const { message, timestamp } = messageResponse.body;
      const signature = await wallet.signMessage(message);

      const response = await request(app)
        .post('/auth/wallet/authenticate')
        .send({
          address: wallet.address,
          signature,
          message,
          timestamp,
          chainId: 1
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.user).toBeDefined();
      expect(response.body.user.address).toBe(wallet.address.toLowerCase());
      expect(response.body.session).toBeDefined();
      expect(response.body.session.accessToken).toBeDefined();
    });

    it('should return 400 for invalid address format', async () => {
      const response = await request(app)
        .post('/auth/wallet/authenticate')
        .send({
          address: 'invalid-address',
          signature: '0xsignature',
          message: 'message',
          timestamp: Date.now(),
          chainId: 1
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].msg).toContain('Invalid Ethereum address');
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/auth/wallet/authenticate')
        .send({
          address: wallet.address
          // Missing signature, message, timestamp
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors.length).toBeGreaterThan(0);
    });
  });

  describe('POST /auth/social/authenticate', () => {
    it('should return 400 for invalid provider', async () => {
      const response = await request(app)
        .post('/auth/social/authenticate')
        .send({
          provider: 'invalid-provider',
          token: 'test-token'
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].msg).toContain('Invalid provider');
    });

    it('should return 400 for missing token', async () => {
      const response = await request(app)
        .post('/auth/social/authenticate')
        .send({
          provider: 'google'
          // Missing token
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].msg).toContain('Token is required');
    });
  });

  describe('POST /auth/refresh', () => {
    it('should refresh valid token', async () => {
      // Create a user and session first
      const user = await userRepository.create({
        username: 'testuser',
        displayName: 'Test User',
        verificationStatus: 'unverified',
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

      const session = await authService.createSession(user.id);

      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: session.refreshToken });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.session).toBeDefined();
      expect(response.body.user).toBeDefined();
    });

    it('should return 400 for missing refresh token', async () => {
      const response = await request(app)
        .post('/auth/refresh')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Refresh token is required');
    });
  });

  describe('Protected Routes', () => {
    let accessToken: string;
    let userId: string;

    beforeEach(async () => {
      // Create authenticated user
      const messageResponse = await request(app)
        .post('/auth/wallet/message')
        .send({ address: wallet.address });

      const { message, timestamp } = messageResponse.body;
      const signature = await wallet.signMessage(message);

      const authResponse = await request(app)
        .post('/auth/wallet/authenticate')
        .send({
          address: wallet.address,
          signature,
          message,
          timestamp,
          chainId: 1
        });

      accessToken = authResponse.body.session.accessToken;
      userId = authResponse.body.user.id;
    });

    describe('GET /auth/profile', () => {
      it('should return user profile for authenticated user', async () => {
        const response = await request(app)
          .get('/auth/profile')
          .set('Authorization', `Bearer ${accessToken}`);

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(userId);
        expect(response.body.address).toBe(wallet.address.toLowerCase());
      });

      it('should return 401 for unauthenticated request', async () => {
        const response = await request(app)
          .get('/auth/profile');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('No token provided');
      });

      it('should return 401 for invalid token', async () => {
        const response = await request(app)
          .get('/auth/profile')
          .set('Authorization', 'Bearer invalid-token');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Invalid token');
      });
    });

    describe('PUT /auth/profile', () => {
      it('should update user profile', async () => {
        const updates = {
          displayName: 'Updated Name',
          bio: 'Updated bio'
        };

        const response = await request(app)
          .put('/auth/profile')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(updates);

        expect(response.status).toBe(200);
        expect(response.body.displayName).toBe('Updated Name');
        expect(response.body.bio).toBe('Updated bio');
      });

      it('should return 400 for invalid profile data', async () => {
        const updates = {
          username: '', // Invalid: empty username
          email: 'invalid-email' // Invalid: malformed email
        };

        const response = await request(app)
          .put('/auth/profile')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(updates);

        expect(response.status).toBe(400);
        expect(response.body.errors).toBeDefined();
      });
    });

    describe('POST /auth/logout', () => {
      it('should logout user', async () => {
        const response = await request(app)
          .post('/auth/logout')
          .set('Authorization', `Bearer ${accessToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);

        // Verify token is no longer valid
        const profileResponse = await request(app)
          .get('/auth/profile')
          .set('Authorization', `Bearer ${accessToken}`);

        expect(profileResponse.status).toBe(401);
      });
    });

    describe('POST /auth/logout-all', () => {
      it('should logout from all devices', async () => {
        const response = await request(app)
          .post('/auth/logout-all')
          .set('Authorization', `Bearer ${accessToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);

        // Verify token is no longer valid
        const profileResponse = await request(app)
          .get('/auth/profile')
          .set('Authorization', `Bearer ${accessToken}`);

        expect(profileResponse.status).toBe(401);
      });
    });
  });
});