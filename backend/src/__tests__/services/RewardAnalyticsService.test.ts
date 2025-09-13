import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BigNumber } from 'ethers';
import { RewardAnalyticsService, RewardType, RewardSource } from '../../services/RewardAnalyticsService';
import { CacheService } from '../../services/CacheService';

// Mock dependencies
const mockCacheService = {
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
  clear: vi.fn()
};

const mockProvider = {
  getTransactionReceipt: vi.fn(),
  getTransaction: vi.fn(),
  getBlock: vi.fn(),
  queryFilter: vi.fn()
};

// Mock ethers
vi.mock('ethers', () => ({
  ethers: {
    providers: {
      JsonRpcProvider: vi.fn(() => mockProvider)
    },
    Contract: vi.fn(() => ({
      filters: {
        RewardDistributed: vi.fn(() => ({}))
      },
      queryFilter: mockProvider.queryFilter
    }))
  },
  BigNumber: {
    from: (value: string | number) => ({
      toString: () => value.toString(),
      add: (other: any) => ({ toString: () => (parseInt(value.toString()) + parseInt(other.toString())).toString() }),
      sub: (other: any) => ({ toString: () => (parseInt(value.toString()) - parseInt(other.toString())).toString() }),
      mul: (other: any) => ({ toString: () => (parseInt(value.toString()) * parseInt(other.toString())).toString() }),
      div: (other: any) => ({ toString: () => Math.floor(parseInt(value.toString()) / parseInt(other.toString())).toString() }),
      gt: (other: any) => parseInt(value.toString()) > parseInt(other.toString()),
      lt: (other: any) => parseInt(value.toString()) < parseInt(other.toString()),
      eq: (other: any) => parseInt(value.toString()) === parseInt(other.toString()),
      toNumber: () => parseInt(value.toString())
    })
  }
}));

