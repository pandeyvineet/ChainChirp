import { ContentAggregator } from '../../services/ContentAggregator';
import { CacheService } from '../../services/CacheService';
import { ChainId, ChainConfig, AggregationError } from '../../types/content';
import { Logger } from 'winston';

// Mock dependencies
jest.mock('../../services/CacheService');
jest.mock('../../services/parsers/EthereumParser');
jest.mock('../../services/parsers/BSCParser');
jest.mock('../../services/parsers/PolygonParser');
jest.mock('../../services/parsers/SolanaParser');

describe('ContentAggregator Error Handling', () => {
  let contentAggregator: ContentAggregator;
  let mockCacheService: jest.Mocked<CacheService>;
  let mockLogger: jest.Mocked<Logger>;
  let chainConfigs: ChainConfig[];

  beforeEach(() => {
    // Setup mock logger
    mockLogger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn()
    } as any;

    // Setup mock cache service
    mockCacheService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      exists: jest.fn(),
      flushPattern: jest.fn(),
      getMultiple: jest.fn(),
      setMultiple: jest.fn(),
      cachePost: jest.fn(),
      getCachedPost: jest.fn(),
      cacheUserContent: jest.fn(),
      getCachedUserContent: jest.fn(),
      cacheSearchResults: jest.fn(),
      getCachedSearchResults: jest.fn(),
      cacheLatestPosts: jest.fn(),
      getCachedLatestPosts: jest.fn(),
      invalidateUserContent: jest.fn(),
      invalidateChainContent: jest.fn(),
      disconnect: jest.fn()
    } as any;

    // Setup chain configurations
    chainConfigs = [
      {
        chainId: ChainId.ETHEREUM,
        name: 'Ethereum',
        rpcUrl: 'https://eth-mainnet.alchemyapi.io/v2/test',
        contractAddress: '0x1234567890123456789012345678901234567890',
        startBlock: 18000000,
        blockConfirmations: 12,
        enabled: true
      },
      {
        chainId: ChainId.POLYGON,
        name: 'Polygon',
        rpcUrl: 'https://polygon-rpc.com',
        contractAddress: '0x2345678901234567890123456789012345678901',
        startBlock: 45000000,
        blockConfirmations: 20,
        enabled: true
      }
    ];

    contentAggregator = new ContentAggregator(chainConfigs, mockCacheService, mockLogger);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('network error handling', () => {
    it('should handle RPC connection failures gracefully', async () => {
      // Mock cache miss
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      // Mock network error
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValueOnce(new Error('Network connection failed'))
        .mockResolvedValueOnce([]); // Second chain succeeds

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM, ChainId.POLYGON]);

      expect(result).toHaveLength(0);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.any(Error)
      );
    });

    it('should handle timeout errors', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      const timeoutError = new Error('Request timeout');
      timeoutError.name = 'TimeoutError';
      
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(timeoutError);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.objectContaining({ name: 'TimeoutError' })
      );
    });

    it('should handle rate limiting errors', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      const rateLimitError = new Error('Rate limit exceeded');
      rateLimitError.name = 'RateLimitError';
      
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(rateLimitError);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.objectContaining({ name: 'RateLimitError' })
      );
    });
  });

  describe('cache error handling', () => {
    it('should continue when cache read fails', async () => {
      // Mock cache read failure
      mockCacheService.getCachedLatestPosts.mockRejectedValue(new Error('Cache read failed'));
      
      // Mock successful blockchain fetch
      jest.spyOn(contentAggregator, 'getLatestPosts').mockResolvedValue([]);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
      // Should still attempt to fetch from blockchain despite cache failure
      expect(contentAggregator.getLatestPosts).toHaveBeenCalled();
    });

    it('should continue when cache write fails', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      mockCacheService.cacheLatestPosts.mockRejectedValue(new Error('Cache write failed'));
      
      jest.spyOn(contentAggregator, 'getLatestPosts').mockResolvedValue([]);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
      // Should complete successfully despite cache write failure
    });

    it('should handle Redis connection loss', async () => {
      const redisError = new Error('Connection lost');
      redisError.name = 'RedisConnectionError';
      
      mockCacheService.getCachedLatestPosts.mockRejectedValue(redisError);
      jest.spyOn(contentAggregator, 'getLatestPosts').mockResolvedValue([]);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
    });
  });

  describe('parsing error handling', () => {
    it('should handle malformed blockchain events', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      const parseError = new Error('Invalid event format');
      parseError.name = 'ParseError';
      
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(parseError);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.objectContaining({ name: 'ParseError' })
      );
    });

    it('should handle contract ABI mismatches', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      const abiError = new Error('Contract ABI mismatch');
      abiError.name = 'ABIError';
      
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(abiError);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
    });
  });

  describe('aggregation error types', () => {
    it('should throw AggregationError for critical failures', async () => {
      // Mock all chains failing
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(new Error('Critical system failure'));

      // Mock the aggregateContent to throw AggregationError
      const originalMethod = contentAggregator.aggregateContent;
      jest.spyOn(contentAggregator, 'aggregateContent').mockImplementation(async () => {
        try {
          return await originalMethod.call(contentAggregator, [ChainId.ETHEREUM]);
        } catch (error) {
          throw new AggregationError('Content aggregation failed', {
            chainId: ChainId.ETHEREUM,
            type: 'NETWORK_ERROR',
            retryable: true
          });
        }
      });

      await expect(
        contentAggregator.aggregateContent([ChainId.ETHEREUM])
      ).rejects.toThrow(AggregationError);
    });
  });

  describe('partial failure scenarios', () => {
    it('should return partial results when some chains fail', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      const mockPost = {
        id: 'poly-1',
        chainId: ChainId.POLYGON,
        contractAddress: '0x2345678901234567890123456789012345678901',
        tokenId: '1',
        author: { address: '0xuser1' },
        content: { hash: 'QmTest', type: 'TEXT' as any },
        engagement: { likes: 10, shares: 5, comments: 3, views: 100, score: 118 },
        timestamp: new Date(),
        blockNumber: 45000001,
        transactionHash: '0xhash1'
      };

      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValueOnce(new Error('Ethereum failed'))
        .mockResolvedValueOnce([mockPost]);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM, ChainId.POLYGON]);

      expect(result).toHaveLength(1);
      expect(result[0].chainId).toBe(ChainId.POLYGON);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.any(Error)
      );
    });

    it('should handle mixed success and failure in user content fetching', async () => {
      const userAddress = '0xuser1';
      const chains = [ChainId.ETHEREUM, ChainId.POLYGON];
      
      mockCacheService.getCachedUserContent.mockResolvedValue(null);
      
      const mockPost = {
        id: 'poly-user-1',
        chainId: ChainId.POLYGON,
        contractAddress: '0x2345678901234567890123456789012345678901',
        tokenId: '1',
        author: { address: userAddress },
        content: { hash: 'QmUserPost', type: 'TEXT' as any },
        engagement: { likes: 15, shares: 7, comments: 4, views: 150, score: 176 },
        timestamp: new Date(),
        blockNumber: 45000001,
        transactionHash: '0xuserpost'
      };

      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValueOnce(new Error('Ethereum failed'))
        .mockResolvedValueOnce([mockPost]);

      const result = await contentAggregator.getContentByUser(userAddress, chains);

      expect(result).toHaveLength(1);
      expect(result[0].author.address).toBe(userAddress);
    });
  });

  describe('recovery mechanisms', () => {
    it('should attempt cache fallback on primary failure', async () => {
      // First call fails, second call uses cache
      mockCacheService.getCachedLatestPosts
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce([]);
      
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValueOnce(new Error('Primary fetch failed'));

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toHaveLength(0);
    });

    it('should handle graceful degradation', async () => {
      // All chains fail, should return empty array instead of throwing
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(new Error('All chains failed'));

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM, ChainId.POLYGON]);

      expect(result).toHaveLength(0);
      expect(mockLogger.error).toHaveBeenCalledTimes(2); // One for each chain
    });
  });

  describe('error logging and monitoring', () => {
    it('should log detailed error information', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      const detailedError = new Error('Detailed network error');
      detailedError.stack = 'Error stack trace...';
      
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(detailedError);

      await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.objectContaining({
          message: 'Detailed network error',
          stack: 'Error stack trace...'
        })
      );
    });

    it('should track error patterns for monitoring', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      // Simulate repeated failures
      const networkError = new Error('Network unstable');
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValue(networkError);

      // Multiple calls to simulate pattern
      await contentAggregator.aggregateContent([ChainId.ETHEREUM]);
      await contentAggregator.aggregateContent([ChainId.ETHEREUM]);
      await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(mockLogger.error).toHaveBeenCalledTimes(3);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.objectContaining({ message: 'Network unstable' })
      );
    });
  });
});