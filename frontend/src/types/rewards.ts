export interface RewardTransaction {
  transactionHash: string;
  blockNumber: number;
  timestamp: Date;
  rewardType: RewardType;
  amount: string; // BigNumber as string
  tokenAddress: string;
  tokenSymbol: string;
  relatedContent?: string;
  verified: boolean;
  explorerUrl: string;
}

export interface RewardAnalytics {
  totalEarned: string;
  engagementRewards: string;
  stakingRewards: string;
  creatorRewards: string;
  curatorRewards: string;
  nftRewards: string;
  projectedMonthlyEarnings: string;
  rewardSources: RewardSourceBreakdown[];
  performanceMetrics: PerformanceMetrics;
}

export interface RewardSourceBreakdown {
  source: RewardSource;
  amount: string;
  percentage: number;
  transactions: number;
  lastReward: Date;
}

export interface PerformanceMetrics {
  totalTransactions: number;
  averageRewardPerTransaction: string;
  bestPerformingContent: ContentPerformance[];
  rewardTrends: RewardTrend[];
  engagementEfficiency: number;
}

export interface ContentPerformance {
  contentId: string;
  contentType: string;
  totalRewards: string;
  engagementScore: number;
  createdAt: Date;
}

export interface RewardTrend {
  date: Date;
  amount: string;
  rewardType: RewardType;
}

export interface RewardNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  amount?: string;
  tokenSymbol?: string;
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
}

export interface ExportOptions {
  format: 'json' | 'csv' | 'pdf';
  dateRange: DateRange;
  rewardTypes: RewardType[];
  includeTransactionHashes: boolean;
  includeTaxInfo: boolean;
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export interface RewardCalculationChange {
  id: string;
  changeType: 'rate_update' | 'formula_change' | 'new_reward_type';
  description: string;
  effectiveDate: Date;
  previousValue?: string;
  newValue: string;
  impact: 'positive' | 'negative' | 'neutral';
  notified: boolean;
}

export enum RewardType {
  ENGAGEMENT = 'engagement',
  STAKING = 'staking',
  CREATOR = 'creator',
  CURATOR = 'curator',
  NFT_STAKING = 'nft_staking',
  LIQUIDITY_MINING = 'liquidity_mining',
  GOVERNANCE = 'governance'
}

export enum RewardSource {
  POST_CREATION = 'post_creation',
  LIKES_RECEIVED = 'likes_received',
  SHARES_RECEIVED = 'shares_received',
  COMMENTS_RECEIVED = 'comments_received',
  CONTENT_CURATION = 'content_curation',
  TOKEN_STAKING = 'token_staking',
  NFT_STAKING = 'nft_staking',
  MARKETPLACE_ROYALTIES = 'marketplace_royalties'
}

export enum NotificationType {
  REWARD_RECEIVED = 'reward_received',
  CALCULATION_CHANGE = 'calculation_change',
  MILESTONE_REACHED = 'milestone_reached',
  EXPORT_READY = 'export_ready'
}

export interface RewardDashboardState {
  analytics: RewardAnalytics | null;
  transactions: RewardTransaction[];
  notifications: RewardNotification[];
  calculationChanges: RewardCalculationChange[];
  loading: boolean;
  error: string | null;
  realTimeEnabled: boolean;
  lastUpdated: Date | null;
}