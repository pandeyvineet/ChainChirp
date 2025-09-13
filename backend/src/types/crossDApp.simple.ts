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
  totalVolume?: bigint;
  userCount?: number;
}

export interface MintParameters {
  to: string;
  tokenURI?: string;
  metadata?: any;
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

export interface CrossDAppTransaction {
  id: string;
  userAddress: string;
  dappAddress: string;
  utility: TokenUtility;
  amount: bigint;
  transactionHash: string;
  blockNumber: number;
  timestamp: Date;
  status: 'pending' | 'confirmed' | 'failed';
  gasUsed?: bigint;
  gasPrice?: bigint;
  metadata?: Record<string, any>;
}