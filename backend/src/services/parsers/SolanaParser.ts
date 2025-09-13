import { IChainParser } from '../../interfaces/IChainParser';
import { ChainId, ChainPost, UnifiedPost, ChainEvent, PostType } from '../../types/content';
import { Logger } from 'winston';
import axios from 'axios';

export class SolanaParser implements IChainParser {
  public readonly chainId = ChainId.SOLANA;
  private rpcUrl: string;
  private programId: string;
  private logger: Logger;

  constructor(config: any, logger: Logger) {
    this.rpcUrl = config.rpcUrl;
    this.programId = config.programId;
    this.logger = logger;
  }

  async parsePostEvent(event: any): Promise<ChainPost | null> {
    try {
      // Solana event structure is different from EVM chains
      if (!event || !event.data) {
        return null;
      }

      const { postId, author, contentHash, postType, timestamp, slot } = event.data;
      
      return {
        id: postId.toString(),
        chainId: this.chainId,
        contractAddress: this.programId,
        tokenId: postId.toString(),
        author: author,
        contentHash: contentHash,
        postType: this.parsePostType(Number(postType)),
        timestamp: Number(timestamp),
        blockNumber: slot, // Solana uses slots instead of blocks
        transactionHash: event.signature,
        engagementScore: 0
      };
    } catch (error) {
      this.logger.error('Error parsing Solana post event:', error);
      return null;
    }
  }

  async parseEngagementEvent(event: any): Promise<ChainEvent | null> {
    try {
      if (!event || !event.data) {
        return null;
      }

      const { postId, user, engagementType, timestamp, slot } = event.data;
      
      return {
        chainId: this.chainId,
        eventType: 'ENGAGEMENT',
        blockNumber: slot,
        transactionHash: event.signature,
        data: {
          postId: postId.toString(),
          user: user,
          engagementType: Number(engagementType),
          timestamp: Number(timestamp)
        }
      };
    } catch (error) {
      this.logger.error('Error parsing Solana engagement event:', error);
      return null;
    }
  }

  async normalizePost(chainPost: ChainPost): Promise<UnifiedPost> {
    try {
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
      this.logger.error(`Error normalizing Solana post ${chainPost.id}:`, error);
      throw error;
    }
  }

  async getPostsFromBlockRange(fromSlot: number, toSlot: number): Promise<ChainPost[]> {
    try {
      // Simplified implementation - in reality would use Solana's getProgramAccounts
      // or subscribe to program logs
      const response = await axios.post(this.rpcUrl, {
        jsonrpc: '2.0',
        id: 1,
        method: 'getProgramAccounts',
        params: [
          this.programId,
          {
            filters: [
              {
                memcmp: {
                  offset: 0,
                  bytes: 'post' // Simplified filter
                }
              }
            ],
            encoding: 'base64'
          }
        ]
      });

      const posts: ChainPost[] = [];
      // Parse response and convert to ChainPost format
      // This is a simplified implementation
      
      return posts;
    } catch (error) {
      this.logger.error(`Error getting Solana posts from slots ${fromSlot}-${toSlot}:`, error);
      throw error;
    }
  }

  async getLatestBlockNumber(): Promise<number> {
    try {
      const response = await axios.post(this.rpcUrl, {
        jsonrpc: '2.0',
        id: 1,
        method: 'getSlot'
      });
      
      return response.data.result;
    } catch (error) {
      this.logger.error('Error getting latest Solana slot:', error);
      throw error;
    }
  }

  canHandle(chainId: ChainId): boolean {
    return this.chainId === chainId;
  }

  async initialize(config: any): Promise<void> {
    try {
      this.rpcUrl = config.rpcUrl;
      this.programId = config.programId;
      this.logger.info(`Initialized Solana parser`);
    } catch (error) {
      this.logger.error('Error initializing Solana parser:', error);
      throw error;
    }
  }

  async cleanup(): Promise<void> {
    try {
      this.logger.info('Cleaned up Solana parser');
    } catch (error) {
      this.logger.error('Error cleaning up Solana parser:', error);
    }
  }

  private async getPostMetadata(postId: string): Promise<any> {
    try {
      // Simplified metadata fetching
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
      this.logger.warn(`Could not fetch Solana metadata for post ${postId}:`, error);
      return null;
    }
  }

  private parsePostType(typeValue: number): PostType {
    switch (typeValue) {
      case 0: return PostType.TEXT;
      case 1: return PostType.IMAGE;
      case 2: return PostType.VIDEO;
      case 3: return PostType.AUDIO;
      default: return PostType.TEXT;
    }
  }
}