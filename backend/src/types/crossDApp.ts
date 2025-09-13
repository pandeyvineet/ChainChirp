import { ethers } from 'ethers';
const { BigNumber } = ethers;

export enum DAppCategory {
  DAO = 'dao',
  GAMING = 'gaming',
  MARKETPLACE = 'marketplace',
  DEFI = 'defi',
  NFT = 'nft',
  SOCIAL = 'social'
}

export enum TokenUtility {
  VOTING = 'voting',
  PAYMENT = 'payment',
  STAKING = 'staking',
  GOVERNANCE = 'governance',
  REWARDS = 'rewards'
}

export enum VoteChoice {
  AGAINST = 0,
  FOR = 1,
  ABSTAIN = 2
}

export interface DAppRegistrationRequest {
  contractAddress: string;
  name: string;
  category: DAppCategory;
  tokenUtilities: TokenUtility[];
  integrationVersion: string;
  description?: string;
  website?: string;
  documentation?: string;
}

export interface DAppInfo {
  contractAddress: string;
  name: string;
  category: DAppCategory;
  tokenUtilities: TokenUtility[];
  integrationVersion: string;
  isActive: boolean;
  registrationTime: Date;
  registrant: string;
  description?: string;
  website?: string;
  documentation?: string;
  totalVolume?: BigNumber;
  userCount?: number;
}

export interface VotingProposal {
  proposalId: string;
  dappAddress: string;
  title: string;
  description: string;
  startTime: Date;
  endTime: Date;
  votesFor: BigNumber;
  votesAgainst: BigNumber;
  votesAbstain: BigNumber;
  totalVotingPower: BigNumber;
  status: 'active' | 'passed' | 'failed' | 'executed';
}

export interface UserVote {
  proposalId: string;
  dappAddress: string;
  vote: VoteChoice;
  votingPower: BigNumber;
  timestamp: Date;
  transactionHash: string;
}

export interface NFTMintRequest {
  nftContract: string;
  to: string;
  tokenURI?: string;
  metadata?: Record<string, any>;
  quantity?: number;
}

export interface NFTMintResult {
  tokenIds: string[];
  transactionHash: string;
  totalCost: BigNumber;
  timestamp: Date;
}

export interface GameTokenTransfer {
  gameContract: string;
  platformTokenAmount: BigNumber;
  gameTokenAmount: BigNumber;
  exchangeRate: BigNumber;
  transactionHash: string;
  timestamp: Date;
}

export interface MarketplacePurchase {
  marketplaceContract: string;
  itemId: string;
  platformTokenAmount: BigNumber;
  discountApplied: number;
  transactionHash: string;
  timestamp: Date;
}

export interface CrossDAppTransaction {
  id: string;
  userAddress: string;
  dappAddress: string;
  utility: TokenUtility;
  amount: BigNumber;
  transactionHash: string;
  blockNumber: number;
  timestamp: Date;
  status: 'pending' | 'confirmed' | 'failed';
  gasUsed?: BigNumber;
  gasPrice?: BigNumber;
  metadata?: Record<string, any>;
}

export interface DAppMetrics {
  dappAddress: string;
  totalTransactions: number;
  totalVolume: BigNumber;
  uniqueUsers: number;
  averageTransactionSize: BigNumber;
  lastActivity: Date;
  utilizationByType: Record<TokenUtility, number>;
}

export interface EcosystemStats {
  totalDApps: number;
  activeDApps: number;
  totalVolume: BigNumber;
  totalTransactions: number;
  uniqueUsers: number;
  topDAppsByVolume: DAppMetrics[];
  utilizationByCategory: Record<DAppCategory, number>;
}

export interface CompatibilityCheck {
  dappAddress: string;
  isCompatible: boolean;
  supportedUtilities: TokenUtility[];
  integrationVersion: string;
  lastValidated: Date;
  issues?: string[];
  recommendations?: string[];
}

export interface IntegrationHealth {
  dappAddress: string;
  isHealthy: boolean;
  lastCheck: Date;
  responseTime: number;
  errorRate: number;
  uptime: number;
  issues: string[];
}

export interface TokenFlowAnalysis {
  fromDApp: string;
  toDApp: string;
  totalFlow: BigNumber;
  transactionCount: number;
  averageAmount: BigNumber;
  timeRange: {
    start: Date;
    end: Date;
  };
}

export interface CrossDAppError extends Error {
  code: string;
  dappAddress?: string;
  transactionHash?: string;
  blockNumber?: number;
  details?: Record<string, any>;
}

export interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}