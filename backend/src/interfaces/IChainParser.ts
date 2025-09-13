import { ChainId, ChainPost, UnifiedPost, ChainEvent } from '../types/content';

export interface IChainParser {
  /**
   * Chain ID this parser handles
   */
  readonly chainId: ChainId;

  /**
   * Parse raw blockchain event into ChainPost
   */
  parsePostEvent(event: any): Promise<ChainPost | null>;

  /**
   * Parse engagement event
   */
  parseEngagementEvent(event: any): Promise<ChainEvent | null>;

  /**
   * Normalize ChainPost to UnifiedPost format
   */
  normalizePost(chainPost: ChainPost): Promise<UnifiedPost>;

  /**
   * Get posts from a specific block range
   */
  getPostsFromBlockRange(fromBlock: number, toBlock: number): Promise<ChainPost[]>;

  /**
   * Get latest block number
   */
  getLatestBlockNumber(): Promise<number>;

  /**
   * Validate if the parser can handle this chain
   */
  canHandle(chainId: ChainId): boolean;

  /**
   * Initialize the parser with configuration
   */
  initialize(config: any): Promise<void>;

  /**
   * Clean up resources
   */
  cleanup(): Promise<void>;
}