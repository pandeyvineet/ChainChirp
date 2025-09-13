export enum PoolType {
  ERC20 = 0,
  NFT = 1,
}

export enum RewardType {
  TIME_BASED = 0,
  PERFORMANCE_BASED = 1,
  HYBRID = 2,
}

export interface StakePool {
  poolId: bigint;
  stakingToken: string;
  poolType: PoolType;
  rewardType: RewardType;
  rewardRate: bigint;
  lockPeriod: bigint;
  totalStaked: bigint;
  baseMultiplier: bigint;
  maxMultiplier: bigint;
  active: boolean;
}

export interface UserStake {
  amount: bigint;
  nftTokenIds: bigint[];
  timestamp: bigint;
  poolId: bigint;
  pendingRewards: bigint;
  totalMultiplier: bigint;
}

export interface NFTStakeInfo {
  tokenId: bigint;
  multiplier: bigint;
  stakingTime: bigint;
  isStaked: boolean;
}

export interface StakingPosition {
  pool: StakePool;
  userStake: UserStake;
  nftStakes?: NFTStakeInfo[];
  privileges?: string[];
  currentRewards: bigint;
  canUnstake: boolean;
  timeUntilUnlock: number;
}

export interface StakingStats {
  totalValueLocked: bigint;
  totalRewardsDistributed: bigint;
  activeStakers: number;
  averageAPY: number;
}