import { BigNumber, ethers } from 'ethers';
import { Injectable } from '@nestjs/common';
import { CacheService } from './CacheService';

export interface RewardTransaction {
  transactionHash: string;
  blockNumber: number;
  timestamp: Date;
  rewardType: RewardType;
  amount: BigNumber;
  tokenAddress: string;
  relatedContent?: string;
  verified: boolean;
  chainId: number;
  gasUsed?: BigNumber;
  gasPrice?: BigNumber;
}

export interface RewardAnalytics {
  totalEarned: BigNumber;
  engagementRewards: BigNumber;
  stakingRewards: BigNumber;
  creatorRewards: BigNumber;
  curatorRewards: BigNumber;
  projectedMonthlyEarnings: BigNumber;
  rewardSources: RewardSourceBreakdown[];
  performanceMetrics: PerformanceMetrics;
  taxReportData: TaxReportData;
}

export interface RewardSourceBreakdown {
  source: RewardSource;
  amount: BigNumber;
  percentage: number;
  transactionCount: number;
  averageAmount: BigNumber;
  trend: 'increasing' | 'decreasing' | 'stable';
}

export interface PerformanceMetrics {
  dailyAverageRewards: BigNumber;
  weeklyGrowthRate: number;
  monthlyGrowthRate: number;
  bestPerformingContent: string[];
  engagementEfficiency: number;
  stakingAPY: number;
}

export interface TaxReportData {
  totalIncome: BigNumber;
  rewardsByMonth: MonthlyRewardData[];
  deductibleExpenses: BigNumber;
  capitalGains: BigNumber;
  reportPeriod: { start: Date; end: Date };
}

export interface MonthlyRewardData {
  month: string;
  totalRewards: BigNumber;
  rewardTypes: Record<RewardType, BigNumber>;
  averageTokenPrice: BigNumber;
  fiatValue: BigNumber;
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

@Injectable()
export class RewardAnalyticsService {
  private readonly CACHE_TTL = 300; // 5 minutes
  private readonly providers: Map<number, ethers.providers.Provider> = new Map();

  constructor(private cacheService: CacheService) {
    this.initializeProviders();
  }

  private initializeProviders(): void {
    // Initialize providers for different chains
    this.providers.set(1, new ethers.providers.JsonRpcProvider(process.env.ETHEREUM_RPC_URL));
    this.providers.set(137, new ethers.providers.JsonRpcProvider(process.env.POLYGON_RPC_URL));
    this.providers.set(56, new ethers.providers.JsonRpcProvider(process.env.BSC_RPC_URL));
  }

  async getRewardAnalytics(userAddress: string): Promise<RewardAnalytics> {
    const cacheKey = `reward_analytics_${userAddress}`;
    const cached = await this.cacheService.get<RewardAnalytics>(cacheKey);
    
    if (cached) {
      return cached;
    }

    const [
      transactions,
      projectedEarnings,
      performanceMetrics,
      taxReportData
    ] = await Promise.all([
      this.getRewardTransactionHistory(userAddress),
      this.calculateProjectedEarnings(userAddress),
      this.calculatePerformanceMetrics(userAddress),
      this.generateTaxReportData(userAddress)
    ]);

    const analytics = this.aggregateRewardAnalytics(
      transactions,
      projectedEarnings,
      performanceMetrics,
      taxReportData
    );

    await this.cacheService.set(cacheKey, analytics, this.CACHE_TTL);
    return analytics;
  }

  async getRewardTransactionHistory(
    userAddress: string,
    options?: {
      startDate?: Date;
      endDate?: Date;
      rewardType?: RewardType;
      chainId?: number;
      limit?: number;
      offset?: number;
    }
  ): Promise<RewardTransaction[]> {
    const transactions: RewardTransaction[] = [];

    // Get transactions from all supported chains
    for (const [chainId, provider] of this.providers) {
      if (options?.chainId && options.chainId !== chainId) continue;

      const chainTransactions = await this.getChainRewardTransactions(
        userAddress,
        chainId,
        provider,
        options
      );
      transactions.push(...chainTransactions);
    }

    // Sort by timestamp descending
    transactions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Apply pagination
    const offset = options?.offset || 0;
    const limit = options?.limit || 100;
    return transactions.slice(offset, offset + limit);
  }

