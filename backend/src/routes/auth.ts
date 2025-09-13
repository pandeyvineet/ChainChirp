import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { AuthMiddleware } from '../middleware/auth';
import { AuthenticationService } from '../services/AuthenticationService';
import { InMemoryUserRepository } from '../repositories/InMemoryUserRepository';
import { InMemorySessionRepository } from '../repositories/InMemorySessionRepository';
import { GoogleAuthProvider } from '../services/social/GoogleAuthProvider';
import { TwitterAuthProvider } from '../services/social/TwitterAuthProvider';
import { DiscordAuthProvider } from '../services/social/DiscordAuthProvider';

// Create service instances
const userRepository = new InMemoryUserRepository();
const sessionRepository = new InMemorySessionRepository();

// Setup social providers
const socialProviders = new Map();
socialProviders.set('google', new GoogleAuthProvider());
socialProviders.set('twitter', new TwitterAuthProvider());
socialProviders.set('discord', new DiscordAuthProvider());

const authService = new AuthenticationService(userRepository, sessionRepository, socialProviders);
const authController = new AuthController(authService);
const authMiddleware = new AuthMiddleware(authService);

const router = Router();

// Public routes (no authentication required)
router.post('/wallet/message', authController.generateWalletMessage);
router.post('/wallet/authenticate', AuthController.walletAuthValidation, authController.authenticateWallet);
router.post('/social/authenticate', AuthController.socialAuthValidation, authController.authenticateSocial);
router.post('/refresh', authController.refreshToken);

// Protected routes (authentication required)
router.use(authMiddleware.authenticate);

router.get('/profile', authController.getProfile);
router.put('/profile', AuthController.profileUpdateValidation, authController.updateProfile);
router.post('/logout', authController.logout);
router.post('/logout-all', authController.logoutAll);
router.get('/sessions', authController.getSessions);

// Social account management
router.post('/social/link', AuthController.socialAuthValidation, authController.linkSocialAccount);
router.delete('/social/:provider', authController.unlinkSocialAccount);

export { router as authRouter, authService, authMiddleware };
export default router;