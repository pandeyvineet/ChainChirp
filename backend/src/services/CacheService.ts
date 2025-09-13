import Redis from 'ioredis';
import { Logger } from 'winston';
import { UnifiedPost, ChainId } from '../types/content';

export interface ICacheService {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: any, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  flushPattern(pattern: string): Promise<void>;
  getMultiple<T>(keys: string[]): Promise<(T | null)[]>;
  setMultiple(keyValuePairs: Array<{ key: string; value: any; ttl?: number }>): Promise<void>;
}

export class CacheService implements ICacheService {
  private redis: Redis;
  private logger: Logger;
  private readonly DEFAULT_TTL = 300; // 5 minutes
  private readonly POST_TTL = 3600; // 1 hour
  private readonly USER_CONTENT_TTL = 600; // 10 minutes
  private readonly SEARCH_TTL = 180; // 3 minutes

  constructor(redisConfig: any, logger: Logger) {
    this.logger = logger;
    this.redis = new Redis({
      host: redisConfig.host || 'localhost',
      port: redisConfig.port || 6379,
      password: redisConfig.password,
      db: redisConfig.db || 0,
      maxRetriesPerRequest: 3,
      lazyConnect: true
    });

    this.redis.on('connect', () => {
      this.logger.info('Connected to Redis');
    });

    this.redis.on('error', (error) => {
      this.logger.error('Redis connection error:', error);
    });
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.redis.get(key);
      if (value === null) {
        return null;
      }
      return JSON.parse(value) as T;
    } catch (error) {
      this.logger.error(`Error getting cache key ${key}:`, error);
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      const ttl = ttlSeconds || this.DEFAULT_TTL;
      await this.redis.setex(key, ttl, serialized);
    } catch (error) {
      this.logger.error(`Error setting cache key ${key}:`, error);
      throw error;
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.redis.del(key);
    } catch (error) {
      this.logger.error(`Error deleting cache key ${key}:`, error);
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error(`Error checking cache key existence ${key}:`, error);
      return false;
    }
  }

  async flushPattern(pattern: string): Promise<void> {
    try {
      const keys = await this.redis.keys(pattern);
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } catch (error) {
      this.logger.error(`Error flushing cache pattern ${pattern}:`, error);
      throw error;
    }
  }

  async getMultiple<T>(keys: string[]): Promise<(T | null)[]> {
    try {
      if (keys.length === 0) {
        return [];
      }
      
      const values = await this.redis.mget(...keys);
      return values.map(value => {
        if (value === null) {
          return null;
        }
        try {
          return JSON.parse(value) as T;
        } catch {
          return null;
        }
      });
    } catch (error) {
      this.logger.error('Error getting multiple cache keys:', error);
      return keys.map(() => null);
    }
  }

  async setMultiple(keyValuePairs: Array<{ key: string; value: any; ttl?: number }>): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();
      
      for (const { key, value, ttl } of keyValuePairs) {
        const serialized = JSON.stringify(value);
        const expiry = ttl || this.DEFAULT_TTL;
        pipeline.setex(key, expiry, serialized);
      }
      
      await pipeline.exec();
    } catch (error) {
      this.logger.error('Error setting multiple cache keys:', error);
      throw error;
    }
  }

  // Specialized methods for content aggregation

  async cachePost(post: UnifiedPost): Promise<void> {
    const key = this.getPostCacheKey(post.chainId, post.id);
    await this.set(key, post, this.POST_TTL);
  }

  async getCachedPost(chainId: ChainId, postId: string): Promise<UnifiedPost | null> {
    const key = this.getPostCacheKey(chainId, postId);
    return await this.get<UnifiedPost>(key);
  }

  async cacheUserContent(userAddress: string, chainIds: ChainId[], posts: UnifiedPost[]): Promise<void> {
    const key = this.getUserContentCacheKey(userAddress, chainIds);
    await this.set(key, posts, this.USER_CONTENT_TTL);
  }

  async getCachedUserContent(userAddress: string, chainIds: ChainId[]): Promise<UnifiedPost[] | null> {
    const key = this.getUserContentCacheKey(userAddress, chainIds);
    return await this.get<UnifiedPost[]>(key);
  }

  async cacheSearchResults(queryHash: string, results: UnifiedPost[]): Promise<void> {
    const key = this.getSearchCacheKey(queryHash);
    await this.set(key, results, this.SEARCH_TTL);
  }

  async getCachedSearchResults(queryHash: string): Promise<UnifiedPost[] | null> {
    const key = this.getSearchCacheKey(queryHash);
    return await this.get<UnifiedPost[]>(key);
  }

  async cacheLatestPosts(chainId: ChainId, posts: UnifiedPost[]): Promise<void> {
    const key = this.getLatestPostsCacheKey(chainId);
    await this.set(key, posts, this.POST_TTL);
  }

  async getCachedLatestPosts(chainId: ChainId): Promise<UnifiedPost[] | null> {
    const key = this.getLatestPostsCacheKey(chainId);
    return await this.get<UnifiedPost[]>(key);
  }

  async invalidateUserContent(userAddress: string): Promise<void> {
    const pattern = `user_content:${userAddress}:*`;
    await this.flushPattern(pattern);
  }

  async invalidateChainContent(chainId: ChainId): Promise<void> {
    const patterns = [
      `post:${chainId}:*`,
      `latest_posts:${chainId}`,
      `user_content:*:*${chainId}*`
    ];
    
    for (const pattern of patterns) {
      await this.flushPattern(pattern);
    }
  }

  // Private helper methods for cache key generation

  private getPostCacheKey(chainId: ChainId, postId: string): string {
    return `post:${chainId}:${postId}`;
  }

  private getUserContentCacheKey(userAddress: string, chainIds: ChainId[]): string {
    const chainIdStr = chainIds.sort().join(',');
    return `user_content:${userAddress}:${chainIdStr}`;
  }

  private getSearchCacheKey(queryHash: string): string {
    return `search:${queryHash}`;
  }

  private getLatestPostsCacheKey(chainId: ChainId): string {
    return `latest_posts:${chainId}`;
  }

  async disconnect(): Promise<void> {
    try {
      await this.redis.quit();
      this.logger.info('Disconnected from Redis');
    } catch (error) {
      this.logger.error('Error disconnecting from Redis:', error);
    }
  }
}