  private async getChainRewardTransactions(
    userAddress: string,
    chainId: number,
    provider: ethers.providers.Provider,
    options?: any
  ): Promise<RewardTransaction[]> {
    const transactions: RewardTransaction[] = [];
    
    try {
      // Get reward distribution events from contracts
      const rewardContracts = this.getRewardContractAddresses(chainId);
      
      for (const contractAddress of rewardContracts) {
        const contract = new ethers.Contract(
          contractAddress,
          ['event RewardDistributed(address indexed user, uint256 amount, string rewardType, string relatedContent)'],
          provider
        );

        const filter = contract.filters.RewardDistributed(userAddress);
        const events = await contract.queryFilter(filter, -10000); // Last ~10k blocks

        for (const event of events) {
          const block = await provider.getBlock(event.blockNumber);
          const receipt = await provider.getTransactionReceipt(event.transactionHash);

          transactions.push({
            transactionHash: event.transactionHash,
            blockNumber: event.blockNumber,
            timestamp: new Date(block.timestamp * 1000),
            rewardType: event.args?.rewardType as RewardType,
            amount: event.args?.amount,
            tokenAddress: contractAddress,
            relatedContent: event.args?.relatedContent,
            verified: true,
            chainId,
            gasUsed: receipt.gasUsed,
            gasPrice: receipt.effectiveGasPrice || receipt.gasPrice
          });
        }
      }
    } catch (error) {
      console.error(`Error fetching transactions for chain ${chainId}:`, error);
    }

    return transactions;
  }

  async verifyRewardTransaction(transactionHash: string, chainId: number): Promise<{
    verified: boolean;
    details: any;
    blockchainLink: string;
  }> {
    const provider = this.providers.get(chainId);
    if (!provider) {
      throw new Error(`Provider not found for chain ${chainId}`);
    }

    try {
      const receipt = await provider.getTransactionReceipt(transactionHash);
      const transaction = await provider.getTransaction(transactionHash);
      const block = await provider.getBlock(receipt.blockNumber);

      const verified = receipt.status === 1;
      const blockchainLink = this.getBlockchainExplorerLink(transactionHash, chainId);

      return {
        verified,
        details: {
          blockNumber: receipt.blockNumber,
          timestamp: new Date(block.timestamp * 1000),
          gasUsed: receipt.gasUsed.toString(),
          gasPrice: transaction.gasPrice?.toString(),
          confirmations: await transaction.confirmations(),
          logs: receipt.logs
        },
        blockchainLink
      };
    } catch (error) {
      return {
        verified: false,
        details: { error: error.message },
        blockchainLink: this.getBlockchainExplorerLink(transactionHash, chainId)
      };
    }
  }

  async calculateProjectedEarnings(userAddress: string): Promise<{
    daily: BigNumber;
    weekly: BigNumber;
    monthly: BigNumber;
    yearly: BigNumber;
  }> {
    const recentTransactions = await this.getRewardTransactionHistory(userAddress, {
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
      limit: 1000
    });

    if (recentTransactions.length === 0) {
      return {
        daily: BigNumber.from(0),
        weekly: BigNumber.from(0),
        monthly: BigNumber.from(0),
        yearly: BigNumber.from(0)
      };
    }

    // Calculate daily average from recent data
    const totalAmount = recentTransactions.reduce(
      (sum, tx) => sum.add(tx.amount),
      BigNumber.from(0)
    );
    
    const daysWithData = Math.max(1, recentTransactions.length / 10); // Estimate
    const dailyAverage = totalAmount.div(Math.floor(daysWithData));

    return {
      daily: dailyAverage,
      weekly: dailyAverage.mul(7),
      monthly: dailyAverage.mul(30),
      yearly: dailyAverage.mul(365)
    };
  }

