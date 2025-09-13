export interface RewardTransaction {
  transactionHash: string;
  blockNumber: number;
  timestamp: Date;
  rewardType: RewardType;
  amount: string;
  tokenAddress: string;
  relatedContent?: string;
  verified: boolean;
  chainId: number;
  gasUsed?: string;
  gasPrice?: string;
  blockchainLink: string;
}

export interface RewardAnalytics {
  totalEarned: string;
  engagementRewards: string;
  stakingRewards: string;
  creatorRewards: string;
  curatorRewards: string;
  projectedMonthlyEarnings: string;
  rewardSources: RewardSourceBreakdown[];
  performanceMetrics: PerformanceMetrics;
  taxReportData: TaxReportData;
}

export interface RewardSourceBreakdown {
  source: RewardSource;
  amount: string;
  percentage: number;
  transactionCount: number;
  averageAmount: string;
  trend: 'increasing' | 'decreasing' | 'stable';
}

export interface PerformanceMetrics {
  dailyAverageRewards: string;
  weeklyGrowthRate: number;
  monthlyGrowthRate: number;
  bestPerformingContent: string[];
  engagementEfficiency: number;
  stakingAPY: number;
}

export interface TaxReportData {
  totalIncome: string;
  rewardsByMonth: MonthlyRewardData[];
  deductibleExpenses: string;
  capitalGains: string;
  reportPeriod: { start: Date; end: Date };
}

export interface MonthlyRewardData {
  month: string;
  totalRewards: string;
  rewardTypes: Record<RewardType, string>;
  averageTokenPrice: string;
  fiatValue: string;
}

export interface RewardProjections {
  daily: string;
  weekly: string;
  monthly: string;
  yearly: string;
}

export interface RewardVerification {
  verified: boolean;
  details: {
    blockNumber?: number;
    timestamp?: Date;
    gasUsed?: string;
    gasPrice?: string;
    confirmations?: number;
    logs?: any[];
    error?: string;
  };
  blockchainLink: string;
}

export interface RewardExportOptions {
  format: 'json' | 'csv';
  startDate?: Date;
  endDate?: Date;
  includeVerification?: boolean;
}

export interface RewardTransactionFilters {
  startDate?: Date;
  endDate?: Date;
  rewardType?: RewardType;
  chainId?: number;
  limit?: number;
  offset?: number;
}

export interface RewardChartData {
  date: string;
  totalRewards: number;
  engagementRewards: number;
  stakingRewards: number;
  creatorRewards: number;
  curatorRewards: number;
}

export interface RewardNotification {
  id: string;
  type: 'reward_received' | 'milestone_reached' | 'projection_update';
  title: string;
  message: string;
  amount?: string;
  rewardType?: RewardType;
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
}

export enum RewardType {
  ENGAGEMENT = 'engagement',
  STAKING = 'staking',
  CREATOR = 'creator',
  CURATOR = 'curator',
  REFERRAL = 'referral',
  GOVERNANCE = 'governance'
}

export enum RewardSource {
  POST_CREATION = 'post_creation',
  CONTENT_ENGAGEMENT = 'content_engagement',
  TOKEN_STAKING = 'token_staking',
  NFT_STAKING = 'nft_staking',
  MARKETPLACE_ROYALTIES = 'marketplace_royalties',
  GOVERNANCE_PARTICIPATION = 'governance_participation'
}

export interface RewardAnalyticsState {
  analytics: RewardAnalytics | null;
  transactions: RewardTransaction[];
  projections: RewardProjections | null;
  performanceMetrics: PerformanceMetrics | null;
  taxReportData: TaxReportData | null;
  loading: boolean;
  error: string | null;
  filters: RewardTransactionFilters;
  notifications: RewardNotification[];
}

export interface RewardAnalyticsActions {
  fetchAnalytics: (userAddress: string) => Promise<void>;
  fetchTransactions: (userAddress: string, filters?: RewardTransactionFilters) => Promise<void>;
  verifyTransaction: (userAddress: string, transactionHash: string, chainId: number) => Promise<RewardVerification>;
  fetchProjections: (userAddress: string) => Promise<void>;
  fetchPerformanceMetrics: (userAddress: string) => Promise<void>;
  generateTaxReport: (userAddress: string, year?: number) => Promise<void>;
  exportRewardData: (userAddress: string, options: RewardExportOptions) => Promise<string>;
  updateFilters: (filters: Partial<RewardTransactionFilters>) => void;
  markNotificationAsRead: (notificationId: string) => void;
  clearError: () => void;
}