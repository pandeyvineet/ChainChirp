import { ContentAggregatorFactory } from '../factories/ContentAggregatorFactory';
import { ChainId, SearchQuery, PostType } from '../types/content';
import winston from 'winston';

// Example usage of the ContentAggregator service
export class ContentAggregatorExample {
  private logger: winston.Logger;

  constructor() {
    // Setup logger
    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        })
      ]
    });
  }

  async runExamples(): Promise<void> {
    try {
      this.logger.info('Starting ContentAggregator examples...');

      // Create the content aggregator
      const aggregator = await ContentAggregatorFactory.create(this.logger);

      // Example 1: Aggregate content from all enabled chains
      this.logger.info('Example 1: Aggregating content from all chains');
      const allContent = await aggregator.aggregateContent([
        ChainId.ETHEREUM,
        ChainId.BSC,
        ChainId.POLYGON,
        ChainId.SOLANA
      ]);
      this.logger.info(`Found ${allContent.length} posts across all chains`);

      // Example 2: Get content for a specific user
      this.logger.info('Example 2: Getting user-specific content');
      const userAddress = '0x1234567890123456789012345678901234567890';
      const userContent = await aggregator.getContentByUser(userAddress, [
        ChainId.ETHEREUM,
        ChainId.POLYGON
      ]);
      this.logger.info(`Found ${userContent.length} posts for user ${userAddress}`);

      // Example 3: Search content with filters
      this.logger.info('Example 3: Searching content with filters');
      const searchQuery: SearchQuery = {
        postType: PostType.IMAGE,
        chainIds: [ChainId.ETHEREUM, ChainId.POLYGON],
        limit: 20,
        offset: 0
      };
      const searchResults = await aggregator.searchContent(searchQuery);
      this.logger.info(`Found ${searchResults.length} image posts`);

      // Example 4: Get latest posts from a specific chain
      this.logger.info('Example 4: Getting latest posts from Ethereum');
      const ethereumPosts = await aggregator.getLatestPosts(ChainId.ETHEREUM, 10);
      this.logger.info(`Found ${ethereumPosts.length} latest posts from Ethereum`);

      // Example 5: Check health status
      this.logger.info('Example 5: Checking health status');
      const healthStatus = await aggregator.getHealthStatus();
      this.logger.info('Chain health status:', healthStatus);

      // Example 6: Subscribe to real-time events
      this.logger.info('Example 6: Subscribing to real-time events');
      aggregator.subscribeToChainEvents(ChainId.ETHEREUM, (event) => {
        this.logger.info('Received event from Ethereum:', {
          type: event.eventType,
          blockNumber: event.blockNumber,
          transactionHash: event.transactionHash
        });
      });

      // Example 7: Advanced search with date range
      this.logger.info('Example 7: Advanced search with date range');
      const advancedSearchQuery: SearchQuery = {
        text: 'blockchain',
        fromDate: new Date('2024-01-01'),
        toDate: new Date('2024-12-31'),
        chainIds: [ChainId.ETHEREUM, ChainId.POLYGON],
        limit: 50
      };
      const advancedResults = await aggregator.searchContent(advancedSearchQuery);
      this.logger.info(`Found ${advancedResults.length} posts matching advanced search`);

      // Example 8: Get supported chains
      this.logger.info('Example 8: Getting supported chains');
      const supportedChains = aggregator.getSupportedChains();
      this.logger.info('Supported chains:', supportedChains.map(c => ({
        chainId: c.chainId,
        name: c.name,
        enabled: c.enabled
      })));

      this.logger.info('All examples completed successfully!');

    } catch (error) {
      this.logger.error('Error running examples:', error);
      throw error;
    }
  }

  async demonstrateErrorHandling(): Promise<void> {
    try {
      this.logger.info('Demonstrating error handling...');

      const aggregator = await ContentAggregatorFactory.create(this.logger);

      // Example: Handle network errors gracefully
      try {
        // This might fail due to network issues
        const content = await aggregator.aggregateContent([ChainId.ETHEREUM]);
        this.logger.info(`Successfully aggregated ${content.length} posts despite potential network issues`);
      } catch (error) {
        this.logger.warn('Network error handled gracefully:', error);
      }

      // Example: Handle invalid user addresses
      try {
        const invalidUserContent = await aggregator.getContentByUser('invalid-address', [ChainId.ETHEREUM]);
        this.logger.info(`Handled invalid user address, got ${invalidUserContent.length} results`);
      } catch (error) {
        this.logger.warn('Invalid user address handled:', error);
      }

      // Example: Handle empty search results
      const emptySearchQuery: SearchQuery = {
        text: 'nonexistent-content-12345',
        limit: 10
      };
      const emptyResults = await aggregator.searchContent(emptySearchQuery);
      this.logger.info(`Empty search handled gracefully, got ${emptyResults.length} results`);

    } catch (error) {
      this.logger.error('Error in error handling demonstration:', error);
    }
  }

  async demonstratePerformance(): Promise<void> {
    try {
      this.logger.info('Demonstrating performance features...');

      const aggregator = await ContentAggregatorFactory.create(this.logger);

      // Example: Concurrent chain aggregation
      const startTime = Date.now();
      
      const concurrentPromises = [
        aggregator.getLatestPosts(ChainId.ETHEREUM, 20),
        aggregator.getLatestPosts(ChainId.POLYGON, 20),
        aggregator.getLatestPosts(ChainId.BSC, 20)
      ];

      const results = await Promise.allSettled(concurrentPromises);
      const endTime = Date.now();

      const successfulResults = results.filter(r => r.status === 'fulfilled');
      const totalPosts = successfulResults.reduce((sum, result) => {
        return sum + (result.status === 'fulfilled' ? result.value.length : 0);
      }, 0);

      this.logger.info(`Concurrent aggregation completed in ${endTime - startTime}ms`);
      this.logger.info(`Successfully fetched ${totalPosts} posts from ${successfulResults.length} chains`);

      // Example: Cache performance
      const cacheStartTime = Date.now();
      
      // First call - should hit the blockchain
      await aggregator.getLatestPosts(ChainId.ETHEREUM, 10);
      const firstCallTime = Date.now() - cacheStartTime;

      // Second call - should hit the cache
      const secondCallStart = Date.now();
      await aggregator.getLatestPosts(ChainId.ETHEREUM, 10);
      const secondCallTime = Date.now() - secondCallStart;

      this.logger.info(`First call (blockchain): ${firstCallTime}ms`);
      this.logger.info(`Second call (cache): ${secondCallTime}ms`);
      this.logger.info(`Cache speedup: ${Math.round(firstCallTime / secondCallTime)}x faster`);

    } catch (error) {
      this.logger.error('Error in performance demonstration:', error);
    }
  }

  async cleanup(): Promise<void> {
    try {
      await ContentAggregatorFactory.destroy();
      this.logger.info('ContentAggregator cleaned up successfully');
    } catch (error) {
      this.logger.error('Error during cleanup:', error);
    }
  }
}

// Run examples if this file is executed directly
if (require.main === module) {
  const example = new ContentAggregatorExample();
  
  example.runExamples()
    .then(() => example.demonstrateErrorHandling())
    .then(() => example.demonstratePerformance())
    .then(() => example.cleanup())
    .catch((error) => {
      console.error('Example execution failed:', error);
      process.exit(1);
    });
}