import { Router } from 'express';
import { CrossDAppController } from '../controllers/CrossDAppController';
import { authMiddleware } from '../middleware/auth';
import rateLimit from 'express-rate-limit';

// Rate limiting configurations
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});

const transactionLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // limit each IP to 10 transaction requests per minute
  message: 'Too many transaction requests, please try again later.'
});

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // limit each IP to 5 registration requests per hour
  message: 'Too many registration requests, please try again later.'
});

export function createCrossDAppRoutes(controller: CrossDAppController): Router {
  const router = Router();

  // Apply general rate limiting to all routes
  router.use(generalLimiter);

  // Health check (no auth required)
  router.get('/health', controller.healthCheck.bind(controller));

  // Public read-only endpoints
  router.get('/dapps', controller.getCompatibleDApps.bind(controller));
  router.get('/dapps/:dappAddress/compatibility', controller.validateCompatibility.bind(controller));

  // DAO Voting endpoints (require authentication)
  router.get(
    '/voting/:userAddress/:dappAddress/power',
    authMiddleware,
    controller.getVotingPower.bind(controller)
  );
  
  router.post(
    '/voting/cast',
    authMiddleware,
    transactionLimiter,
    controller.castVote.bind(controller)
  );

  // NFT Minting endpoints (require authentication)
  router.post(
    '/nft/mint',
    authMiddleware,
    transactionLimiter,
    controller.mintNFTWithTokens.bind(controller)
  );

  // Gaming Integration endpoints (require authentication)
  router.get(
    '/gaming/:gameContract/:userAddress/balance',
    authMiddleware,
    controller.getGameCurrency.bind(controller)
  );
  
  router.post(
    '/gaming/transfer',
    authMiddleware,
    transactionLimiter,
    controller.transferToGame.bind(controller)
  );

  // Marketplace Integration endpoints (require authentication)
  router.post(
    '/marketplace/purchase',
    authMiddleware,
    transactionLimiter,
    controller.purchaseWithTokens.bind(controller)
  );

  // DApp Management endpoints (require authentication)
  router.post(
    '/dapps/register',
    authMiddleware,
    registrationLimiter,
    controller.registerDApp.bind(controller)
  );

  // Transaction tracking endpoints (require authentication)
  router.get(
    '/transactions/:userAddress/history',
    authMiddleware,
    controller.getTransactionHistory.bind(controller)
  );
  
  router.get(
    '/transactions/:transactionHash/status',
    authMiddleware,
    controller.getTransactionStatus.bind(controller)
  );

  return router;
}

// Export individual route handlers for testing
export const crossDAppRoutes = {
  // DAO Voting
  getVotingPower: {
    method: 'GET',
    path: '/voting/:userAddress/:dappAddress/power',
    middleware: [authMiddleware]
  },
  castVote: {
    method: 'POST',
    path: '/voting/cast',
    middleware: [authMiddleware, transactionLimiter]
  },
  
  // NFT Minting
  mintNFT: {
    method: 'POST',
    path: '/nft/mint',
    middleware: [authMiddleware, transactionLimiter]
  },
  
  // Gaming
  getGameBalance: {
    method: 'GET',
    path: '/gaming/:gameContract/:userAddress/balance',
    middleware: [authMiddleware]
  },
  transferToGame: {
    method: 'POST',
    path: '/gaming/transfer',
    middleware: [authMiddleware, transactionLimiter]
  },
  
  // Marketplace
  purchaseWithTokens: {
    method: 'POST',
    path: '/marketplace/purchase',
    middleware: [authMiddleware, transactionLimiter]
  },
  
  // DApp Management
  registerDApp: {
    method: 'POST',
    path: '/dapps/register',
    middleware: [authMiddleware, registrationLimiter]
  },
  getCompatibleDApps: {
    method: 'GET',
    path: '/dapps',
    middleware: []
  },
  validateCompatibility: {
    method: 'GET',
    path: '/dapps/:dappAddress/compatibility',
    middleware: []
  },
  
  // Transaction Tracking
  getTransactionHistory: {
    method: 'GET',
    path: '/transactions/:userAddress/history',
    middleware: [authMiddleware]
  },
  getTransactionStatus: {
    method: 'GET',
    path: '/transactions/:transactionHash/status',
    middleware: [authMiddleware]
  },
  
  // Health
  healthCheck: {
    method: 'GET',
    path: '/health',
    middleware: []
  }
};