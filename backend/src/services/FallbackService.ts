import { EventEmitter } from 'events';
import { Logger } from '../utils/Logger';
import { ChainId } from '../types/errorHandling';

export interface FallbackConfig {
  enableCaching: boolean;
  cacheExpiryMs: number;
  maxCacheSize: number;
  fallbackChains: ChainId[];
  offlineModeEnabled: boolean;
}

export interface CachedData {
  key: string;
  data: any;
  timestamp: Date;
  expiresAt: Date;
  chainId?: ChainId;
}

export class FallbackService extends EventEmitter {
  private logger: Logger;
  private config: FallbackConfig;
  private cache: Map<string, CachedData> = new Map();
  private fallbackStrategies: Map<string, FallbackStrategy> = new Map();

  constructor(config: FallbackConfig) {
    super();
    this.config = config;
    this.logger = new Logger('FallbackService');
    this.initializeFallbackStrategies();
    this.startCacheCleanup();
  }

  // Register a fallback strategy for a specific operation
  registerFallbackStrategy(operationType: string, strategy: FallbackStrategy): void {
    this.fallbackStrategies.set(operationType, strategy);
    this.logger.info(`Registered fallback strategy for ${operationType}`);
  }

  // Execute operation with fallback support
  async executeWithFallback<T>(
    operationType: string,
    primaryOperation: () => Promise<T>,
    context?: any
  ): Promise<T> {
    try {
      // Try primary operation first
      const result = await primaryOperation();
      
      // Cache successful result if caching is enabled
      if (this.config.enableCaching && context?.cacheKey) {
        await this.cacheResult(context.cacheKey, result, context.chainId);
      }
      
      return result;
    } catch (error) {
      this.logger.warn(`Primary operation failed for ${operationType}`, error);
      
      // Try fallback strategy
      const strategy = this.fallbackStrategies.get(operationType);
      if (strategy) {
        return await strategy.execute(context, error);
      }
      
      // Try cached data as last resort
      if (this.config.enableCaching && context?.cacheKey) {
        const cachedResult = await this.getCachedResult<T>(context.cacheKey);
        if (cachedResult) {
          this.logger.info(`Using cached data for ${operationType}`);
          return cachedResult;
        }
      }
      
      throw error;
    }
  }

  // Cache operation result
  async cacheResult(key: string, data: any, chainId?: ChainId): Promise<void> {
    if (!this.config.enableCaching) return;

    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.config.cacheExpiryMs);
    
    const cachedData: CachedData = {
      key,
      data,
      timestamp: now,
      expiresAt,
      chainId
    };

    // Check cache size limit
    if (this.cache.size >= this.config.maxCacheSize) {
      this.evictOldestEntries();
    }

    this.cache.set(key, cachedData);
    this.logger.debug(`Cached result for key: ${key}`);
  }

  // Get cached result
  async getCachedResult<T>(key: string): Promise<T | null> {
    if (!this.config.enableCaching) return null;

    const cached = this.cache.get(key);
    if (!cached) return null;

    // Check if cache entry is expired
    if (new Date() > cached.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return cached.data as T;
  }

  // Get fallback chain for a given chain
  getFallbackChain(primaryChain: ChainId): ChainId | null {
    const fallbackChains = this.config.fallbackChains.filter(
      chain => chain !== primaryChain
    );
    
    return fallbackChains.length > 0 ? fallbackChains[0] : null;
  }

  // Check if offline mode is available
  isOfflineModeAvailable(): boolean {
    return this.config.offlineModeEnabled;
  }

  // Get offline data (cached data that doesn't require network)
  async getOfflineData(keys: string[]): Promise<Map<string, any>> {
    const offlineData = new Map<string, any>();
    
    for (const key of keys) {
      const cached = await this.getCachedResult(key);
      if (cached) {
        offlineData.set(key, cached);
      }
    }
    
    return offlineData;
  }

  // Clear cache for specific chain
  clearChainCache(chainId: ChainId): void {
    const keysToDelete: string[] = [];
    
    for (const [key, cached] of this.cache.entries()) {
      if (cached.chainId === chainId) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => this.cache.delete(key));
    this.logger.info(`Cleared cache for chain ${chainId}`);
  }

  // Get cache statistics
  getCacheStats(): {
    size: number;
    maxSize: number;
    hitRate: number;
    oldestEntry?: Date;
    newestEntry?: Date;
  } {
    const entries = Array.from(this.cache.values());
    const timestamps = entries.map(entry => entry.timestamp);
    
    return {
      size: this.cache.size,
      maxSize: this.config.maxCacheSize,
      hitRate: 0, // Would be calculated based on actual hit/miss tracking
      oldestEntry: timestamps.length > 0 ? new Date(Math.min(...timestamps.map(t => t.getTime()))) : undefined,
      newestEntry: timestamps.length > 0 ? new Date(Math.max(...timestamps.map(t => t.getTime()))) : undefined
    };
  }

  private initializeFallbackStrategies(): void {
    // Content aggregation fallback
    this.registerFallbackStrategy('content-aggregation', new ContentAggregationFallback(this));
    
    // Bridge operation fallback
    this.registerFallbackStrategy('bridge-operation', new BridgeOperationFallback(this));
    
    // Staking operation fallback
    this.registerFallbackStrategy('staking-operation', new StakingOperationFallback(this));
    
    // Marketplace operation fallback
    this.registerFallbackStrategy('marketplace-operation', new MarketplaceFallback(this));
  }

  private evictOldestEntries(): void {
    const entries = Array.from(this.cache.entries());
    entries.sort((a, b) => a[1].timestamp.getTime() - b[1].timestamp.getTime());
    
    // Remove oldest 10% of entries
    const toRemove = Math.ceil(entries.length * 0.1);
    for (let i = 0; i < toRemove; i++) {
      this.cache.delete(entries[i][0]);
    }
  }

  private startCacheCleanup(): void {
    setInterval(() => {
      const now = new Date();
      const keysToDelete: string[] = [];
      
      for (const [key, cached] of this.cache.entries()) {
        if (now > cached.expiresAt) {
          keysToDelete.push(key);
        }
      }
      
      keysToDelete.forEach(key => this.cache.delete(key));
      
      if (keysToDelete.length > 0) {
        this.logger.debug(`Cleaned up ${keysToDelete.length} expired cache entries`);
      }
    }, 60000); // Clean up every minute
  }
}

