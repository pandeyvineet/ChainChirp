import { IChainParser } from '../../interfaces/IChainParser';
import { ChainId, ChainPost, UnifiedPost, ChainEvent, PostType } from '../../types/content';
import { ethers } from 'ethers';
import { Logger } from 'winston';

export abstract class BaseChainParser implements IChainParser {
  protected provider: ethers.Provider;
  protected contract: ethers.Contract;
  protected logger: Logger;

  constructor(
    public readonly chainId: ChainId,
    protected config: any,
    logger: Logger
  ) {
    this.logger = logger;
  }

  abstract parsePostEvent(event: any): Promise<ChainPost | null>;
  abstract parseEngagementEvent(event: any): Promise<ChainEvent | null>;
  abstract getPostsFromBlockRange(fromBlock: number, toBlock: number): Promise<ChainPost[]>;

  async normalizePost(chainPost: ChainPost): Promise<UnifiedPost> {
    try {
      // Get additional metadata if available
      const metadata = await this.getPostMetadata(chainPost.id);
      
      return {
        id: `${this.chainId}-${chainPost.id}`,
        chainId: this.chainId,
        contractAddress: chainPost.contractAddress,
        tokenId: chainPost.tokenId,
        author: {
          address: chainPost.author,
          username: metadata?.username,
          displayName: metadata?.displayName,
          avatarUrl: metadata?.avatarUrl
        },
        content: {
          hash: chainPost.contentHash,
          type: chainPost.postType,
          url: metadata?.contentUrl,
          metadata: metadata?.contentMetadata
        },
        engagement: {
          likes: metadata?.engagement?.likes || 0,
          shares: metadata?.engagement?.shares || 0,
          comments: metadata?.engagement?.comments || 0,
          views: metadata?.engagement?.views || 0,
          score: chainPost.engagementScore
        },
        timestamp: new Date(chainPost.timestamp * 1000),
        blockNumber: chainPost.blockNumber,
        transactionHash: chainPost.transactionHash
      };
    } catch (error) {
      this.logger.error(`Error normalizing post ${chainPost.id}:`, error);
      throw error;
    }
  }

  async getLatestBlockNumber(): Promise<number> {
    try {
      return await this.provider.getBlockNumber();
    } catch (error) {
      this.logger.error(`Error getting latest block number for chain ${this.chainId}:`, error);
      throw error;
    }
  }

  canHandle(chainId: ChainId): boolean {
    return this.chainId === chainId;
  }

  async initialize(config: any): Promise<void> {
    try {
      this.provider = new ethers.JsonRpcProvider(config.rpcUrl);
      
      // Load contract ABI (simplified for this implementation)
      const contractABI = [
        "event PostCreated(uint256 indexed postId, address indexed author, string contentHash, uint8 postType, uint256 timestamp)",
        "event PostEngagement(uint256 indexed postId, address indexed user, uint8 engagementType, uint256 timestamp)",
        "function getPost(uint256 postId) view returns (tuple(uint256 id, address author, string contentHash, uint8 postType, uint256 timestamp, uint256 tokenId, uint256 engagementScore))"
      ];
      
      this.contract = new ethers.Contract(config.contractAddress, contractABI, this.provider);
      
      this.logger.info(`Initialized parser for chain ${this.chainId}`);
    } catch (error) {
      this.logger.error(`Error initializing parser for chain ${this.chainId}:`, error);
      throw error;
    }
  }

  async cleanup(): Promise<void> {
    try {
      // Clean up any resources
      this.logger.info(`Cleaned up parser for chain ${this.chainId}`);
    } catch (error) {
      this.logger.error(`Error cleaning up parser for chain ${this.chainId}:`, error);
    }
  }

  protected async getPostMetadata(postId: string): Promise<any> {
    try {
      // This would typically fetch from IPFS or other metadata sources
      // For now, return basic structure
      return {
        username: null,
        displayName: null,
        avatarUrl: null,
        contentUrl: null,
        contentMetadata: {},
        engagement: {
          likes: 0,
          shares: 0,
          comments: 0,
          views: 0
        }
      };
    } catch (error) {
      this.logger.warn(`Could not fetch metadata for post ${postId}:`, error);
      return null;
    }
  }

  protected parsePostType(typeValue: number): PostType {
    switch (typeValue) {
      case 0: return PostType.TEXT;
      case 1: return PostType.IMAGE;
      case 2: return PostType.VIDEO;
      case 3: return PostType.AUDIO;
      default: return PostType.TEXT;
    }
  }
}