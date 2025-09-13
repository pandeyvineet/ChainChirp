import { ContentAggregator } from '../../services/ContentAggregator';
import { CacheService } from '../../services/CacheService';
import { ChainId, ChainConfig, UnifiedPost, PostType, SearchQuery } from '../../types/content';
import { Logger } from 'winston';

// Mock dependencies
jest.mock('../../services/CacheService');
jest.mock('../../services/parsers/EthereumParser');
jest.mock('../../services/parsers/BSCParser');
jest.mock('../../services/parsers/PolygonParser');
jest.mock('../../services/parsers/SolanaParser');

describe('ContentAggregator', () => {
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
      },
      {
        chainId: ChainId.BSC,
        name: 'BSC',
        rpcUrl: 'https://bsc-dataseed.binance.org',
        contractAddress: '0x3456789012345678901234567890123456789012',
        startBlock: 30000000,
        blockConfirmations: 15,
        enabled: false // Disabled for testing
      }
    ];

    contentAggregator = new ContentAggregator(chainConfigs, mockCacheService, mockLogger);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('aggregateContent', () => {
    it('should aggregate content from multiple enabled chains', async () => {
      const mockPosts: UnifiedPost[] = [
        {
          id: 'eth-1',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: '1',
          author: {
            address: '0xuser1',
            username: 'user1'
          },
          content: {
            hash: 'QmTest1',
            type: PostType.TEXT
          },
          engagement: {
            likes: 10,
            shares: 5,
            comments: 3,
            views: 100,
            score: 118
          },
          timestamp: new Date('2024-01-01T10:00:00Z'),
          blockNumber: 18000001,
          transactionHash: '0xhash1'
        },
        {
          id: 'poly-1',
          chainId: ChainId.POLYGON,
          contractAddress: '0x2345678901234567890123456789012345678901',
          tokenId: '1',
          author: {
            address: '0xuser2',
            username: 'user2'
          },
          content: {
            hash: 'QmTest2',
            type: PostType.IMAGE
          },
          engagement: {
            likes: 20,
            shares: 8,
            comments: 12,
            views: 200,
            score: 240
          },
          timestamp: new Date('2024-01-01T11:00:00Z'),
          blockNumber: 45000001,
          transactionHash: '0xhash2'
        }
      ];

      // Mock cache misses
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      // Mock getLatestPosts method
      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockResolvedValueOnce([mockPosts[0]])
        .mockResolvedValueOnce([mockPosts[1]]);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM, ChainId.POLYGON]);

      expect(result).toHaveLength(2);
      expect(result[0].timestamp.getTime()).toBeGreaterThan(result[1].timestamp.getTime()); // Sorted by timestamp
      expect(mockCacheService.cacheLatestPosts).toHaveBeenCalledTimes(2);
    });

    it('should return cached results when available', async () => {
      const cachedPosts: UnifiedPost[] = [{
        id: 'cached-1',
        chainId: ChainId.ETHEREUM,
        contractAddress: '0x1234567890123456789012345678901234567890',
        tokenId: '1',
        author: { address: '0xuser1' },
        content: { hash: 'QmCached', type: PostType.TEXT },
        engagement: { likes: 5, shares: 2, comments: 1, views: 50, score: 58 },
        timestamp: new Date(),
        blockNumber: 18000001,
        transactionHash: '0xcached'
      }];

      mockCacheService.getCachedLatestPosts.mockResolvedValue(cachedPosts);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM]);

      expect(result).toEqual(cachedPosts);
      expect(mockLogger.debug).toHaveBeenCalledWith('Using cached posts for chain 1');
    });

    it('should filter out disabled chains', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      jest.spyOn(contentAggregator, 'getLatestPosts').mockResolvedValue([]);

      const result = await contentAggregator.aggregateContent([ChainId.BSC]); // BSC is disabled

      expect(result).toHaveLength(0);
      expect(mockLogger.warn).toHaveBeenCalledWith('No enabled chains found for aggregation');
    });

    it('should handle errors gracefully and continue with other chains', async () => {
      mockCacheService.getCachedLatestPosts.mockResolvedValue(null);
      
      const mockPost: UnifiedPost = {
        id: 'poly-1',
        chainId: ChainId.POLYGON,
        contractAddress: '0x2345678901234567890123456789012345678901',
        tokenId: '1',
        author: { address: '0xuser2' },
        content: { hash: 'QmTest2', type: PostType.TEXT },
        engagement: { likes: 10, shares: 5, comments: 3, views: 100, score: 118 },
        timestamp: new Date(),
        blockNumber: 45000001,
        transactionHash: '0xhash2'
      };

      jest.spyOn(contentAggregator, 'getLatestPosts')
        .mockRejectedValueOnce(new Error('Ethereum error'))
        .mockResolvedValueOnce([mockPost]);

      const result = await contentAggregator.aggregateContent([ChainId.ETHEREUM, ChainId.POLYGON]);

      expect(result).toHaveLength(1);
      expect(result[0].chainId).toBe(ChainId.POLYGON);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error aggregating content from chain 1:',
        expect.any(Error)
      );
    });
  });

  describe('getContentByUser', () => {
    it('should return cached user content when available', async () => {
      const userAddress = '0xuser1';
      const chains = [ChainId.ETHEREUM, ChainId.POLYGON];
      const cachedContent: UnifiedPost[] = [{
        id: 'user-post-1',
        chainId: ChainId.ETHEREUM,
        contractAddress: '0x1234567890123456789012345678901234567890',
        tokenId: '1',
        author: { address: userAddress },
        content: { hash: 'QmUserPost', type: PostType.TEXT },
        engagement: { likes: 15, shares: 7, comments: 4, views: 150, score: 176 },
        timestamp: new Date(),
        blockNumber: 18000001,
        transactionHash: '0xuserpost'
      }];

      mockCacheService.getCachedUserContent.mockResolvedValue(cachedContent);

      const result = await contentAggregator.getContentByUser(userAddress, chains);

      expect(result).toEqual(cachedContent);
      expect(mockLogger.debug).toHaveBeenCalledWith(`Using cached user content for ${userAddress}`);
    });

    it('should fetch and filter user content when not cached', async () => {
      const userAddress = '0xuser1';
      const chains = [ChainId.ETHEREUM];
      
      const allPosts: UnifiedPost[] = [
        {
          id: 'post-1',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: '1',
          author: { address: userAddress },
          content: { hash: 'QmUser1', type: PostType.TEXT },
          engagement: { likes: 10, shares: 5, comments: 2, views: 100, score: 117 },
          timestamp: new Date('2024-01-01T10:00:00Z'),
          blockNumber: 18000001,
          transactionHash: '0xhash1'
        },
        {
          id: 'post-2',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: '2',
          author: { address: '0xotheruser' },
          content: { hash: 'QmOther', type: PostType.TEXT },
          engagement: { likes: 5, shares: 2, comments: 1, views: 50, score: 58 },
          timestamp: new Date('2024-01-01T09:00:00Z'),
          blockNumber: 18000002,
          transactionHash: '0xhash2'
        }
      ];

      mockCacheService.getCachedUserContent.mockResolvedValue(null);
      jest.spyOn(contentAggregator, 'getLatestPosts').mockResolvedValue(allPosts);

      const result = await contentAggregator.getContentByUser(userAddress, chains);

      expect(result).toHaveLength(1);
      expect(result[0].author.address).toBe(userAddress);
      expect(mockCacheService.cacheUserContent).toHaveBeenCalledWith(userAddress, chains, result);
    });
  });

  describe('searchContent', () => {
    it('should return cached search results when available', async () => {
      const query: SearchQuery = {
        text: 'test',
        postType: PostType.TEXT,
        limit: 10
      };

      const cachedResults: UnifiedPost[] = [{
        id: 'search-result-1',
        chainId: ChainId.ETHEREUM,
        contractAddress: '0x1234567890123456789012345678901234567890',
        tokenId: '1',
        author: { address: '0xuser1' },
        content: { hash: 'QmSearchResult', type: PostType.TEXT },
        engagement: { likes: 8, shares: 3, comments: 2, views: 80, score: 93 },
        timestamp: new Date(),
        blockNumber: 18000001,
        transactionHash: '0xsearch'
      }];

      mockCacheService.getCachedSearchResults.mockResolvedValue(cachedResults);

      const result = await contentAggregator.searchContent(query);

      expect(result).toEqual(cachedResults);
      expect(mockLogger.debug).toHaveBeenCalledWith('Using cached search results');
    });

    it('should filter posts by author', async () => {
      const targetAuthor = '0xuser1';
      const query: SearchQuery = {
        author: targetAuthor
      };

      const allPosts: UnifiedPost[] = [
        {
          id: 'post-1',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: '1',
          author: { address: targetAuthor },
          content: { hash: 'QmUser1', type: PostType.TEXT },
          engagement: { likes: 10, shares: 5, comments: 2, views: 100, score: 117 },
          timestamp: new Date(),
          blockNumber: 18000001,
          transactionHash: '0xhash1'
        },
        {
          id: 'post-2',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: '2',
          author: { address: '0xotheruser' },
          content: { hash: 'QmOther', type: PostType.TEXT },
          engagement: { likes: 5, shares: 2, comments: 1, views: 50, score: 58 },
          timestamp: new Date(),
          blockNumber: 18000002,
          transactionHash: '0xhash2'
        }
      ];

      mockCacheService.getCachedSearchResults.mockResolvedValue(null);
      jest.spyOn(contentAggregator, 'aggregateContent').mockResolvedValue(allPosts);

      const result = await contentAggregator.searchContent(query);

      expect(result).toHaveLength(1);
      expect(result[0].author.address).toBe(targetAuthor);
    });

    it('should filter posts by post type', async () => {
      const query: SearchQuery = {
        postType: PostType.IMAGE
      };

      const allPosts: UnifiedPost[] = [
        {
          id: 'post-1',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: '1',
          author: { address: '0xuser1' },
          content: { hash: 'QmText', type: PostType.TEXT },
          engagement: { likes: 10, shares: 5, comments: 2, views: 100, score: 117 },
          timestamp: new Date(),
          blockNumber: 18000001,
          transactionHash: '0xhash1'
        },
        {
          id: 'post-2',
          chainId: ChainId.ETHEREUM,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: '2',
          author: { address: '0xuser2' },
          content: { hash: 'QmImage', type: PostType.IMAGE },
          engagement: { likes: 15, shares: 8, comments: 5, views: 150, score: 178 },
          timestamp: new Date(),
          blockNumber: 18000002,
          transactionHash: '0xhash2'
        }
      ];

      mockCacheService.getCachedSearchResults.mockResolvedValue(null);
      jest.spyOn(contentAggregator, 'aggregateContent').mockResolvedValue(allPosts);

      const result = await contentAggregator.searchContent(query);

      expect(result).toHaveLength(1);
      expect(result[0].content.type).toBe(PostType.IMAGE);
    });

    it('should apply pagination correctly', async () => {
      const query: SearchQuery = {
        offset: 1,
        limit: 2
      };

      const allPosts: UnifiedPost[] = Array.from({ length: 5 }, (_, i) => ({
        id: `post-${i}`,
        chainId: ChainId.ETHEREUM,
        contractAddress: '0x1234567890123456789012345678901234567890',
        tokenId: i.toString(),
        author: { address: `0xuser${i}` },
        content: { hash: `QmPost${i}`, type: PostType.TEXT },
        engagement: { likes: i * 2, shares: i, comments: i, views: i * 10, score: i * 13 },
        timestamp: new Date(),
        blockNumber: 18000000 + i,
        transactionHash: `0xhash${i}`
      }));

      mockCacheService.getCachedSearchResults.mockResolvedValue(null);
      jest.spyOn(contentAggregator, 'aggregateContent').mockResolvedValue(allPosts);

      const result = await contentAggregator.searchContent(query);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('post-1');
      expect(result[1].id).toBe('post-2');
    });
  });

  describe('event subscription', () => {
    it('should subscribe to chain events', () => {
      const callback = jest.fn();
      
      contentAggregator.subscribeToChainEvents(ChainId.ETHEREUM, callback);
      
      expect(mockLogger.info).toHaveBeenCalledWith('Subscribed to events for chain 1');
    });

    it('should unsubscribe from chain events', () => {
      contentAggregator.unsubscribeFromChainEvents(ChainId.ETHEREUM);
      
      expect(mockLogger.info).toHaveBeenCalledWith('Unsubscribed from events for chain 1');
    });

    it('should warn when subscribing to uninitialized chain', () => {
      const callback = jest.fn();
      
      contentAggregator.subscribeToChainEvents(ChainId.SOLANA, callback); // Not in config
      
      expect(mockLogger.warn).toHaveBeenCalledWith('Chain 101 not initialized for event subscription');
    });
  });

  describe('configuration management', () => {
    it('should return supported chains', () => {
      const supportedChains = contentAggregator.getSupportedChains();
      
      expect(supportedChains).toHaveLength(3);
      expect(supportedChains.map(c => c.chainId)).toContain(ChainId.ETHEREUM);
      expect(supportedChains.map(c => c.chainId)).toContain(ChainId.POLYGON);
      expect(supportedChains.map(c => c.chainId)).toContain(ChainId.BSC);
    });

    it('should update chain configuration', async () => {
      const newConfig = {
        rpcUrl: 'https://new-ethereum-rpc.com',
        enabled: false
      };

      await contentAggregator.updateChainConfig(ChainId.ETHEREUM, newConfig);

      expect(mockCacheService.invalidateChainContent).toHaveBeenCalledWith(ChainId.ETHEREUM);
      expect(mockLogger.info).toHaveBeenCalledWith('Updated configuration for chain 1');
    });

    it('should throw error when updating non-existent chain', async () => {
      await expect(
        contentAggregator.updateChainConfig(ChainId.SOLANA, { enabled: false })
      ).rejects.toThrow('Chain 101 not found');
    });
  });

  describe('health status', () => {
    it('should return health status for all chains', async () => {
      // Mock successful health checks
      jest.spyOn(contentAggregator, 'getLatestPosts').mockResolvedValue([]);

      const healthStatus = await contentAggregator.getHealthStatus();

      expect(healthStatus).toHaveProperty(ChainId.ETHEREUM.toString());
      expect(healthStatus).toHaveProperty(ChainId.POLYGON.toString());
    });
  });

  describe('cleanup', () => {
    it('should cleanup all resources', async () => {
      await contentAggregator.cleanup();

      expect(mockCacheService.disconnect).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalledWith('Content aggregator cleaned up');
    });
  });
});