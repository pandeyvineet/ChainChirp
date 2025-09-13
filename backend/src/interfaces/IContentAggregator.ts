import { ChainId, UnifiedPost, ChainEvent, EventCallback, SearchQuery, ChainConfig } from '../types/content';

export interface IContentAggregator {
  /**
   * Aggregate content from multiple blockchain networks
   */
  aggregateContent(chains: ChainId[]): Promise<UnifiedPost[]>;

  /**
   * Subscribe to real-time events from a specific chain
   */
  subscribeToChainEvents(chainId: ChainId, callback: EventCallback): void;

  /**
   * Unsubscribe from chain events
   */
  unsubscribeFromChainEvents(chainId: ChainId): void;

  /**
   * Get content by user address across multiple chains
   */
  getContentByUser(userAddress: string, chains: ChainId[]): Promise<UnifiedPost[]>;

  /**
   * Search content across all supported chains
   */
  searchContent(query: SearchQuery): Promise<UnifiedPost[]>;

  /**
   * Get latest posts from a specific chain
   */
  getLatestPosts(chainId: ChainId, limit?: number): Promise<UnifiedPost[]>;

  /**
   * Get post by ID from a specific chain
   */
  getPostById(chainId: ChainId, postId: string): Promise<UnifiedPost | null>;

  /**
   * Start event listeners for all enabled chains
   */
  startEventListeners(): Promise<void>;

  /**
   * Stop all event listeners
   */
  stopEventListeners(): Promise<void>;

  /**
   * Get supported chain configurations
   */
  getSupportedChains(): ChainConfig[];

  /**
   * Update chain configuration
   */
  updateChainConfig(chainId: ChainId, config: Partial<ChainConfig>): Promise<void>;

  /**
   * Get aggregation health status
   */
  getHealthStatus(): Promise<Record<ChainId, boolean>>;
}