import { Router } from 'express';
import { RewardAnalyticsController } from '../controllers/RewardAnalyticsController';
import { RewardAnalyticsService } from '../services/RewardAnalyticsService';
import { CacheService } from '../services/CacheService';

const router = Router();

// Initialize services
const cacheService = new CacheService();
const rewardAnalyticsService = new RewardAnalyticsService(cacheService);
const rewardAnalyticsController = new RewardAnalyticsController(rewardAnalyticsService);

// Get comprehensive reward analytics for a user
router.get('/:userAddress', async (req, res) => {
  try {
    const result = await rewardAnalyticsController.getRewardAnalytics(req.params.userAddress);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get reward transaction history with filtering
router.get('/:userAddress/transactions', async (req, res) => {
  try {
    const result = await rewardAnalyticsController.getRewardTransactions(
      req.params.userAddress,
      req.query.startDate as string,
      req.query.endDate as string,
      req.query.rewardType as any,
      req.query.chainId as string,
      req.query.limit as string,
      req.query.offset as string
    );
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Verify a specific reward transaction
router.post('/:userAddress/verify-transaction', async (req, res) => {
  try {
    const result = await rewardAnalyticsController.verifyRewardTransaction(
      req.params.userAddress,
      req.body
    );
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get reward projections
router.get('/:userAddress/projections', async (req, res) => {
  try {
    const result = await rewardAnalyticsController.getRewardProjections(req.params.userAddress);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get performance metrics
router.get('/:userAddress/performance', async (req, res) => {
  try {
    const result = await rewardAnalyticsController.getPerformanceMetrics(req.params.userAddress);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get tax report data
router.get('/:userAddress/tax-report', async (req, res) => {
  try {
    const result = await rewardAnalyticsController.getTaxReportData(
      req.params.userAddress,
      req.query.year as string
    );
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Export reward data
router.get('/:userAddress/export', async (req, res) => {
  try {
    await rewardAnalyticsController.exportRewardData(
      req.params.userAddress,
      req.query.format as 'json' | 'csv',
      req.query.startDate as string,
      req.query.endDate as string,
      req.query.includeVerification as string,
      res
    );
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;