export enum ChainId {
  ETHEREUM = 1,
  BSC = 56,
  POLYGON = 137,
  SOLANA = 101
}

export enum PostType {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO'
}

export enum EngagementType {
  LIKE = 'LIKE',
  SHARE = 'SHARE',
  COMMENT = 'COMMENT',
  VIEW = 'VIEW'
}

export interface UnifiedPost {
  id: string;
  chainId: ChainId;
  contractAddress: string;
  tokenId?: string;
  author: {
    address: string;
    username?: string;
    displayName?: string;
    avatarUrl?: string;
  };
  content: {
    hash: string;
    type: PostType;
    url?: string;
    metadata?: Record<string, any>;
  };
  engagement: {
    likes: number;
    shares: number;
    comments: number;
    views: number;
    score: number;
  };
  timestamp: Date;
  blockNumber: number;
  transactionHash: string;
}

export interface FeedFilters {
  chainIds: ChainId[];
  postTypes: PostType[];
  sortBy: 'chronological' | 'engagement' | 'trending';
  timeRange: 'all' | '24h' | '7d' | '30d';
}

export interface SearchQuery {
  text?: string;
  author?: string;
  postType?: PostType;
  chainIds?: ChainId[];
  fromDate?: Date;
  toDate?: Date;
  limit?: number;
  offset?: number;
}

export const CHAIN_NAMES: Record<ChainId, string> = {
  [ChainId.ETHEREUM]: 'Ethereum',
  [ChainId.BSC]: 'BSC',
  [ChainId.POLYGON]: 'Polygon',
  [ChainId.SOLANA]: 'Solana'
};

export const CHAIN_COLORS: Record<ChainId, string> = {
  [ChainId.ETHEREUM]: '#627EEA',
  [ChainId.BSC]: '#F3BA2F',
  [ChainId.POLYGON]: '#8247E5',
  [ChainId.SOLANA]: '#00FFA3'
};