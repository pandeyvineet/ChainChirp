import { Request, Response, NextFunction } from 'express';
import { AuthMiddleware } from '../../middleware/auth';
import { AuthenticationService } from '../../services/AuthenticationService';
import { InMemoryUserRepository } from '../../repositories/InMemoryUserRepository';
import { InMemorySessionRepository } from '../../repositories/InMemorySessionRepository';
import { VerificationLevel } from '../../types/auth';

describe('AuthMiddleware', () => {
  let authMiddleware: AuthMiddleware;
  let authService: AuthenticationService;
  let userRepository: InMemoryUserRepository;
  let sessionRepository: InMemorySessionRepository;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    userRepository = new InMemoryUserRepository();
    sessionRepository = new InMemorySessionRepository();
    authService = new AuthenticationService(userRepository, sessionRepository);
    authMiddleware = new AuthMiddleware(authService);

    mockRequest = {
      headers: {},
      ip: '127.0.0.1'
    };

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };

    mockNext = jest.fn();
  });

  afterEach(() => {
    userRepository.clear();
    sessionRepository.clear();
    jest.clearAllMocks();
  });

  describe('authenticate middleware', () => {
    it('should authenticate valid token', async () => {
      // Create user and session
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

      const session = await authService.createSession(user.id);
      
      mockRequest.headers = {
        authorization: `Bearer ${session.accessToken}`
      };

      await authMiddleware.authenticate(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.userId).toBe(user.id);
      expect(mockRequest.session).toBeDefined();
    });

    it('should reject request without token', async () => {
      mockRequest.headers = {};

      await authMiddleware.authenticate(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'No token provided' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject request with invalid token format', async () => {
      mockRequest.headers = {
        authorization: 'InvalidFormat token'
      };

      await authMiddleware.authenticate(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'No token provided' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject request with invalid token', async () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token'
      };

      await authMiddleware.authenticate(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Invalid token' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject request with expired session', async () => {
      // Create user and session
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

      const session = await authService.createSession(user.id);
      
      // Revoke the session to simulate expiration
      await authService.revokeSession(session.sessionId);
      
      mockRequest.headers = {
        authorization: `Bearer ${session.accessToken}`
      };

      await authMiddleware.authenticate(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Session expired' });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('optionalAuth middleware', () => {
    it('should authenticate valid token', async () => {
      // Create user and session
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

      const session = await authService.createSession(user.id);
      
      mockRequest.headers = {
        authorization: `Bearer ${session.accessToken}`
      };

      await authMiddleware.optionalAuth(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.userId).toBe(user.id);
    });

    it('should continue without authentication when no token provided', async () => {
      mockRequest.headers = {};

      await authMiddleware.optionalAuth(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeUndefined();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should continue without authentication when invalid token provided', async () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token'
      };

      await authMiddleware.optionalAuth(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeUndefined();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });

  describe('requirePermission middleware', () => {
    it('should allow access for user with sufficient permissions', async () => {
      // Create fully verified user
      const user = await userRepository.create({
        username: 'adminuser',
        displayName: 'Admin User',
        verificationStatus: VerificationLevel.FULLY_VERIFIED,
        reputation: 1000,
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

      mockRequest.user = {
        userId: user.id,
        sessionId: 'test-session'
      };

      const requireAdminMiddleware = authMiddleware.requirePermission('admin');
      
      await requireAdminMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should deny access for unauthenticated user', async () => {
      mockRequest.user = undefined;

      const requireAdminMiddleware = authMiddleware.requirePermission('admin');
      
      await requireAdminMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Authentication required' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should deny access for user with insufficient permissions', async () => {
      // Create unverified user
      const user = await userRepository.create({
        username: 'regularuser',
        displayName: 'Regular User',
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

      mockRequest.user = {
        userId: user.id,
        sessionId: 'test-session'
      };

      const requireAdminMiddleware = authMiddleware.requirePermission('admin');
      
      await requireAdminMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Insufficient permissions' });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('rateLimit middleware', () => {
    it('should allow requests within rate limit', async () => {
      const rateLimitMiddleware = authMiddleware.rateLimit(5, 60000); // 5 requests per minute
      
      mockRequest.user = {
        userId: 'test-user',
        sessionId: 'test-session'
      };

      // Make 3 requests
      for (let i = 0; i < 3; i++) {
        await rateLimitMiddleware(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        );
      }

      expect(mockNext).toHaveBeenCalledTimes(3);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should block requests exceeding rate limit', async () => {
      const rateLimitMiddleware = authMiddleware.rateLimit(2, 60000); // 2 requests per minute
      
      mockRequest.user = {
        userId: 'test-user',
        sessionId: 'test-session'
      };

      // Make 3 requests (exceeding limit of 2)
      for (let i = 0; i < 3; i++) {
        await rateLimitMiddleware(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        );
      }

      expect(mockNext).toHaveBeenCalledTimes(2);
      expect(mockResponse.status).toHaveBeenCalledWith(429);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Too many requests',
          retryAfter: expect.any(Number)
        })
      );
    });

    it('should use IP address for unauthenticated users', async () => {
      const rateLimitMiddleware = authMiddleware.rateLimit(1, 60000); // 1 request per minute
      
      mockRequest.user = undefined;
      mockRequest.ip = '192.168.1.1';

      // Make 2 requests from same IP
      for (let i = 0; i < 2; i++) {
        await rateLimitMiddleware(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        );
      }

      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).toHaveBeenCalledWith(429);
    });
  });
});