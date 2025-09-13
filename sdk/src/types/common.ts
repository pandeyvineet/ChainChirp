export interface SDKConfig {
  chainId: number;
  rpcUrl: string;
  apiUrl: string;
  privateKey?: string;
  contracts?: ContractAddresses;
  ipfs?: IPFSConfig;
}

export interface ChainConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  blockExplorer: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
}

export interface ContractAddresses {
  socialPlatform: string;
  platformToken: string;
  contentNFT: string;
  stakingManager: string;
  contentMarketplace: string;
  bridgeManager: string;
  governance: string;
  rewardDistributor: string;
}

export interface IPFSConfig {
  gateway: string;
  apiUrl: string;
  projectId?: string;
  projectSecret?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface PaginationOptions {
  limit?: number;
  offset?: number;
  cursor?: string;
}

export interface PaginationResponse {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextCursor?: string;
}

export enum ChainId {
  ETHEREUM = 1,
  POLYGON = 137,
  BSC = 56,
  ARBITRUM = 42161,
  OPTIMISM = 10,
  AVALANCHE = 43114,
  FANTOM = 250
}

export enum TransactionStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  FAILED = 'failed'
}

export interface TransactionResult {
  hash: string;
  blockNumber?: number;
  confirmations?: number;
  status: TransactionStatus;
  gasUsed?: string;
  effectiveGasPrice?: string;
}