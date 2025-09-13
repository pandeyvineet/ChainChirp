import { CacheService } from '../../services/CacheService';
import { ChainId, UnifiedPost, PostType } from '../../types/content';
import { Logger } from 'winston';
import Redis from 'ioredis';

// Mock Redis
jest.mock('ioredis');

describe('CacheService', () => {
  let cacheService: CacheService;
  let mockRedis: jest.Mocked<Redis>;
  let mockLogger: jest.Mocked<Logger>;

  beforeEach(() => {
    // Setup mock logger
    mockLogger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn()
    } as any;

    // Setup mock Redis
    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
      setex: jest.fn(),
      del: jest.fn(),
      exists: jest.fn(),
      keys: jest.fn(),
      mget: jest.fn(),
      pipeline: jest.fn(),
      quit: jest.fn(),
      on: jest.fn()
    } as any;

    // Mock pipeline
    const mockPipeline = {
      setex: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([])
    };
    mockRedis.pipeline.mockReturnValue(mockPipeline as any);

    (Redis as jest.MockedClass<typeof Redis>).mockImplementation(() => mockRedis);

    const redisConfig = {
      host: 'localhost',
      port: 6379,
      db: 0
    };

    cacheService = new CacheService(redisConfig, mockLogger);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('basic cache operations', () => {
    it('should get cached value', async () => {
      const testData = { test: 'value' };
      mockRedis.get.mockResolvedValue(JSON.stringify(testData));

      const result = await cacheService.get('test-key');

      expect(result).toEqual(testData);
      expect(mockRedis.get).toHaveBeenCalledWith('test-key');
    });

    it('should return null for non-existent key', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await cacheService.get('non-existent');

      expect(result).toBeNull();
    });

    it('should handle JSON parse errors gracefully', async () => {
      mockRedis.get.mockResolvedValue('invalid-json');

      const result = await cacheService.get('invalid-key');

      expect(result).toBeNull();
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it('should set cached value with TTL', async () => {
      const testData = { test: 'value' };
      const ttl = 600;

      await cacheService.set('test-key', testData, ttl);

      expect(mockRedis.setex).toHaveBeenCalledWith('test-key', ttl, JSON.stringify(testData));
    });

    it('should set cached value with default TTL', async () => {
      const testData = { test: 'value' };

      await cacheService.set('test-key', testData);

      expect(mockRedis.setex).toHaveBeenCalledWith('test-key', 300, JSON.stringify(testData));
    });

    it('should delete cached value', async () => {
      await cacheService.del('test-key');

      expect(mockRedis.del).toHaveBeenCalledWith('test-key');
    });

    it('should check if key exists', async () => {
      mockRedis.exists.mockResolvedValue(1);

      const result = await cacheService.exists('test-key');

      expect(result).toBe(true);
      expect(mockRedis.exists).toHaveBeenCalledWith('test-key');
    });

    it('should return false for non-existent key check', async () => {
      mockRedis.exists.mockResolvedValue(0);

      const result = await cacheService.exists('non-existent');

      expect(result).toBe(false);
    });

    it('should flush pattern', async () => {
      const keys = ['key1', 'key2', 'key3'];
      mockRedis.keys.mockResolvedValue(keys);

      await cacheService.flushPattern('test:*');

      expect(mockRedis.keys).toHaveBeenCalledWith('test:*');
      expect(mockRedis.del).toHaveBeenCalledWith(...keys);
    });

    it('should handle empty pattern flush', async () => {
      mockRedis.keys.mockResolvedValue([]);

      await cacheService.flushPattern('empty:*');

      expect(mockRedis.keys).toHaveBeenCalledWith('empty:*');
      expect(mockRedis.del).not.toHaveBeenCalled();
    });
  });

  describe('multiple operations', () => {
    it('should get multiple values', async () => {
      const keys = ['key1', 'key2', 'key3'];
      const values = ['{"data": 1}', '{"data": 2}', null];
      mockRedis.mget.mockResolvedValue(values);

      const result = await cacheService.getMultiple(keys);

      expect(result).toEqual([{ data: 1 }, { data: 2 }, null]);
      expect(mockRedis.mget).toHaveBeenCalledWith(...keys);
    });

    it('should handle empty keys array', async () => {
      const result = await cacheService.getMultiple([]);

      expect(result).toEqual([]);
      expect(mockRedis.mget).not.toHaveBeenCalled();
    });

    it('should set multiple values', async () => {
      const keyValuePairs = [
        { key: 'key1', value: { data: 1 }, ttl: 300 },
        { key: 'key2', value: { data: 2 } },
        { key: 'key3', value: { data: 3 }, ttl: 600 }
      ];

      const mockPipeline = {
        setex: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([])
      };
      mockRedis.pipeline.mockReturnValue(mockPipeline as any);

      await cacheService.setMultiple(keyValuePairs);

      expect(mockPipeline.setex).toHaveBeenCalledTimes(3);
      expect(mockPipeline.setex).toHaveBeenCalledWith('key1', 300, '{"data":1}');
      expect(mockPipeline.setex).toHaveBeenCalledWith('key2', 300, '{"data":2}');
      expect(mockPipeline.setex).toHaveBeenCalledWith('key3', 600, '{"data":3}');
      expect(mockPipeline.exec).toHaveBeenCalled();
    });
  });

  describe('specialized content caching', () => {
    const mockPost: UnifiedPost = {
      id: 'test-post-1',
      chainId: ChainId.ETHEREUM,
      contractAddress: '0x1234567890123456789012345678901234567890',
      tokenId: '1',
      author: {
        address: '0xuser1',
        username: 'testuser'
      },
      content: {
        hash: 'QmTestHash',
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
    };

    it('should cache and retrieve post', async () => {
      await cacheService.cachePost(mockPost);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        'post:1:test-post-1',
        3600,
        JSON.stringify(mockPost)
      );
    });

    it('should get cached post', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockPost));

      const result = await cacheService.getCachedPost(ChainId.ETHEREUM, 'test-post-1');

      expect(result).toEqual(mockPost);
      expect(mockRedis.get).toHaveBeenCalledWith('post:1:test-post-1');
    });

    it('should cache and retrieve user content', async () => {
      const userAddress = '0xuser1';
      const chainIds = [ChainId.ETHEREUM, ChainId.POLYGON];
      const posts = [mockPost];

      await cacheService.cacheUserContent(userAddress, chainIds, posts);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        'user_content:0xuser1:1,137',
        600,
        JSON.stringify(posts)
      );
    });

    it('should get cached user content', async () => {
      const userAddress = '0xuser1';
      const chainIds = [ChainId.ETHEREUM, ChainId.POLYGON];
      const posts = [mockPost];
      
      mockRedis.get.mockResolvedValue(JSON.stringify(posts));

      const result = await cacheService.getCachedUserContent(userAddress, chainIds);

      expect(result).toEqual(posts);
      expect(mockRedis.get).toHaveBeenCalledWith('user_content:0xuser1:1,137');
    });

    it('should cache and retrieve search results', async () => {
      const queryHash = 'abc123';
      const results = [mockPost];

      await cacheService.cacheSearchResults(queryHash, results);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        'search:abc123',
        180,
        JSON.stringify(results)
      );
    });

    it('should get cached search results', async () => {
      const queryHash = 'abc123';
      const results = [mockPost];
      
      mockRedis.get.mockResolvedValue(JSON.stringify(results));

      const result = await cacheService.getCachedSearchResults(queryHash);

      expect(result).toEqual(results);
      expect(mockRedis.get).toHaveBeenCalledWith('search:abc123');
    });

    it('should cache and retrieve latest posts', async () => {
      const posts = [mockPost];

      await cacheService.cacheLatestPosts(ChainId.ETHEREUM, posts);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        'latest_posts:1',
        3600,
        JSON.stringify(posts)
      );
    });

    it('should get cached latest posts', async () => {
      const posts = [mockPost];
      
      mockRedis.get.mockResolvedValue(JSON.stringify(posts));

      const result = await cacheService.getCachedLatestPosts(ChainId.ETHEREUM);

      expect(result).toEqual(posts);
      expect(mockRedis.get).toHaveBeenCalledWith('latest_posts:1');
    });
  });

  describe('cache invalidation', () => {
    it('should invalidate user content', async () => {
      const userAddress = '0xuser1';
      const keys = ['user_content:0xuser1:1', 'user_content:0xuser1:137'];
      
      mockRedis.keys.mockResolvedValue(keys);

      await cacheService.invalidateUserContent(userAddress);

      expect(mockRedis.keys).toHaveBeenCalledWith('user_content:0xuser1:*');
      expect(mockRedis.del).toHaveBeenCalledWith(...keys);
    });

    it('should invalidate chain content', async () => {
      const chainId = ChainId.ETHEREUM;
      
      // Mock multiple calls to keys for different patterns
      mockRedis.keys
        .mockResolvedValueOnce(['post:1:1', 'post:1:2'])
        .mockResolvedValueOnce(['latest_posts:1'])
        .mockResolvedValueOnce(['user_content:user1:1,137']);

      await cacheService.invalidateChainContent(chainId);

      expect(mockRedis.keys).toHaveBeenCalledTimes(3);
      expect(mockRedis.del).toHaveBeenCalledTimes(3);
    });
  });

  describe('error handling', () => {
    it('should handle Redis connection errors gracefully', async () => {
      mockRedis.get.mockRejectedValue(new Error('Connection failed'));

      const result = await cacheService.get('test-key');

      expect(result).toBeNull();
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error getting cache key test-key:',
        expect.any(Error)
      );
    });

    it('should handle set errors', async () => {
      mockRedis.setex.mockRejectedValue(new Error('Set failed'));

      await expect(cacheService.set('test-key', { data: 'test' }))
        .rejects.toThrow('Set failed');
      
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error setting cache key test-key:',
        expect.any(Error)
      );
    });

    it('should handle exists check errors gracefully', async () => {
      mockRedis.exists.mockRejectedValue(new Error('Exists check failed'));

      const result = await cacheService.exists('test-key');

      expect(result).toBe(false);
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error checking cache key existence test-key:',
        expect.any(Error)
      );
    });
  });

  describe('cleanup', () => {
    it('should disconnect from Redis', async () => {
      await cacheService.disconnect();

      expect(mockRedis.quit).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalledWith('Disconnected from Redis');
    });

    it('should handle disconnect errors', async () => {
      mockRedis.quit.mockRejectedValue(new Error('Disconnect failed'));

      await cacheService.disconnect();

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error disconnecting from Redis:',
        expect.any(Error)
      );
    });
  });
});