describe('RewardAnalyticsService', () => {
  let service: RewardAnalyticsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new RewardAnalyticsService(mockCacheService as any);
  });

  describe('getRewardAnalytics', () => {
    it('should return cached analytics if available', async () => {
      const mockAnalytics = {
        totalEarned: BigNumber.from('1000'),
        engagementRewards: BigNumber.from('300'),
        stakingRewards: BigNumber.from('400'),
        creatorRewards: BigNumber.from('200'),
        curatorRewards: BigNumber.from('100')
      };

      mockCacheService.get.mockResolvedValue(mockAnalytics);

      const result = await service.getRewardAnalytics('0x123');

      expect(mockCacheService.get).toHaveBeenCalledWith('reward_analytics_0x123');
      expect(result).toEqual(mockAnalytics);
    });

    it('should calculate and cache analytics if not cached', async () => {
      mockCacheService.get.mockResolvedValue(null);
      
      // Mock the private methods
      const mockTransactions = [
        {
          transactionHash: '0xabc',
          blockNumber: 123,
          timestamp: new Date(),
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('100'),
          tokenAddress: '0x456',
          verified: true,
          chainId: 1
        }
      ];

      // Mock provider responses
      mockProvider.queryFilter.mockResolvedValue([
        {
          transactionHash: '0xabc',
          blockNumber: 123,
          args: {
            rewardType: RewardType.ENGAGEMENT,
            amount: BigNumber.from('100'),
            relatedContent: 'post_123'
          }
        }
      ]);

      mockProvider.getBlock.mockResolvedValue({
        timestamp: Math.floor(Date.now() / 1000)
      });

      mockProvider.getTransactionReceipt.mockResolvedValue({
        gasUsed: BigNumber.from('21000'),
        effectiveGasPrice: BigNumber.from('20000000000')
      });

      const result = await service.getRewardAnalytics('0x123');

      expect(mockCacheService.set).toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(result.totalEarned).toBeDefined();
    });
  });

  describe('getRewardTransactionHistory', () => {
    it('should return transaction history with proper formatting', async () => {
      const mockEvents = [
        {
          transactionHash: '0xabc123',
          blockNumber: 12345,
          args: {
            rewardType: RewardType.ENGAGEMENT,
            amount: BigNumber.from('1000000000000000000'), // 1 token
            relatedContent: 'post_123'
          }
        }
      ];

      mockProvider.queryFilter.mockResolvedValue(mockEvents);
      mockProvider.getBlock.mockResolvedValue({
        timestamp: 1640995200 // 2022-01-01
      });
      mockProvider.getTransactionReceipt.mockResolvedValue({
        gasUsed: BigNumber.from('21000'),
        effectiveGasPrice: BigNumber.from('20000000000'),
        status: 1
      });

      const result = await service.getRewardTransactionHistory('0x123');

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        transactionHash: '0xabc123',
        blockNumber: 12345,
        rewardType: RewardType.ENGAGEMENT,
        verified: true,
        chainId: expect.any(Number)
      });
    });

    it('should filter transactions by date range', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      mockProvider.queryFilter.mockResolvedValue([]);

      await service.getRewardTransactionHistory('0x123', {
        startDate,
        endDate,
        limit: 50
      });

      expect(mockProvider.queryFilter).toHaveBeenCalled();
    });

    it('should filter transactions by reward type', async () => {
      mockProvider.queryFilter.mockResolvedValue([]);

      await service.getRewardTransactionHistory('0x123', {
        rewardType: RewardType.STAKING,
        limit: 50
      });

      expect(mockProvider.queryFilter).toHaveBeenCalled();
    });

    it('should apply pagination correctly', async () => {
      const mockEvents = Array.from({ length: 150 }, (_, i) => ({
        transactionHash: `0xabc${i}`,
        blockNumber: 12345 + i,
        args: {
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('1000000000000000000'),
          relatedContent: `post_${i}`
        }
      }));

      mockProvider.queryFilter.mockResolvedValue(mockEvents);
      mockProvider.getBlock.mockResolvedValue({
        timestamp: 1640995200
      });
      mockProvider.getTransactionReceipt.mockResolvedValue({
        gasUsed: BigNumber.from('21000'),
        effectiveGasPrice: BigNumber.from('20000000000'),
        status: 1
      });

      const result = await service.getRewardTransactionHistory('0x123', {
        limit: 100,
        offset: 50
      });

      expect(result).toHaveLength(100);
    });
  });

  describe('verifyRewardTransaction', () => {
    it('should verify a successful transaction', async () => {
      const mockReceipt = {
        status: 1,
        blockNumber: 12345,
        gasUsed: BigNumber.from('21000')
      };

      const mockTransaction = {
        gasPrice: BigNumber.from('20000000000'),
        confirmations: () => Promise.resolve(10)
      };

      const mockBlock = {
        timestamp: 1640995200
      };

      mockProvider.getTransactionReceipt.mockResolvedValue(mockReceipt);
      mockProvider.getTransaction.mockResolvedValue(mockTransaction);
      mockProvider.getBlock.mockResolvedValue(mockBlock);

      const result = await service.verifyRewardTransaction('0xabc123', 1);

      expect(result.verified).toBe(true);
      expect(result.details.blockNumber).toBe(12345);
      expect(result.details.gasUsed).toBe('21000');
      expect(result.blockchainLink).toContain('etherscan.io');
    });

    it('should handle failed transaction verification', async () => {
      const mockReceipt = {
        status: 0,
        blockNumber: 12345,
        gasUsed: BigNumber.from('21000')
      };

      mockProvider.getTransactionReceipt.mockResolvedValue(mockReceipt);
      mockProvider.getTransaction.mockResolvedValue({
        gasPrice: BigNumber.from('20000000000'),
        confirmations: () => Promise.resolve(10)
      });
      mockProvider.getBlock.mockResolvedValue({
        timestamp: 1640995200
      });

      const result = await service.verifyRewardTransaction('0xabc123', 1);

      expect(result.verified).toBe(false);
    });

    it('should handle verification errors gracefully', async () => {
      mockProvider.getTransactionReceipt.mockRejectedValue(new Error('Transaction not found'));

      const result = await service.verifyRewardTransaction('0xabc123', 1);

      expect(result.verified).toBe(false);
      expect(result.details.error).toBe('Transaction not found');
    });
  });

  describe('calculateProjectedEarnings', () => {
    it('should calculate projections based on recent transactions', async () => {
      const mockTransactions = [
        {
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
          amount: BigNumber.from('1000000000000000000') // 1 token per day
        },
        {
          timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
          amount: BigNumber.from('1000000000000000000')
        }
      ];

      // Mock the getRewardTransactionHistory method
      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue(mockTransactions as any);

      const result = await service.calculateProjectedEarnings('0x123');

      expect(result.daily.toString()).toBe('1000000000000000000'); // 1 token per day
      expect(result.weekly.toString()).toBe('7000000000000000000'); // 7 tokens per week
      expect(result.monthly.toString()).toBe('30000000000000000000'); // 30 tokens per month
      expect(result.yearly.toString()).toBe('365000000000000000000'); // 365 tokens per year
    });

    it('should return zero projections for users with no transactions', async () => {
      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue([]);

      const result = await service.calculateProjectedEarnings('0x123');

      expect(result.daily.toString()).toBe('0');
      expect(result.weekly.toString()).toBe('0');
      expect(result.monthly.toString()).toBe('0');
      expect(result.yearly.toString()).toBe('0');
    });
  });

  describe('calculatePerformanceMetrics', () => {
    it('should calculate performance metrics correctly', async () => {
      const mockTransactions = [
        {
          timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 1 week ago
          amount: BigNumber.from('1000000000000000000'),
          rewardType: RewardType.ENGAGEMENT
        },
        {
          timestamp: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000), // 2 weeks ago
          amount: BigNumber.from('500000000000000000'),
          rewardType: RewardType.STAKING
        }
      ];

      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue(mockTransactions as any);
      vi.spyOn(service as any, 'getStakingPerformanceData').mockResolvedValue({ apy: 12.5 });
      vi.spyOn(service as any, 'getBestPerformingContent').mockResolvedValue(['post_123', 'post_456']);

      const result = await service.calculatePerformanceMetrics('0x123');

      expect(result.stakingAPY).toBe(12.5);
      expect(result.bestPerformingContent).toEqual(['post_123', 'post_456']);
      expect(result.dailyAverageRewards).toBeDefined();
    });
  });

  describe('generateTaxReportData', () => {
    it('should generate comprehensive tax report', async () => {
      const mockTransactions = [
        {
          timestamp: new Date('2024-01-15'),
          amount: BigNumber.from('1000000000000000000'),
          rewardType: RewardType.ENGAGEMENT
        },
        {
          timestamp: new Date('2024-02-15'),
          amount: BigNumber.from('2000000000000000000'),
          rewardType: RewardType.STAKING
        }
      ];

      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue(mockTransactions as any);

      const result = await service.generateTaxReportData('0x123', 2024);

      expect(result.reportPeriod.start).toEqual(new Date(2024, 0, 1));
      expect(result.reportPeriod.end).toEqual(new Date(2024, 11, 31));
      expect(result.totalIncome.toString()).toBe('3000000000000000000');
      expect(result.rewardsByMonth).toHaveLength(2);
    });

    it('should default to current year if no year specified', async () => {
      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue([]);

      const result = await service.generateTaxReportData('0x123');

      const currentYear = new Date().getFullYear();
      expect(result.reportPeriod.start.getFullYear()).toBe(currentYear);
      expect(result.reportPeriod.end.getFullYear()).toBe(currentYear);
    });
  });

  describe('exportRewardData', () => {
    it('should export data in JSON format', async () => {
      const mockTransactions = [
        {
          transactionHash: '0xabc123',
          blockNumber: 12345,
          timestamp: new Date('2024-01-15'),
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('1000000000000000000'),
          tokenAddress: '0x456',
          verified: true,
          chainId: 1
        }
      ];

      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue(mockTransactions as any);

      const result = await service.exportRewardData('0x123', 'json');

      const parsed = JSON.parse(result);
      expect(parsed.userAddress).toBe('0x123');
      expect(parsed.totalTransactions).toBe(1);
      expect(parsed.transactions).toHaveLength(1);
      expect(parsed.transactions[0].transactionHash).toBe('0xabc123');
    });

    it('should export data in CSV format', async () => {
      const mockTransactions = [
        {
          transactionHash: '0xabc123',
          blockNumber: 12345,
          timestamp: new Date('2024-01-15T10:30:00Z'),
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('1000000000000000000'),
          tokenAddress: '0x456',
          verified: true,
          chainId: 1
        }
      ];

      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue(mockTransactions as any);

      const result = await service.exportRewardData('0x123', 'csv');

      expect(result).toContain('Date,Transaction Hash,Reward Type,Amount');
      expect(result).toContain('0xabc123');
      expect(result).toContain('engagement');
      expect(result).toContain('1000000000000000000');
    });

    it('should filter exported data by date range', async () => {
      const mockTransactions = [
        {
          transactionHash: '0xabc123',
          blockNumber: 12345,
          timestamp: new Date('2024-01-15'),
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('1000000000000000000'),
          tokenAddress: '0x456',
          verified: true,
          chainId: 1
        }
      ];

      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue(mockTransactions as any);

      await service.exportRewardData('0x123', 'json', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      });

      expect(service.getRewardTransactionHistory).toHaveBeenCalledWith('0x123', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31'),
        limit: 10000
      });
    });
  });

  describe('reward source breakdown', () => {
    it('should correctly map reward types to sources', async () => {
      const mockTransactions = [
        {
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('1000000000000000000'),
          timestamp: new Date()
        },
        {
          rewardType: RewardType.STAKING,
          amount: BigNumber.from('2000000000000000000'),
          timestamp: new Date()
        },
        {
          rewardType: RewardType.CREATOR,
          amount: BigNumber.from('1500000000000000000'),
          timestamp: new Date()
        }
      ];

      // Test the private method through public interface
      const analytics = {
        rewardSources: (service as any).calculateRewardSourceBreakdown(mockTransactions)
      };

      expect(analytics.rewardSources).toHaveLength(3);
      
      const engagementSource = analytics.rewardSources.find(
        (s: any) => s.source === RewardSource.CONTENT_ENGAGEMENT
      );
      expect(engagementSource).toBeDefined();
      expect(engagementSource.amount.toString()).toBe('1000000000000000000');

      const stakingSource = analytics.rewardSources.find(
        (s: any) => s.source === RewardSource.TOKEN_STAKING
      );
      expect(stakingSource).toBeDefined();
      expect(stakingSource.amount.toString()).toBe('2000000000000000000');
    });

    it('should calculate trends correctly', async () => {
      const now = new Date();
      const mockTransactions = [
        {
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('1000000000000000000'),
          timestamp: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) // 30 days ago
        },
        {
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('2000000000000000000'),
          timestamp: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000) // 15 days ago
        },
        {
          rewardType: RewardType.ENGAGEMENT,
          amount: BigNumber.from('3000000000000000000'),
          timestamp: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000) // 1 day ago
        }
      ];

      const breakdown = (service as any).calculateRewardSourceBreakdown(mockTransactions);
      const engagementSource = breakdown.find(
        (s: any) => s.source === RewardSource.CONTENT_ENGAGEMENT
      );

      expect(engagementSource.trend).toBe('increasing');
    });
  });

  describe('error handling', () => {
    it('should handle provider errors gracefully', async () => {
      mockProvider.queryFilter.mockRejectedValue(new Error('Network error'));

      const result = await service.getRewardTransactionHistory('0x123');

      expect(result).toEqual([]);
    });

    it('should handle cache errors gracefully', async () => {
      mockCacheService.get.mockRejectedValue(new Error('Cache error'));
      mockCacheService.set.mockRejectedValue(new Error('Cache error'));

      // Should still work without cache
      vi.spyOn(service, 'getRewardTransactionHistory').mockResolvedValue([]);

      const result = await service.getRewardAnalytics('0x123');

      expect(result).toBeDefined();
    });
  });

  describe('blockchain explorer links', () => {
    it('should generate correct explorer links for different chains', () => {
      const getLink = (service as any).getBlockchainExplorerLink.bind(service);

      expect(getLink('0xabc123', 1)).toBe('https://etherscan.io/tx/0xabc123');
      expect(getLink('0xabc123', 137)).toBe('https://polygonscan.com/tx/0xabc123');
      expect(getLink('0xabc123', 56)).toBe('https://bscscan.com/tx/0xabc123');
      expect(getLink('0xabc123', 999)).toBe('https://etherscan.io/tx/0xabc123'); // Default
    });
  });
});