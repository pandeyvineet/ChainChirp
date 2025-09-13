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

export interface ChainPost {
  id: string;
  chainId: ChainId;
  contractAddress: string;
  tokenId?: string;
  author: string;
  contentHash: string;
  postType: PostType;
  timestamp: number;
  blockNumber: number;
  transactionHash: string;
  engagementScore: number;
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

export interface EngagementMetrics {
  likes: number;
  shares: number;
  comments: number;
  views: number;
  uniqueEngagers: number;
  engagementRate: number;
  viralityScore: number;
}

export interface ChainConfig {
  chainId: ChainId;
  name: string;
  rpcUrl: string;
  contractAddress: string;
  startBlock: number;
  blockConfirmations: number;
  enabled: boolean;
}

export interface EventCallback {
  (event: ChainEvent): void;
}

export interface ChainEvent {
  chainId: ChainId;
  eventType: string;
  blockNumber: number;
  transactionHash: string;
  data: any;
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

export interface AggregationError extends Error {
  chainId: ChainId;
  type: 'NETWORK_ERROR' | 'PARSING_ERROR' | 'CONTRACT_ERROR' | 'TIMEOUT_ERROR';
  retryable: boolean;
}