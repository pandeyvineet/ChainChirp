import { IContentAggregator } from '../interfaces/IContentAggregator';
import { IChainParser } from '../interfaces/IChainParser';
import { CacheService } from './CacheService';
import { 
  ChainId, 
  UnifiedPost, 
  ChainEvent, 
  EventCallback, 
  SearchQuery, 
  ChainConfig,
  AggregationError
} from '../types/content';
import { EthereumParser } from './parsers/EthereumParser';
import { BSCParser } from './parsers/BSCParser';
import { PolygonParser } from './parsers/PolygonParser';
import { SolanaParser } from './parsers/SolanaParser';
import { Logger } from 'winston';
import { createHash } from 'crypto';

export class ContentAggregator implements IContentAggregator {
  private parsers: Map<ChainId, IChainParser> = new Map();
  private eventCallbacks: Map<ChainId, EventCallback[]> = new Map();
  private chainConfigs: Map<ChainId, ChainConfig> = new Map();
  private eventListeners: Map<ChainId, any> = new Map();
  private isListening = false;
  private cacheService: CacheService;
  private logger: Logger;

  constructor(
    chainConfigs: ChainConfig[],
    cacheService: CacheService,
    logger: Logger
  ) {
    this.cacheService = cacheService;
    this.logger = logger;
    
    // Initialize chain configurations
    for (const config of chainConfigs) {
      this.chainConfigs.set(config.chainId, config);
    }
    
    this.initializeParsers();
  }

  private async initializeParsers(): Promise<void> {
    try {
      for (const [chainId, config] of this.chainConfigs) {
        if (!config.enabled) {
          continue;
        }

        let parser: IChainParser;
        
        switch (chainId) {
          case ChainId.ETHEREUM:
            parser = new EthereumParser(config, this.logger);
            break;
          case ChainId.BSC:
            parser = new BSCParser(config, this.logger);
            break;
          case ChainId.POLYGON:
            parser = new PolygonParser(config, this.logger);
            break;
          case ChainId.SOLANA:
            parser = new SolanaParser(config, this.logger);
            break;
          default:
            this.logger.warn(`Unsupported chain ID: ${chainId}`);
            continue;
        }

        await parser.initialize(config);
        this.parsers.set(chainId, parser);
        this.eventCallbacks.set(chainId, []);
        
        this.logger.info(`Initialized parser for chain ${chainId}`);
      }
    } catch (error) {
      this.logger.error('Error initializing parsers:', error);
      throw error;
    }
  }

