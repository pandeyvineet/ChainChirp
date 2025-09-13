import { MetricsCollector } from '../../services/MetricsCollector';
import { SystemHealthMetrics, ChainHealthMetrics, UserEngagementMetrics } from '../../types/monitoring';

describe('MetricsCollector', () => {
  let metricsCollector: MetricsCollector;

  beforeEach(() => {
    metricsCollector = new MetricsCollector({
      collectionIntervalMs: 1000,
      maxMetricsHistory: 100,
      enableRealTimeCollection: false
    });
  });

  afterEach(() => {
    metricsCollector.destroy();
  });

  describe('System Metrics Collection', () => {
    it('should collect system health metrics', async () => {
      const metrics = await metricsCollector.collectSystemMetrics();

      expect(metrics).toMatchObject({
        timestamp: expect.any(Date),
        cpuUsage: expect.any(Number),
        memoryUsage: expect.any(Number),
        diskUsage: expect.any(Number),
        networkLatency: expect.any(Number),
        activeConnections: expect.any(Number),
        errorRate: expect.any(Number),
        responseTime: expect.any(Number)
      });

      expect(metrics.cpuUsage).toBeGreaterThanOrEqual(0);
      expect(metrics.cpuUsage).toBeLessThanOrEqual(100);
      expect(metrics.memoryUsage).toBeGreaterThanOrEqual(0);
      expect(metrics.memoryUsage).toBeLessThanOrEqual(100);
    });

    it('should emit systemMetrics event when collecting', async () => {
      const eventSpy = jest.fn();
      metricsCollector.on('systemMetrics', eventSpy);

      await metricsCollector.collectSystemMetrics();

      expect(eventSpy).toHaveBeenCalledWith(expect.objectContaining({
        timestamp: expect.any(Date),
        cpuUsage: expect.any(Number)
      }));
    });

    it('should maintain metrics history', async () => {
      await metricsCollector.collectSystemMetrics();
      await metricsCollector.collectSystemMetrics();

      const history = metricsCollector.getSystemMetrics();
      expect(history).toHaveLength(2);
    });

    it('should limit metrics history size', async () => {
      const collector = new MetricsCollector({
        collectionIntervalMs: 1000,
        maxMetricsHistory: 2,
        enableRealTimeCollection: false
      });

      await collector.collectSystemMetrics();
      await collector.collectSystemMetrics();
      await collector.collectSystemMetrics();

      const history = collector.getSystemMetrics();
      expect(history).toHaveLength(2);

      collector.destroy();
    });
  });

  describe('Chain Metrics Collection', () => {
    it('should collect chain health metrics', async () => {
      const chainId = 1;
      const metrics = await metricsCollector.collectChainMetrics(chainId);

      expect(metrics).toMatchObject({
        chainId,
        chainName: expect.any(String),
        blockHeight: expect.any(Number),
        gasPrice: expect.any(String),
        isHealthy: expect.any(Boolean),
        lastBlockTime: expect.any(Date),
        rpcLatency: expect.any(Number),
        transactionCount: expect.any(Number),
        failedTransactions: expect.any(Number)
      });

      expect(metrics.chainId).toBe(chainId);
      expect(metrics.chainName).toBe('Ethereum');
    });

    it('should emit chainMetrics event when collecting', async () => {
      const eventSpy = jest.fn();
      metricsCollector.on('chainMetrics', eventSpy);

      await metricsCollector.collectChainMetrics(137);

      expect(eventSpy).toHaveBeenCalledWith(expect.objectContaining({
        chainId: 137,
        chainName: 'Polygon'
      }));
    });

    it('should maintain separate history for each chain', async () => {
      await metricsCollector.collectChainMetrics(1);
      await metricsCollector.collectChainMetrics(137);
      await metricsCollector.collectChainMetrics(1);

      const ethereumHistory = metricsCollector.getChainMetrics(1);
      const polygonHistory = metricsCollector.getChainMetrics(137);

      expect(ethereumHistory).toHaveLength(2);
      expect(polygonHistory).toHaveLength(1);
    });
  });

  describe('User Engagement Tracking', () => {
    it('should record user engagement metrics', () => {
      const userId = 'user123';
      const engagement: Partial<UserEngagementMetrics> = {
        postsCreated: 1,
        engagements: 5,
        tokensEarned: '100',
        nftsMinted: 1
      };

      metricsCollector.recordUserEngagement(userId, engagement);

      const userMetrics = metricsCollector.getUserMetrics(userId);
      expect(userMetrics).toHaveLength(1);
      expect(userMetrics[0]).toMatchObject({
        userId,
        postsCreated: 1,
        engagements: 5,
        tokensEarned: '100',
        nftsMinted: 1
      });
    });

    it('should accumulate user engagement over time', () => {
      const userId = 'user123';
      
      metricsCollector.recordUserEngagement(userId, { postsCreated: 1, engagements: 3 });
      metricsCollector.recordUserEngagement(userId, { postsCreated: 2, engagements: 5 });

      const userMetrics = metricsCollector.getUserMetrics(userId);
      expect(userMetrics).toHaveLength(2);
      expect(userMetrics[1].postsCreated).toBe(3); // 1 + 2
      expect(userMetrics[1].engagements).toBe(8); // 3 + 5
    });

    it('should emit userEngagement event', () => {
      const eventSpy = jest.fn();
      metricsCollector.on('userEngagement', eventSpy);

      const userId = 'user123';
      const engagement = { postsCreated: 1 };

      metricsCollector.recordUserEngagement(userId, engagement);

      expect(eventSpy).toHaveBeenCalledWith(expect.objectContaining({
        userId,
        postsCreated: 1
      }));
    });
  });

  describe('Platform Metrics Collection', () => {
    it('should collect platform usage metrics', async () => {
      const metrics = await metricsCollector.collectPlatformMetrics();

      expect(metrics).toMatchObject({
        timestamp: expect.any(Date),
        dailyActiveUsers: expect.any(Number),
        monthlyActiveUsers: expect.any(Number),
        totalPosts: expect.any(Number),
        totalEngagements: expect.any(Number),
        totalTokensDistributed: expect.any(String),
        totalNFTsMinted: expect.any(Number),
        totalStaked: expect.any(String),
        bridgeVolume: expect.any(String),
        marketplaceVolume: expect.any(String)
      });
    });

    it('should emit platformMetrics event', async () => {
      const eventSpy = jest.fn();
      metricsCollector.on('platformMetrics', eventSpy);

      await metricsCollector.collectPlatformMetrics();

      expect(eventSpy).toHaveBeenCalledWith(expect.objectContaining({
        timestamp: expect.any(Date),
        dailyActiveUsers: expect.any(Number)
      }));
    });
  });

  describe('Error Tracking', () => {
    it('should record error metrics', () => {
      const error = {
        errorType: 'ValidationError',
        errorMessage: 'Invalid input',
        stackTrace: 'Error stack trace',
        severity: 'high' as const,
        resolved: false
      };

      metricsCollector.recordError(error);

      const errorMetrics = metricsCollector.getErrorMetrics();
      expect(errorMetrics).toHaveLength(1);
      expect(errorMetrics[0]).toMatchObject({
        ...error,
        errorId: expect.any(String),
        timestamp: expect.any(Date),
        count: 1
      });
    });

    it('should increment count for duplicate errors', () => {
      const error = {
        errorType: 'ValidationError',
        errorMessage: 'Invalid input',
        stackTrace: 'Error stack trace',
        severity: 'high' as const,
        resolved: false
      };

      metricsCollector.recordError(error);
      metricsCollector.recordError(error);

      const errorMetrics = metricsCollector.getErrorMetrics();
      expect(errorMetrics).toHaveLength(1);
      expect(errorMetrics[0].count).toBe(2);
    });

    it('should emit error event', () => {
      const eventSpy = jest.fn();
      metricsCollector.on('error', eventSpy);

      const error = {
        errorType: 'TestError',
        errorMessage: 'Test message',
        stackTrace: 'stack',
        severity: 'low' as const,
        resolved: false
      };

      metricsCollector.recordError(error);

      expect(eventSpy).toHaveBeenCalledWith(error);
    });
  });

  describe('Performance Tracking', () => {
    it('should record performance metrics', () => {
      const performance = {
        endpoint: '/api/posts',
        method: 'GET',
        responseTime: 150,
        statusCode: 200,
        userAgent: 'test-agent'
      };

      metricsCollector.recordPerformance(performance);

      const performanceMetrics = metricsCollector.getPerformanceMetrics();
      expect(performanceMetrics).toHaveLength(1);
      expect(performanceMetrics[0]).toMatchObject({
        ...performance,
        timestamp: expect.any(Date)
      });
    });

    it('should emit performance event', () => {
      const eventSpy = jest.fn();
      metricsCollector.on('performance', eventSpy);

      const performance = {
        endpoint: '/api/posts',
        method: 'GET',
        responseTime: 150,
        statusCode: 200
      };

      metricsCollector.recordPerformance(performance);

      expect(eventSpy).toHaveBeenCalledWith(expect.objectContaining({
        ...performance,
        timestamp: expect.any(Date)
      }));
    });
  });

  describe('Data Retrieval', () => {
    it('should return limited metrics when limit is specified', async () => {
      await metricsCollector.collectSystemMetrics();
      await metricsCollector.collectSystemMetrics();
      await metricsCollector.collectSystemMetrics();

      const limitedMetrics = metricsCollector.getSystemMetrics(2);
      expect(limitedMetrics).toHaveLength(2);
    });

    it('should return all metrics when no limit is specified', async () => {
      await metricsCollector.collectSystemMetrics();
      await metricsCollector.collectSystemMetrics();

      const allMetrics = metricsCollector.getSystemMetrics();
      expect(allMetrics).toHaveLength(2);
    });

    it('should return empty array for non-existent user', () => {
      const userMetrics = metricsCollector.getUserMetrics('nonexistent');
      expect(userMetrics).toEqual([]);
    });

    it('should return empty array for non-existent chain', () => {
      const chainMetrics = metricsCollector.getChainMetrics(999);
      expect(chainMetrics).toEqual([]);
    });
  });
});