import { Request, Response } from 'express';
import { AuthenticationService } from '../services/AuthenticationService';
import { WalletConnection, SocialLoginProvider, DeviceInfo } from '../types/auth';
import { body, validationResult } from 'express-validator';

export class AuthController {
  constructor(private authService: AuthenticationService) {}

  // Wallet Authentication
  authenticateWallet = async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { address, signature, message, timestamp, chainId } = req.body;
      
      const walletConnection: WalletConnection = {
        address,
        signature,
        message,
        timestamp,
        chainId
      };

      const deviceInfo: DeviceInfo = {
        userAgent: req.headers['user-agent'] || '',
        ip: req.ip || req.connection.remoteAddress || '',
        deviceType: this.detectDeviceType(req.headers['user-agent'] || '')
      };

      const result = await this.authService.authenticateWallet(walletConnection);
      
      if (result.success && result.session) {
        // Update session with device info
        result.session.deviceInfo = deviceInfo;
      }

      res.json(result);
    } catch (error) {
      console.error('Wallet authentication error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Social Login Authentication
  authenticateSocial = async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { provider, token, providerId, email, username, displayName } = req.body;
      
      const socialLogin: SocialLoginProvider = {
        provider,
        providerId: providerId || token, // Use token as providerId if not provided
        email,
        username,
        displayName
      };

      const result = await this.authService.authenticateSocialLogin(socialLogin);
      res.json(result);
    } catch (error) {
      console.error('Social authentication error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Generate wallet message for signing
  generateWalletMessage = async (req: Request, res: Response) => {
    try {
      const { address } = req.body;
      if (!address) {
        return res.status(400).json({ error: 'Address is required' });
      }

      const nonce = this.authService.generateNonce();
      const message = this.authService.generateWalletMessage(address, nonce);
      
      res.json({ 
        message, 
        nonce,
        timestamp: Date.now()
      });
    } catch (error) {
      console.error('Generate wallet message error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Refresh token
  refreshToken = async (req: Request, res: Response) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ error: 'Refresh token is required' });
      }

      const result = await this.authService.refreshSession(refreshToken);
      res.json(result);
    } catch (error) {
      console.error('Token refresh error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Logout (revoke session)
  logout = async (req: Request, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const success = await this.authService.revokeSession(req.user.sessionId);
      res.json({ success });
    } catch (error) {
      console.error('Logout error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Logout from all devices
  logoutAll = async (req: Request, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const success = await this.authService.revokeAllSessions(req.user.userId);
      res.json({ success });
    } catch (error) {
      console.error('Logout all error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Get current user profile
  getProfile = async (req: Request, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const profile = await this.authService.getUserProfile(req.user.userId);
      if (!profile) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json(profile);
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Update user profile
  updateProfile = async (req: Request, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const updates = req.body;
      // Remove sensitive fields that shouldn't be updated directly
      delete updates.id;
      delete updates.address;
      delete updates.joinDate;
      delete updates.socialLogins;

      const updatedProfile = await this.authService.updateUserProfile(req.user.userId, updates);
      res.json(updatedProfile);
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Link social account
  linkSocialAccount = async (req: Request, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { provider, token, providerId, email, username, displayName } = req.body;
      
      const socialLogin: SocialLoginProvider = {
        provider,
        providerId: providerId || token,
        email,
        username,
        displayName
      };

      const success = await this.authService.linkSocialAccount(req.user.userId, socialLogin);
      res.json({ success });
    } catch (error) {
      console.error('Link social account error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Unlink social account
  unlinkSocialAccount = async (req: Request, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { provider } = req.params;
      const success = await this.authService.unlinkSocialAccount(req.user.userId, provider);
      res.json({ success });
    } catch (error) {
      console.error('Unlink social account error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  // Get user sessions
  getSessions = async (req: Request, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      // This would require extending the session repository
      // For now, return current session info
      res.json({ 
        currentSession: req.session,
        message: 'Session management endpoint - implementation depends on requirements'
      });
    } catch (error) {
      console.error('Get sessions error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  private detectDeviceType(userAgent: string): 'desktop' | 'mobile' | 'tablet' {
    const ua = userAgent.toLowerCase();
    if (ua.includes('mobile')) return 'mobile';
    if (ua.includes('tablet') || ua.includes('ipad')) return 'tablet';
    return 'desktop';
  }

  // Validation rules
  static walletAuthValidation = [
    body('address').isEthereumAddress().withMessage('Invalid Ethereum address'),
    body('signature').isLength({ min: 1 }).withMessage('Signature is required'),
    body('message').isLength({ min: 1 }).withMessage('Message is required'),
    body('timestamp').isNumeric().withMessage('Timestamp must be a number'),
    body('chainId').optional().isNumeric().withMessage('Chain ID must be a number')
  ];

  static socialAuthValidation = [
    body('provider').isIn(['google', 'twitter', 'discord']).withMessage('Invalid provider'),
    body('token').isLength({ min: 1 }).withMessage('Token is required'),
    body('email').optional().isEmail().withMessage('Invalid email format'),
    body('username').optional().isLength({ min: 1, max: 50 }).withMessage('Username must be 1-50 characters')
  ];

  static profileUpdateValidation = [
    body('username').optional().isLength({ min: 1, max: 50 }).withMessage('Username must be 1-50 characters'),
    body('displayName').optional().isLength({ min: 1, max: 100 }).withMessage('Display name must be 1-100 characters'),
    body('bio').optional().isLength({ max: 500 }).withMessage('Bio must be less than 500 characters'),
    body('email').optional().isEmail().withMessage('Invalid email format')
  ];
}