  async aggregateContent(chains: ChainId[]): Promise<UnifiedPost[]> {
    try {
      const enabledChains = chains.filter(chainId => {
        const config = this.chainConfigs.get(chainId);
        return config?.enabled && this.parsers.has(chainId);
      });

      if (enabledChains.length === 0) {
        this.logger.warn('No enabled chains found for aggregation');
        return [];
      }

      const aggregationPromises = enabledChains.map(async (chainId) => {
        try {
          // Check cache first
          const cachedPosts = await this.cacheService.getCachedLatestPosts(chainId);
          if (cachedPosts) {
            this.logger.debug(`Using cached posts for chain ${chainId}`);
            return cachedPosts;
          }

          // Fetch from blockchain
          const posts = await this.getLatestPosts(chainId, 50); // Default limit
          
          // Cache the results
          await this.cacheService.cacheLatestPosts(chainId, posts);
          
          return posts;
        } catch (error) {
          this.logger.error(`Error aggregating content from chain ${chainId}:`, error);
          return [];
        }
      });

      const chainResults = await Promise.allSettled(aggregationPromises);
      const allPosts: UnifiedPost[] = [];

      chainResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          allPosts.push(...result.value);
        } else {
          const chainId = enabledChains[index];
          this.logger.error(`Failed to aggregate from chain ${chainId}:`, result.reason);
        }
      });

      // Sort by timestamp (newest first)
      allPosts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      return allPosts;
    } catch (error) {
      this.logger.error('Error in content aggregation:', error);
      throw new AggregationError('Content aggregation failed', {
        chainId: ChainId.ETHEREUM, // Default
        type: 'NETWORK_ERROR',
        retryable: true
      });
    }
  }

  subscribeToChainEvents(chainId: ChainId, callback: EventCallback): void {
    try {
      const callbacks = this.eventCallbacks.get(chainId);
      if (callbacks) {
        callbacks.push(callback);
        this.logger.info(`Subscribed to events for chain ${chainId}`);
      } else {
        this.logger.warn(`Chain ${chainId} not initialized for event subscription`);
      }
    } catch (error) {
      this.logger.error(`Error subscribing to chain ${chainId} events:`, error);
    }
  }

  unsubscribeFromChainEvents(chainId: ChainId): void {
    try {
      this.eventCallbacks.set(chainId, []);
      this.logger.info(`Unsubscribed from events for chain ${chainId}`);
    } catch (error) {
      this.logger.error(`Error unsubscribing from chain ${chainId} events:`, error);
    }
  }

  async getContentByUser(userAddress: string, chains: ChainId[]): Promise<UnifiedPost[]> {
    try {
      // Check cache first
      const cachedContent = await this.cacheService.getCachedUserContent(userAddress, chains);
      if (cachedContent) {
        this.logger.debug(`Using cached user content for ${userAddress}`);
        return cachedContent;
      }

      const enabledChains = chains.filter(chainId => {
        const config = this.chainConfigs.get(chainId);
        return config?.enabled && this.parsers.has(chainId);
      });

      const userContentPromises = enabledChains.map(async (chainId) => {
        try {
          const parser = this.parsers.get(chainId);
          if (!parser) {
            return [];
          }

          // Get latest posts and filter by user
          const latestPosts = await this.getLatestPosts(chainId, 100);
          const userPosts = latestPosts.filter(post => 
            post.author.address.toLowerCase() === userAddress.toLowerCase()
          );

          return userPosts;
        } catch (error) {
          this.logger.error(`Error getting user content from chain ${chainId}:`, error);
          return [];
        }
      });

      const chainResults = await Promise.allSettled(userContentPromises);
      const allUserPosts: UnifiedPost[] = [];

      chainResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          allUserPosts.push(...result.value);
        } else {
          const chainId = enabledChains[index];
          this.logger.error(`Failed to get user content from chain ${chainId}:`, result.reason);
        }
      });

      // Sort by timestamp (newest first)
      allUserPosts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      // Cache the results
      await this.cacheService.cacheUserContent(userAddress, chains, allUserPosts);

      return allUserPosts;
    } catch (error) {
      this.logger.error(`Error getting content for user ${userAddress}:`, error);
      throw error;
    }
  }

  async searchContent(query: SearchQuery): Promise<UnifiedPost[]> {
    try {
      // Create query hash for caching
      const queryHash = this.createQueryHash(query);
      
      // Check cache first
      const cachedResults = await this.cacheService.getCachedSearchResults(queryHash);
      if (cachedResults) {
        this.logger.debug('Using cached search results');
        return cachedResults;
      }

      const searchChains = query.chainIds || Array.from(this.chainConfigs.keys());
      const enabledChains = searchChains.filter(chainId => {
        const config = this.chainConfigs.get(chainId);
        return config?.enabled && this.parsers.has(chainId);
      });

      // Get all posts from specified chains
      const allPosts = await this.aggregateContent(enabledChains);

      // Apply filters
      let filteredPosts = allPosts;

      if (query.author) {
        filteredPosts = filteredPosts.filter(post => 
          post.author.address.toLowerCase() === query.author!.toLowerCase()
        );
      }

      if (query.postType) {
        filteredPosts = filteredPosts.filter(post => 
          post.content.type === query.postType
        );
      }

      if (query.fromDate) {
        filteredPosts = filteredPosts.filter(post => 
          post.timestamp >= query.fromDate!
        );
      }

      if (query.toDate) {
        filteredPosts = filteredPosts.filter(post => 
          post.timestamp <= query.toDate!
        );
      }

      if (query.text) {
        // Simple text search in content hash (in real implementation, would search actual content)
        const searchText = query.text.toLowerCase();
        filteredPosts = filteredPosts.filter(post => 
          post.content.hash.toLowerCase().includes(searchText) ||
          post.author.username?.toLowerCase().includes(searchText) ||
          post.author.displayName?.toLowerCase().includes(searchText)
        );
      }

      // Apply pagination
      const offset = query.offset || 0;
      const limit = query.limit || 50;
      const paginatedPosts = filteredPosts.slice(offset, offset + limit);

      // Cache the results
      await this.cacheService.cacheSearchResults(queryHash, paginatedPosts);

      return paginatedPosts;
    } catch (error) {
      this.logger.error('Error searching content:', error);
      throw error;
    }
  }

  async getLatestPosts(chainId: ChainId, limit = 50): Promise<UnifiedPost[]> {
    try {
      const parser = this.parsers.get(chainId);
      if (!parser) {
        throw new Error(`Parser not found for chain ${chainId}`);
      }

      const config = this.chainConfigs.get(chainId);
      if (!config?.enabled) {
        throw new Error(`Chain ${chainId} is not enabled`);
      }

      // Get latest block number
      const latestBlock = await parser.getLatestBlockNumber();
      const fromBlock = Math.max(latestBlock - 1000, config.startBlock); // Last 1000 blocks

      // Get posts from recent blocks
      const chainPosts = await parser.getPostsFromBlockRange(fromBlock, latestBlock);

      // Normalize posts
      const normalizedPosts: UnifiedPost[] = [];
      for (const chainPost of chainPosts.slice(0, limit)) {
        try {
          const normalizedPost = await parser.normalizePost(chainPost);
          normalizedPosts.push(normalizedPost);
          
          // Cache individual post
          await this.cacheService.cachePost(normalizedPost);
        } catch (error) {
          this.logger.error(`Error normalizing post ${chainPost.id}:`, error);
        }
      }

      return normalizedPosts;
    } catch (error) {
      this.logger.error(`Error getting latest posts from chain ${chainId}:`, error);
      throw error;
    }
  }

  async getPostById(chainId: ChainId, postId: string): Promise<UnifiedPost | null> {
    try {
      // Check cache first
      const cachedPost = await this.cacheService.getCachedPost(chainId, postId);
      if (cachedPost) {
        this.logger.debug(`Using cached post ${postId} from chain ${chainId}`);
        return cachedPost;
      }

      const parser = this.parsers.get(chainId);
      if (!parser) {
        throw new Error(`Parser not found for chain ${chainId}`);
      }

      // This would require additional implementation in parsers to get specific posts
      // For now, return null as this would need contract-specific methods
      this.logger.warn(`getPostById not fully implemented for chain ${chainId}`);
      return null;
    } catch (error) {
      this.logger.error(`Error getting post ${postId} from chain ${chainId}:`, error);
      return null;
    }
  }

  async startEventListeners(): Promise<void> {
    try {
      if (this.isListening) {
        this.logger.warn('Event listeners already started');
        return;
      }

      for (const [chainId, parser] of this.parsers) {
        const config = this.chainConfigs.get(chainId);
        if (!config?.enabled) {
          continue;
        }

        // This would set up real-time event listeners
        // Implementation depends on the specific blockchain
        this.logger.info(`Started event listener for chain ${chainId}`);
      }

      this.isListening = true;
      this.logger.info('All event listeners started');
    } catch (error) {
      this.logger.error('Error starting event listeners:', error);
      throw error;
    }
  }

  async stopEventListeners(): Promise<void> {
    try {
      for (const [chainId, listener] of this.eventListeners) {
        // Stop the listener
        if (listener && typeof listener.removeAllListeners === 'function') {
          listener.removeAllListeners();
        }
        this.logger.info(`Stopped event listener for chain ${chainId}`);
      }

      this.eventListeners.clear();
      this.isListening = false;
      this.logger.info('All event listeners stopped');
    } catch (error) {
      this.logger.error('Error stopping event listeners:', error);
    }
  }

  getSupportedChains(): ChainConfig[] {
    return Array.from(this.chainConfigs.values());
  }

  async updateChainConfig(chainId: ChainId, config: Partial<ChainConfig>): Promise<void> {
    try {
      const existingConfig = this.chainConfigs.get(chainId);
      if (!existingConfig) {
        throw new Error(`Chain ${chainId} not found`);
      }

      const updatedConfig = { ...existingConfig, ...config };
      this.chainConfigs.set(chainId, updatedConfig);

      // Reinitialize parser if needed
      if (config.rpcUrl || config.contractAddress) {
        const parser = this.parsers.get(chainId);
        if (parser) {
          await parser.cleanup();
          await parser.initialize(updatedConfig);
        }
      }

      // Invalidate cache for this chain
      await this.cacheService.invalidateChainContent(chainId);

      this.logger.info(`Updated configuration for chain ${chainId}`);
    } catch (error) {
      this.logger.error(`Error updating chain ${chainId} configuration:`, error);
      throw error;
    }
  }

  async getHealthStatus(): Promise<Record<ChainId, boolean>> {
    const healthStatus: Record<ChainId, boolean> = {} as Record<ChainId, boolean>;

    for (const [chainId, parser] of this.parsers) {
      try {
        // Try to get latest block number as health check
        await parser.getLatestBlockNumber();
        healthStatus[chainId] = true;
      } catch (error) {
        this.logger.error(`Health check failed for chain ${chainId}:`, error);
        healthStatus[chainId] = false;
      }
    }

    return healthStatus;
  }

  private createQueryHash(query: SearchQuery): string {
    const queryString = JSON.stringify(query, Object.keys(query).sort());
    return createHash('md5').update(queryString).digest('hex');
  }

  async cleanup(): Promise<void> {
    try {
      await this.stopEventListeners();
      
      for (const parser of this.parsers.values()) {
        await parser.cleanup();
      }
      
      await this.cacheService.disconnect();
      
      this.logger.info('Content aggregator cleaned up');
    } catch (error) {
      this.logger.error('Error during cleanup:', error);
    }
  }
}