  async calculatePerformanceMetrics(userAddress: string): Promise<PerformanceMetrics> {
    const [recentTransactions, stakingData] = await Promise.all([
      this.getRewardTransactionHistory(userAddress, {
        startDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // Last 90 days
        limit: 1000
      }),
      this.getStakingPerformanceData(userAddress)
    ]);

    const dailyRewards = this.groupTransactionsByDay(recentTransactions);
    const weeklyGrowth = this.calculateGrowthRate(dailyRewards, 7);
    const monthlyGrowth = this.calculateGrowthRate(dailyRewards, 30);

    const dailyAverage = recentTransactions.length > 0
      ? recentTransactions.reduce((sum, tx) => sum.add(tx.amount), BigNumber.from(0))
          .div(Math.max(1, Object.keys(dailyRewards).length))
      : BigNumber.from(0);

    return {
      dailyAverageRewards: dailyAverage,
      weeklyGrowthRate: weeklyGrowth,
      monthlyGrowthRate: monthlyGrowth,
      bestPerformingContent: await this.getBestPerformingContent(userAddress),
      engagementEfficiency: this.calculateEngagementEfficiency(recentTransactions),
      stakingAPY: stakingData.apy
    };
  }

  async generateTaxReportData(
    userAddress: string,
    year?: number
  ): Promise<TaxReportData> {
    const reportYear = year || new Date().getFullYear();
    const startDate = new Date(reportYear, 0, 1);
    const endDate = new Date(reportYear, 11, 31);

    const transactions = await this.getRewardTransactionHistory(userAddress, {
      startDate,
      endDate,
      limit: 10000
    });

    const monthlyData = this.groupTransactionsByMonth(transactions);
    const totalIncome = transactions.reduce(
      (sum, tx) => sum.add(tx.amount),
      BigNumber.from(0)
    );

    return {
      totalIncome,
      rewardsByMonth: monthlyData,
      deductibleExpenses: BigNumber.from(0), // Calculate gas fees, etc.
      capitalGains: BigNumber.from(0), // Calculate from token sales
      reportPeriod: { start: startDate, end: endDate }
    };
  }

