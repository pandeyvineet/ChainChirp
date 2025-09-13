import { ContentAggregator } from '../services/ContentAggregator';
import { CacheService } from '../services/CacheService';
import { DEFAULT_CHAIN_CONFIGS, REDIS_CONFIG } from '../config/chains';
import { Logger } from 'winston';
import { ChainConfig } from '../types/content';

export class ContentAggregatorFactory {
  private static instance: ContentAggregator | null = null;
  private static cacheService: CacheService | null = null;

  static async create(
    logger: Logger,
    chainConfigs?: ChainConfig[]
  ): Promise<ContentAggregator> {
    if (this.instance) {
      return this.instance;
    }

    try {
      // Create cache service if not exists
      if (!this.cacheService) {
        this.cacheService = new CacheService(REDIS_CONFIG, logger);
      }

      // Use provided configs or defaults
      const configs = chainConfigs || DEFAULT_CHAIN_CONFIGS;

      // Filter enabled chains
      const enabledConfigs = configs.filter(config => config.enabled);
      
      if (enabledConfigs.length === 0) {
        throw new Error('No enabled chains found in configuration');
      }

      logger.info(`Creating ContentAggregator with ${enabledConfigs.length} enabled chains`);

      // Create and initialize the aggregator
      this.instance = new ContentAggregator(enabledConfigs, this.cacheService, logger);

      // Start event listeners
      await this.instance.startEventListeners();

      logger.info('ContentAggregator created and initialized successfully');

      return this.instance;
    } catch (error) {
      logger.error('Failed to create ContentAggregator:', error);
      throw error;
    }
  }

  static async getInstance(logger?: Logger): Promise<ContentAggregator | null> {
    if (!this.instance && logger) {
      return await this.create(logger);
    }
    return this.instance;
  }

  static async destroy(): Promise<void> {
    if (this.instance) {
      await this.instance.cleanup();
      this.instance = null;
    }

    if (this.cacheService) {
      await this.cacheService.disconnect();
      this.cacheService = null;
    }
  }

  static isInitialized(): boolean {
    return this.instance !== null;
  }

  static async healthCheck(): Promise<boolean> {
    if (!this.instance) {
      return false;
    }

    try {
      const healthStatus = await this.instance.getHealthStatus();
      const healthyChains = Object.values(healthStatus).filter(status => status);
      
      // Consider healthy if at least one chain is working
      return healthyChains.length > 0;
    } catch (error) {
      return false;
    }
  }

  static getCacheService(): CacheService | null {
    return this.cacheService;
  }
}