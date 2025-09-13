import { BaseChainParser } from './BaseChainParser';
import { ChainId, ChainPost, ChainEvent } from '../../types/content';
import { Logger } from 'winston';

export class EthereumParser extends BaseChainParser {
  constructor(config: any, logger: Logger) {
    super(ChainId.ETHEREUM, config, logger);
  }

  async parsePostEvent(event: any): Promise<ChainPost | null> {
    try {
      if (!event || !event.args) {
        return null;
      }

      const { postId, author, contentHash, postType, timestamp } = event.args;
      
      return {
        id: postId.toString(),
        chainId: this.chainId,
        contractAddress: event.address,
        tokenId: postId.toString(), // Assuming post ID maps to token ID
        author: author,
        contentHash: contentHash,
        postType: this.parsePostType(Number(postType)),
        timestamp: Number(timestamp),
        blockNumber: event.blockNumber,
        transactionHash: event.transactionHash,
        engagementScore: 0 // Will be updated by engagement events
      };
    } catch (error) {
      this.logger.error('Error parsing Ethereum post event:', error);
      return null;
    }
  }

  async parseEngagementEvent(event: any): Promise<ChainEvent | null> {
    try {
      if (!event || !event.args) {
        return null;
      }

      const { postId, user, engagementType, timestamp } = event.args;
      
      return {
        chainId: this.chainId,
        eventType: 'ENGAGEMENT',
        blockNumber: event.blockNumber,
        transactionHash: event.transactionHash,
        data: {
          postId: postId.toString(),
          user: user,
          engagementType: Number(engagementType),
          timestamp: Number(timestamp)
        }
      };
    } catch (error) {
      this.logger.error('Error parsing Ethereum engagement event:', error);
      return null;
    }
  }

  async getPostsFromBlockRange(fromBlock: number, toBlock: number): Promise<ChainPost[]> {
    try {
      const filter = this.contract.filters.PostCreated();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);
      
      const posts: ChainPost[] = [];
      for (const event of events) {
        const post = await this.parsePostEvent(event);
        if (post) {
          posts.push(post);
        }
      }
      
      return posts;
    } catch (error) {
      this.logger.error(`Error getting Ethereum posts from blocks ${fromBlock}-${toBlock}:`, error);
      throw error;
    }
  }
}