  async exportRewardData(
    userAddress: string,
    format: 'json' | 'csv',
    options?: {
      startDate?: Date;
      endDate?: Date;
      includeVerification?: boolean;
    }
  ): Promise<string> {
    const transactions = await this.getRewardTransactionHistory(userAddress, {
      startDate: options?.startDate,
      endDate: options?.endDate,
      limit: 10000
    });

    if (format === 'json') {
      return JSON.stringify({
        exportDate: new Date().toISOString(),
        userAddress,
        totalTransactions: transactions.length,
        transactions: transactions.map(tx => ({
          ...tx,
          amount: tx.amount.toString(),
          gasUsed: tx.gasUsed?.toString(),
          gasPrice: tx.gasPrice?.toString(),
          blockchainLink: this.getBlockchainExplorerLink(tx.transactionHash, tx.chainId)
        }))
      }, null, 2);
    }

    // CSV format
    const headers = [
      'Date',
      'Transaction Hash',
      'Reward Type',
      'Amount',
      'Token Address',
      'Chain ID',
      'Block Number',
      'Verified',
      'Blockchain Link'
    ];

    const rows = transactions.map(tx => [
      tx.timestamp.toISOString(),
      tx.transactionHash,
      tx.rewardType,
      tx.amount.toString(),
      tx.tokenAddress,
      tx.chainId.toString(),
      tx.blockNumber.toString(),
      tx.verified.toString(),
      this.getBlockchainExplorerLink(tx.transactionHash, tx.chainId)
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  private aggregateRewardAnalytics(
    transactions: RewardTransaction[],
    projectedEarnings: any,
    performanceMetrics: PerformanceMetrics,
    taxReportData: TaxReportData
  ): RewardAnalytics {
    const rewardsByType = this.groupTransactionsByType(transactions);
    const rewardSources = this.calculateRewardSourceBreakdown(transactions);

    return {
      totalEarned: transactions.reduce((sum, tx) => sum.add(tx.amount), BigNumber.from(0)),
      engagementRewards: rewardsByType[RewardType.ENGAGEMENT] || BigNumber.from(0),
      stakingRewards: rewardsByType[RewardType.STAKING] || BigNumber.from(0),
      creatorRewards: rewardsByType[RewardType.CREATOR] || BigNumber.from(0),
      curatorRewards: rewardsByType[RewardType.CURATOR] || BigNumber.from(0),
      projectedMonthlyEarnings: projectedEarnings.monthly,
      rewardSources,
      performanceMetrics,
      taxReportData
    };
  }

  private groupTransactionsByType(transactions: RewardTransaction[]): Record<RewardType, BigNumber> {
    const grouped: Record<RewardType, BigNumber> = {} as any;
    
    for (const tx of transactions) {
      if (!grouped[tx.rewardType]) {
        grouped[tx.rewardType] = BigNumber.from(0);
      }
      grouped[tx.rewardType] = grouped[tx.rewardType].add(tx.amount);
    }

    return grouped;
  }

  private calculateRewardSourceBreakdown(transactions: RewardTransaction[]): RewardSourceBreakdown[] {
    const sourceMap = new Map<RewardSource, {
      amount: BigNumber;
      count: number;
      transactions: RewardTransaction[];
    }>();

    // Map reward types to sources
    for (const tx of transactions) {
      const source = this.mapRewardTypeToSource(tx.rewardType);
      if (!sourceMap.has(source)) {
        sourceMap.set(source, {
          amount: BigNumber.from(0),
          count: 0,
          transactions: []
        });
      }

      const data = sourceMap.get(source)!;
      data.amount = data.amount.add(tx.amount);
      data.count++;
      data.transactions.push(tx);
    }

    const totalAmount = transactions.reduce((sum, tx) => sum.add(tx.amount), BigNumber.from(0));

    return Array.from(sourceMap.entries()).map(([source, data]) => ({
      source,
      amount: data.amount,
      percentage: totalAmount.gt(0) ? data.amount.mul(100).div(totalAmount).toNumber() : 0,
      transactionCount: data.count,
      averageAmount: data.count > 0 ? data.amount.div(data.count) : BigNumber.from(0),
      trend: this.calculateTrend(data.transactions)
    }));
  }

  private mapRewardTypeToSource(rewardType: RewardType): RewardSource {
    const mapping: Record<RewardType, RewardSource> = {
      [RewardType.ENGAGEMENT]: RewardSource.CONTENT_ENGAGEMENT,
      [RewardType.STAKING]: RewardSource.TOKEN_STAKING,
      [RewardType.CREATOR]: RewardSource.POST_CREATION,
      [RewardType.CURATOR]: RewardSource.CONTENT_ENGAGEMENT,
      [RewardType.REFERRAL]: RewardSource.CONTENT_ENGAGEMENT,
      [RewardType.GOVERNANCE]: RewardSource.GOVERNANCE_PARTICIPATION
    };

    return mapping[rewardType] || RewardSource.CONTENT_ENGAGEMENT;
  }

  private calculateTrend(transactions: RewardTransaction[]): 'increasing' | 'decreasing' | 'stable' {
    if (transactions.length < 2) return 'stable';

    const sorted = transactions.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    const firstHalf = sorted.slice(0, Math.floor(sorted.length / 2));
    const secondHalf = sorted.slice(Math.floor(sorted.length / 2));

    const firstHalfAvg = firstHalf.reduce((sum, tx) => sum.add(tx.amount), BigNumber.from(0))
      .div(firstHalf.length);
    const secondHalfAvg = secondHalf.reduce((sum, tx) => sum.add(tx.amount), BigNumber.from(0))
      .div(secondHalf.length);

    const diff = secondHalfAvg.sub(firstHalfAvg);
    const threshold = firstHalfAvg.div(10); // 10% threshold

    if (diff.gt(threshold)) return 'increasing';
    if (diff.lt(threshold.mul(-1))) return 'decreasing';
    return 'stable';
  }

  private groupTransactionsByDay(transactions: RewardTransaction[]): Record<string, BigNumber> {
    const grouped: Record<string, BigNumber> = {};

    for (const tx of transactions) {
      const day = tx.timestamp.toISOString().split('T')[0];
      if (!grouped[day]) {
        grouped[day] = BigNumber.from(0);
      }
      grouped[day] = grouped[day].add(tx.amount);
    }

    return grouped;
  }

  private groupTransactionsByMonth(transactions: RewardTransaction[]): MonthlyRewardData[] {
    const grouped: Record<string, {
      totalRewards: BigNumber;
      rewardTypes: Record<RewardType, BigNumber>;
      transactionCount: number;
    }> = {};

    for (const tx of transactions) {
      const month = tx.timestamp.toISOString().substring(0, 7); // YYYY-MM
      if (!grouped[month]) {
        grouped[month] = {
          totalRewards: BigNumber.from(0),
          rewardTypes: {} as Record<RewardType, BigNumber>,
          transactionCount: 0
        };
      }

      const data = grouped[month];
      data.totalRewards = data.totalRewards.add(tx.amount);
      data.transactionCount++;

      if (!data.rewardTypes[tx.rewardType]) {
        data.rewardTypes[tx.rewardType] = BigNumber.from(0);
      }
      data.rewardTypes[tx.rewardType] = data.rewardTypes[tx.rewardType].add(tx.amount);
    }

    return Object.entries(grouped).map(([month, data]) => ({
      month,
      totalRewards: data.totalRewards,
      rewardTypes: data.rewardTypes,
      averageTokenPrice: BigNumber.from(0), // Would need price oracle
      fiatValue: BigNumber.from(0) // Would calculate based on token price
    }));
  }

  private calculateGrowthRate(dailyRewards: Record<string, BigNumber>, days: number): number {
    const dates = Object.keys(dailyRewards).sort();
    if (dates.length < days) return 0;

    const recentDates = dates.slice(-days);
    const previousDates = dates.slice(-days * 2, -days);

    if (previousDates.length === 0) return 0;

    const recentTotal = recentDates.reduce(
      (sum, date) => sum.add(dailyRewards[date] || BigNumber.from(0)),
      BigNumber.from(0)
    );

    const previousTotal = previousDates.reduce(
      (sum, date) => sum.add(dailyRewards[date] || BigNumber.from(0)),
      BigNumber.from(0)
    );

    if (previousTotal.eq(0)) return 0;

    return recentTotal.sub(previousTotal).mul(100).div(previousTotal).toNumber();
  }

  private calculateEngagementEfficiency(transactions: RewardTransaction[]): number {
    const engagementTxs = transactions.filter(tx => 
      tx.rewardType === RewardType.ENGAGEMENT || tx.rewardType === RewardType.CURATOR
    );

    if (engagementTxs.length === 0) return 0;

    const totalRewards = engagementTxs.reduce((sum, tx) => sum.add(tx.amount), BigNumber.from(0));
    const averageReward = totalRewards.div(engagementTxs.length);

    // Normalize to a 0-100 scale (this would need proper benchmarking)
    return Math.min(100, averageReward.div(BigNumber.from(10).pow(18)).toNumber() * 10);
  }

  private async getBestPerformingContent(userAddress: string): Promise<string[]> {
    // This would query content performance data
    // For now, return mock data
    return ['post_123', 'post_456', 'post_789'];
  }

  private async getStakingPerformanceData(userAddress: string): Promise<{ apy: number }> {
    // This would calculate actual staking APY
    // For now, return mock data
    return { apy: 12.5 };
  }

  private getRewardContractAddresses(chainId: number): string[] {
    const contracts: Record<number, string[]> = {
      1: [process.env.ETHEREUM_REWARD_CONTRACT || ''],
      137: [process.env.POLYGON_REWARD_CONTRACT || ''],
      56: [process.env.BSC_REWARD_CONTRACT || '']
    };

    return contracts[chainId] || [];
  }

  private getBlockchainExplorerLink(transactionHash: string, chainId: number): string {
    const explorers: Record<number, string> = {
      1: 'https://etherscan.io/tx/',
      137: 'https://polygonscan.com/tx/',
      56: 'https://bscscan.com/tx/'
    };

    const baseUrl = explorers[chainId] || 'https://etherscan.io/tx/';
    return `${baseUrl}${transactionHash}`;
  }
}