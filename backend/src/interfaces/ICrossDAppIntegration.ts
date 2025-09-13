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

export interface DAppInfo {
  contractAddress: string;
  name: string;
  category: DAppCategory;
  tokenUtilities: TokenUtility[];
  integrationVersion: string;
  isActive: boolean;
  registrationTime: Date;
  registrant: string;
}

export interface VotingIntegration {
  dappAddress: string;
  proposalId: string;
  votingPower: BigNumber;
  hasVoted: boolean;
  vote: number; // 0 = against, 1 = for, 2 = abstain
}

export interface NFTMintingIntegration {
  nftContract: string;
  tokenCost: BigNumber;
  maxSupply: number;
  currentSupply: number;
  isActive: boolean;
}

export interface GameIntegration {
  gameContract: string;
  exchangeRate: BigNumber; // Platform tokens per game token
  minTransfer: BigNumber;
  maxTransfer: BigNumber;
  isActive: boolean;
}

export interface MarketplaceIntegration {
  marketplaceContract: string;
  discountPercentage: number; // Discount for using platform tokens
  acceptsPlatformTokens: boolean;
  totalVolume: BigNumber;
}

export interface MintParameters {
  to: string;
  tokenURI?: string;
  metadata?: any;
}

export interface CompatibilityResult {
  isCompatible: boolean;
  supportedUtilities: TokenUtility[];
  integrationVersion: string;
  lastValidated: Date;
}

export interface CrossDAppTransaction {
  transactionHash: string;
  dappAddress: string;
  utility: TokenUtility;
  amount: BigNumber;
  timestamp: Date;
  status: 'pending' | 'confirmed' | 'failed';
}

export interface ICrossDAppIntegration {
  // DAO voting integration
  getVotingPower(userAddress: string, dappAddress: string): Promise<BigNumber>;
  castVote(proposalId: string, vote: number, dappAddress: string): Promise<string>;
  
  // NFT minting integration
  mintWithPlatformTokens(
    nftContract: string,
    tokenAmount: BigNumber,
    mintParams: MintParameters
  ): Promise<string>;
  
  // Gaming integration
  getGameCurrency(gameContract: string, userAddress: string): Promise<BigNumber>;
  transferToGame(gameContract: string, amount: BigNumber): Promise<string>;
  
  // Marketplace integration
  purchaseWithPlatformTokens(
    marketplaceContract: string,
    itemId: string,
    amount: BigNumber
  ): Promise<string>;
  
  // Cross-application compatibility
  registerDApp(dappInfo: DAppInfo): Promise<void>;
  getCompatibleDApps(): Promise<DAppInfo[]>;
  validateTokenCompatibility(dappAddress: string): Promise<CompatibilityResult>;
  
  // Transaction tracking
  getTransactionHistory(userAddress: string): Promise<CrossDAppTransaction[]>;
  getTransactionStatus(transactionHash: string): Promise<string>;
}