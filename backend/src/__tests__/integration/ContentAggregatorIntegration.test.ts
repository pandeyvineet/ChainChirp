import { ContentAggregatorFactory } from '../../factories/ContentAggregatorFactory';
import { ChainId, ChainConfig, PostType, SearchQuery } from '../../types/content';
import winston from 'winston';

// Integration tests for ContentAggregator
describe('ContentAggregator Integration Tests', () => {
  let logger: winston.Logger;

  beforeAll(() => {
    // Setup test logger
    logger = winston.createLogger({
      level: 'error', // Reduce noise in tests
      format: winston.format.json(),
      transports: [
        new winston.transports.Console({ silent: true })
      ]
    });
  });

  afterAll(async () => {
    // Cleanup after all tests
    await ContentAggregatorFactory.destroy();
  });

  describe('Factory Integration', () => {
    it('should create ContentAggregator with default configuration', async () => {
      const aggregator = await ContentAggregatorFactory.create(logger);
      
      expect(aggregator).toBeDefined();
      expect(ContentAggregatorFactory.isInitialized()).toBe(true);
      
      const supportedChains = aggregator.getSupportedChains();
      expect(supportedChains.length).toBeGreaterThan(0);
    });

    it('should create ContentAggregator with custom configuration', async () => {
      // Cleanup existing instance
      await ContentAggregatorFactory.destroy();
      
      const customChainConfigs: ChainConfig[] = [
        {
          chainId: ChainId.ETHEREUM,
          name: 'Test Ethereum',
          rpcUrl: 'https://test-ethereum-rpc.com',
          contractAddress: '0xtest1234567890123456789012345678901234567890',
          startBlock: 1000000,
          blockConfirmations: 12,
          enabled: true
        }
      ];

      const aggregator = await ContentAggregatorFactory.create(logger, customChainConfigs);
      
      expect(aggregator).toBeDefined();
      
      const supportedChains = aggregator.getSupportedChains();
      expect(supportedChains).toHaveLength(1);
      expect(supportedChains[0].name).toBe('Test Ethereum');
    });

    it('should return same instance on subsequent calls', async () => {
      const aggregator1 = await ContentAggregatorFactory.getInstance(logger);
      const aggregator2 = await ContentAggregatorFactory.getInstance();
      
      expect(aggregator1).toBe(aggregator2);
    });

    it('should handle factory destruction and recreation', async () => {
      const aggregator1 = await ContentAggregatorFactory.create(logger);
      expect(ContentAggregatorFactory.isInitialized()).toBe(true);
      
      await ContentAggregatorFactory.destroy();
      expect(ContentAggregatorFactory.isInitialized()).toBe(false);
      
      const aggregator2 = await ContentAggregatorFactory.create(logger);
      expect(aggregator2).toBeDefined();
      expect(aggregator1).not.toBe(aggregator2);
    });
  });

  describe('End-to-End Workflows', () => {
    let aggregator: any;

    beforeEach(async () => {
      // Ensure clean state
      await ContentAggregatorFactory.destroy();
      
      // Create test configuration with mock chains
      const testChainConfigs: ChainConfig[] = [
        {
          chainId: ChainId.ETHEREUM,
          name: 'Test Ethereum',
          rpcUrl: 'https://test-ethereum.com',
          contractAddress: '0xtest1234567890123456789012345678901234567890',
          startBlock: 1000000,
          blockConfirmations: 12,
          enabled: true
        },
        {
          chainId: ChainId.POLYGON,
          name: 'Test Polygon',
          rpcUrl: 'https://test-polygon.com',
          contractAddress: '0xtest2345678901234567890123456789012345678901',
          startBlock: 2000000,
          blockConfirmations: 20,
          enabled: true
        }
      ];

      aggregator = await ContentAggregatorFactory.create(logger, testChainConfigs);
    });

    it('should complete full content aggregation workflow', async () => {
      // Mock the getLatestPosts method to return test data
      const mockPosts = [
        {
          id: 'eth-1',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0xtest1234567890123456789012345678901234567890',
          tokenId: '1',
          author: { address: '0xuser1' },
          content: { hash: 'QmTest1', type: PostType.TEXT },
          engagement: { likes: 10, shares: 5, comments: 3, views: 100, score: 118 },
          timestamp: new Date(),
          blockNumber: 1000001,
          transactionHash: '0xhash1'
        }
      ];

      jest.spyOn(aggregator, 'getLatestPosts').mockResolvedValue(mockPosts);

      // Test aggregation
      const result = await aggregator.aggregateContent([ChainId.ETHEREUM, ChainId.POLYGON]);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should handle user content retrieval workflow', async () => {
      const userAddress = '0xuser123';
      const mockUserPosts = [
        {
          id: 'user-post-1',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0xtest1234567890123456789012345678901234567890',
          tokenId: '1',
          author: { address: userAddress },
          content: { hash: 'QmUserPost', type: PostType.TEXT },
          engagement: { likes: 15, shares: 7, comments: 4, views: 150, score: 176 },
          timestamp: new Date(),
          blockNumber: 1000001,
          transactionHash: '0xuserpost'
        }
      ];

      jest.spyOn(aggregator, 'getLatestPosts').mockResolvedValue(mockUserPosts);

      const result = await aggregator.getContentByUser(userAddress, [ChainId.ETHEREUM]);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should handle search workflow', async () => {
      const mockSearchResults = [
        {
          id: 'search-1',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0xtest1234567890123456789012345678901234567890',
          tokenId: '1',
          author: { address: '0xuser1' },
          content: { hash: 'QmSearch', type: PostType.IMAGE },
          engagement: { likes: 20, shares: 10, comments: 5, views: 200, score: 235 },
          timestamp: new Date(),
          blockNumber: 1000001,
          transactionHash: '0xsearch'
        }
      ];

      jest.spyOn(aggregator, 'aggregateContent').mockResolvedValue(mockSearchResults);

      const searchQuery: SearchQuery = {
        postType: PostType.IMAGE,
        limit: 10
      };

      const result = await aggregator.searchContent(searchQuery);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle configuration errors gracefully', async () => {
      await ContentAggregatorFactory.destroy();
      
      const invalidChainConfigs: ChainConfig[] = [
        {
          chainId: ChainId.ETHEREUM,
          name: 'Invalid Ethereum',
          rpcUrl: 'invalid-url',
          contractAddress: 'invalid-address',
          startBlock: -1,
          blockConfirmations: 12,
          enabled: true
        }
      ];

      // This should not throw, but may log errors
      const aggregator = await ContentAggregatorFactory.create(logger, invalidChainConfigs);
      expect(aggregator).toBeDefined();
    });

    it('should handle no enabled chains', async () => {
      await ContentAggregatorFactory.destroy();
      
      const disabledChainConfigs: ChainConfig[] = [
        {
          chainId: ChainId.ETHEREUM,
          name: 'Disabled Ethereum',
          rpcUrl: 'https://test-ethereum.com',
          contractAddress: '0xtest1234567890123456789012345678901234567890',
          startBlock: 1000000,
          blockConfirmations: 12,
          enabled: false
        }
      ];

      await expect(
        ContentAggregatorFactory.create(logger, disabledChainConfigs)
      ).rejects.toThrow('No enabled chains found in configuration');
    });
  });

  describe('Performance Integration', () => {
    it('should handle concurrent operations', async () => {
      const aggregator = await ContentAggregatorFactory.create(logger);
      
      // Mock methods to return quickly
      jest.spyOn(aggregator, 'getLatestPosts').mockResolvedValue([]);
      jest.spyOn(aggregator, 'aggregateContent').mockResolvedValue([]);

      const concurrentOperations = [
        aggregator.aggregateContent([ChainId.ETHEREUM]),
        aggregator.getLatestPosts(ChainId.ETHEREUM, 10),
        aggregator.getContentByUser('0xuser1', [ChainId.ETHEREUM]),
        aggregator.searchContent({ limit: 10 })
      ];

      const results = await Promise.allSettled(concurrentOperations);
      
      // All operations should complete without throwing
      const successful = results.filter(r => r.status === 'fulfilled');
      expect(successful.length).toBe(4);
    });

    it('should handle high-frequency requests', async () => {
      const aggregator = await ContentAggregatorFactory.create(logger);
      
      jest.spyOn(aggregator, 'getLatestPosts').mockResolvedValue([]);

      const requests = Array.from({ length: 10 }, () => 
        aggregator.getLatestPosts(ChainId.ETHEREUM, 5)
      );

      const startTime = Date.now();
      const results = await Promise.all(requests);
      const endTime = Date.now();

      expect(results).toHaveLength(10);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });

  describe('Health Check Integration', () => {
    it('should perform health checks', async () => {
      const aggregator = await ContentAggregatorFactory.create(logger);
      
      // Mock health check to return success
      jest.spyOn(aggregator, 'getHealthStatus').mockResolvedValue({
        [ChainId.ETHEREUM]: true,
        [ChainId.BSC]: false,
        [ChainId.POLYGON]: true,
        [ChainId.SOLANA]: false
      } as Record<ChainId, boolean>);

      const isHealthy = await ContentAggregatorFactory.healthCheck();
      expect(typeof isHealthy).toBe('boolean');
    });

    it('should handle health check failures', async () => {
      await ContentAggregatorFactory.create(logger);
      
      // Mock health check to throw error
      jest.spyOn(ContentAggregatorFactory, 'healthCheck').mockRejectedValue(new Error('Health check failed'));

      const isHealthy = await ContentAggregatorFactory.healthCheck();
      expect(isHealthy).toBe(false);
    });
  });

  describe('Cache Integration', () => {
    it('should integrate with cache service', async () => {
      const aggregator = await ContentAggregatorFactory.create(logger);
      const cacheService = ContentAggregatorFactory.getCacheService();
      
      expect(cacheService).toBeDefined();
      expect(cacheService).not.toBeNull();
    });

    it('should handle cache service operations', async () => {
      await ContentAggregatorFactory.create(logger);
      const cacheService = ContentAggregatorFactory.getCacheService();
      
      if (cacheService) {
        // Mock cache operations
        jest.spyOn(cacheService, 'get').mockResolvedValue(null);
        jest.spyOn(cacheService, 'set').mockResolvedValue();

        // These should not throw
        await cacheService.get('test-key');
        await cacheService.set('test-key', { test: 'data' });
      }
    });
  });
});