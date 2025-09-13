import { Request, Response, NextFunction } from 'express';
import { AuthenticationService } from '../services/AuthenticationService';
import { TokenPayload } from '../types/auth';

// Extend Express Request interface to include user data
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        sessionId: string;
        address?: string;
      };
      session?: any;
    }
  }
}

export class AuthMiddleware {
  constructor(private authService: AuthenticationService) {}

  // Middleware to verify JWT token
  authenticate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
      }

      const token = authHeader.substring(7); // Remove 'Bearer ' prefix
      const payload = await this.authService.verifyAccessToken(token);
      
      if (!payload) {
        return res.status(401).json({ error: 'Invalid token' });
      }

      // Validate session
      const session = await this.authService.validateSession(payload.sessionId);
      if (!session) {
        return res.status(401).json({ error: 'Session expired' });
      }

      // Add user info to request
      req.user = {
        userId: payload.userId,
        sessionId: payload.sessionId,
        address: payload.address
      };
      req.session = session;

      next();
    } catch (error) {
      console.error('Authentication middleware error:', error);
      res.status(401).json({ error: 'Authentication failed' });
    }
  };

  // Optional authentication - doesn't fail if no token
  optionalAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return next();
      }

      const token = authHeader.substring(7);
      const payload = await this.authService.verifyAccessToken(token);
      
      if (payload) {
        const session = await this.authService.validateSession(payload.sessionId);
        if (session) {
          req.user = {
            userId: payload.userId,
            sessionId: payload.sessionId,
            address: payload.address
          };
          req.session = session;
        }
      }

      next();
    } catch (error) {
      // Don't fail on optional auth errors
      next();
    }
  };

  // Middleware to check if user has specific permissions
  requirePermission = (permission: string) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Get user profile to check permissions
      const userProfile = await this.authService.getUserProfile(req.user.userId);
      if (!userProfile) {
        return res.status(401).json({ error: 'User not found' });
      }

      // Simple permission check - in a real app, you'd have a more sophisticated system
      if (permission === 'admin' && userProfile.verificationStatus !== 'fully_verified') {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      next();
    };
  };

  // Rate limiting middleware
  rateLimit = (maxRequests: number, windowMs: number) => {
    const requests = new Map<string, { count: number; resetTime: number }>();

    return (req: Request, res: Response, next: NextFunction) => {
      const identifier = req.user?.userId || req.ip;
      const now = Date.now();
      
      const userRequests = requests.get(identifier);
      
      if (!userRequests || now > userRequests.resetTime) {
        requests.set(identifier, {
          count: 1,
          resetTime: now + windowMs
        });
        return next();
      }

      if (userRequests.count >= maxRequests) {
        return res.status(429).json({ 
          error: 'Too many requests',
          retryAfter: Math.ceil((userRequests.resetTime - now) / 1000)
        });
      }

      userRequests.count++;
      next();
    };
  };
}

// Utility function to extract user ID from request
export const getUserId = (req: Request): string | null => {
  return req.user?.userId || null;
};

// Utility function to check if user is authenticated
export const isAuthenticated = (req: Request): boolean => {
  return !!req.user;
};

// Utility function to get user session
export const getSession = (req: Request) => {
  return req.session;
};