// Base fallback strategy interface
export interface FallbackStrategy {
  execute(context: any, error: any): Promise<any>;
}

// Content aggregation fallback strategy
class ContentAggregationFallback implements FallbackStrategy {
  constructor(private fallbackService: FallbackService) {}

  async execute(context: any, error: any): Promise<any> {
    // Try to get content from alternative chains
    const { chainId, limit, offset } = context;
    const fallbackChain = this.fallbackService.getFallbackChain(chainId);
    
    if (fallbackChain) {
      // Try to aggregate from fallback chain
      try {
        // This would call the actual content aggregation service
        return await this.aggregateFromChain(fallbackChain, limit, offset);
      } catch (fallbackError) {
        // If fallback also fails, try cached data
        const cacheKey = `content-${chainId}-${limit}-${offset}`;
        return await this.fallbackService.getCachedResult(cacheKey);
      }
    }
    
    // Return cached data if available
    const cacheKey = `content-${chainId}-${limit}-${offset}`;
    const cached = await this.fallbackService.getCachedResult(cacheKey);
    
    if (cached) {
      return {
        ...cached,
        isFromCache: true,
        cacheWarning: 'This data may be outdated due to network issues'
      };
    }
    
    throw new Error('No fallback available for content aggregation');
  }

  private async aggregateFromChain(chainId: ChainId, limit: number, offset: number): Promise<any> {
    // Implementation would call actual content aggregation service
    return {
      posts: [],
      total: 0,
      chainId,
      isFallback: true
    };
  }
}

// Bridge operation fallback strategy
class BridgeOperationFallback implements FallbackStrategy {
  constructor(private fallbackService: FallbackService) {}

  async execute(context: any, error: any): Promise<any> {
    const { fromChain, toChain, amount, token } = context;
    
    // Try alternative bridge protocols
    const alternativeBridges = ['chainlink-ccip', 'portal-bridge', 'wormhole'];
    
    for (const bridge of alternativeBridges) {
      try {
        return await this.executeBridgeOperation(bridge, fromChain, toChain, amount, token);
      } catch (bridgeError) {
        continue;
      }
    }
    
    // If all bridges fail, suggest manual bridge operation
    return {
      success: false,
      error: 'All bridge protocols unavailable',
      fallbackSuggestion: {
        type: 'manual-bridge',
        message: 'Please use the bridge interface directly on the respective chain',
        alternativeChains: this.fallbackService.config.fallbackChains
      }
    };
  }

  private async executeBridgeOperation(
    bridge: string, 
    fromChain: ChainId, 
    toChain: ChainId, 
    amount: string, 
    token: string
  ): Promise<any> {
    // Implementation would call actual bridge service
    throw new Error(`Bridge ${bridge} not available`);
  }
}

// Staking operation fallback strategy
class StakingOperationFallback implements FallbackStrategy {
  constructor(private fallbackService: FallbackService) {}

  async execute(context: any, error: any): Promise<any> {
    const { operation, chainId, poolId, amount } = context;
    
    // Try fallback chain if available
    const fallbackChain = this.fallbackService.getFallbackChain(chainId);
    
    if (fallbackChain) {
      try {
        return await this.executeStakingOnChain(operation, fallbackChain, poolId, amount);
      } catch (fallbackError) {
        // Continue to cached data fallback
      }
    }
    
    // Return cached staking data
    const cacheKey = `staking-${chainId}-${poolId}`;
    const cached = await this.fallbackService.getCachedResult(cacheKey);
    
    if (cached) {
      return {
        ...cached,
        isFromCache: true,
        warning: 'Staking data may be outdated. Please retry when network is available.'
      };
    }
    
    throw new Error('No fallback available for staking operation');
  }

  private async executeStakingOnChain(
    operation: string, 
    chainId: ChainId, 
    poolId: string, 
    amount: string
  ): Promise<any> {
    // Implementation would call actual staking service
    throw new Error(`Staking on chain ${chainId} not available`);
  }
}

// Marketplace fallback strategy
class MarketplaceFallback implements FallbackStrategy {
  constructor(private fallbackService: FallbackService) {}

  async execute(context: any, error: any): Promise<any> {
    const { operation, chainId, listingId } = context;
    
    // For marketplace operations, we primarily rely on cached data
    // since marketplace state is critical and shouldn't use fallback chains
    
    const cacheKey = `marketplace-${chainId}-${operation}-${listingId || 'all'}`;
    const cached = await this.fallbackService.getCachedResult(cacheKey);
    
    if (cached) {
      return {
        ...cached,
        isFromCache: true,
        warning: 'Marketplace data may be outdated. Transactions are disabled until network recovery.'
      };
    }
    
    // Return empty marketplace state with warning
    return {
      listings: [],
      total: 0,
      isOffline: true,
      message: 'Marketplace is temporarily unavailable. Please try again later.'
    };
  }
}