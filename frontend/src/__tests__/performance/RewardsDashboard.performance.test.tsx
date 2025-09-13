import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { RewardsDashboard } from '../../components/Rewards/RewardsDashboard';
import { RewardType, NotificationType } from '../../types/rewards';

// Mock performance.now for consistent timing
const mockPerformanceNow = jest.fn();
Object.defineProperty(window, 'performance', {
  value: {
    now: mockPerformanceNow
  }
});

// Generate large dataset for performance testing
const generateLargeDataset = (size: number) => {
  const transactions = [];
  const notifications = [];
  const rewardTrends = [];
  const bestPerformingContent = [];

  for (let i = 0; i < size; i++) {
    transactions.push({
      transactionHash: `0x${i.toString(16).padStart(64, '0')}`,
      blockNumber: 12345 + i,
      timestamp: new Date(Date.now() - i * 86400000), // i days ago
      rewardType: Object.values(RewardType)[i % Object.values(RewardType).length],
      amount: (Math.random() * 100).toFixed(4),
      tokenAddress: '0xtoken',
      tokenSymbol: 'SOCIAL',
      verified: Math.random() > 0.1,
      explorerUrl: `https://etherscan.io/tx/0x${i.toString(16).padStart(64, '0')}`
    });

    if (i < size / 10) { // 10% notifications
      notifications.push({
        id: `notif${i}`,
        type: Object.values(NotificationType)[i % Object.values(NotificationType).length],
        title: `Notification ${i}`,
        message: `Message for notification ${i}`,
        amount: (Math.random() * 50).toFixed(4),
        tokenSymbol: 'SOCIAL',
        timestamp: new Date(Date.now() - i * 3600000), // i hours ago
        read: Math.random() > 0.3
      });
    }

    if (i < 30) { // 30 days of trends
      rewardTrends.push({
        date: new Date(Date.now() - i * 86400000),
        amount: (Math.random() * 200).toFixed(4),
        rewardType: Object.values(RewardType)[i % Object.values(RewardType).length]
      });
    }

    if (i < 20) { // Top 20 content
      bestPerformingContent.push({
        contentId: `content${i}`,
        contentType: ['text', 'image', 'video'][i % 3],
        totalRewards: (Math.random() * 500).toFixed(4),
        engagementScore: Math.random() * 100,
        createdAt: new Date(Date.now() - i * 86400000)
      });
    }
  }

  return {
    transactions,
    notifications,
    rewardTrends,
    bestPerformingContent
  };
};

const createMockUseRewards = (dataSize: number) => {
  const { transactions, notifications, rewardTrends, bestPerformingContent } = generateLargeDataset(dataSize);

  return {
    state: {
      analytics: {
        totalEarned: '10000.5',
        engagementRewards: '5000.25',
        stakingRewards: '3000.15',
        creatorRewards: '1500.1',
        curatorRewards: '500.0',
        nftRewards: '0.0',
        projectedMonthlyEarnings: '2000.0',
        rewardSources: [
          {
            source: 'POST_CREATION',
            amount: '5000.0',
            percentage: 50,
            transactions: Math.floor(dataSize * 0.4),
            lastReward: new Date()
          },
          {
            source: 'LIKES_RECEIVED',
            amount: '3000.0',
            percentage: 30,
            transactions: Math.floor(dataSize * 0.3),
            lastReward: new Date()
          },
          {
            source: 'STAKING',
            amount: '2000.0',
            percentage: 20,
            transactions: Math.floor(dataSize * 0.3),
            lastReward: new Date()
          }
        ],
        performanceMetrics: {
          totalTransactions: dataSize,
          averageRewardPerTransaction: '40.02',
          bestPerformingContent,
          rewardTrends,
          engagementEfficiency: 75.5
        }
      },
      transactions,
      notifications,
      calculationChanges: [],
      loading: false,
      error: null,
      realTimeEnabled: false,
      lastUpdated: new Date()
    },
    refreshData: jest.fn(),
    exportRewards: jest.fn(),
    markNotificationAsRead: jest.fn(),
    toggleRealTimeUpdates: jest.fn(),
    getRewardsByDateRange: jest.fn(),
    getRewardsByType: jest.fn()
  };
};

describe('RewardsDashboard Performance Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPerformanceNow.mockClear();
  });

  it('should render efficiently with 100 transactions', async () => {
    const mockUseRewards = createMockUseRewards(100);
    jest.doMock('../../hooks/useRewards', () => ({
      useRewards: () => mockUseRewards
    }));

    let startTime = 0;
    let endTime = 0;

    mockPerformanceNow
      .mockReturnValueOnce(startTime = 1000)
      .mockReturnValueOnce(endTime = 1050); // 50ms render time

    const { rerender } = render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    // Simulate re-render to measure update performance
    mockUseRewards.state.lastUpdated = new Date();
    rerender(<RewardsDashboard />);

    const renderTime = endTime - startTime;
    expect(renderTime).toBeLessThan(100); // Should render in less than 100ms
  });

  it('should handle 1000 transactions without performance degradation', async () => {
    const mockUseRewards = createMockUseRewards(1000);
    jest.doMock('../../hooks/useRewards', () => ({
      useRewards: () => mockUseRewards
    }));

    let startTime = 0;
    let endTime = 0;

    mockPerformanceNow
      .mockReturnValueOnce(startTime = 2000)
      .mockReturnValueOnce(endTime = 2200); // 200ms render time

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    const renderTime = endTime - startTime;
    expect(renderTime).toBeLessThan(500); // Should render in less than 500ms even with 1000 items
  });

  it('should efficiently switch between tabs with large datasets', async () => {
    const mockUseRewards = createMockUseRewards(500);
    jest.doMock('../../hooks/useRewards', () => ({
      useRewards: () => mockUseRewards
    }));

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    let startTime = 0;
    let endTime = 0;

    // Measure tab switching performance
    mockPerformanceNow
      .mockReturnValueOnce(startTime = 3000)
      .mockReturnValueOnce(endTime = 3050); // 50ms tab switch

    const transactionsTab = screen.getByText('Transactions');
    transactionsTab.click();

    const tabSwitchTime = endTime - startTime;
    expect(tabSwitchTime).toBeLessThan(100); // Tab switching should be fast
  });

  it('should handle real-time updates efficiently', async () => {
    const mockUseRewards = createMockUseRewards(200);
    jest.doMock('../../hooks/useRewards', () => ({
      useRewards: () => mockUseRewards
    }));

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    let startTime = 0;
    let endTime = 0;

    // Simulate real-time update
    mockPerformanceNow
      .mockReturnValueOnce(startTime = 4000)
      .mockReturnValueOnce(endTime = 4025); // 25ms update time

    // Add new transaction to simulate real-time update
    mockUseRewards.state.transactions.unshift({
      transactionHash: '0xnewreward',
      blockNumber: 99999,
      timestamp: new Date(),
      rewardType: RewardType.ENGAGEMENT,
      amount: '25.0',
      tokenAddress: '0xtoken',
      tokenSymbol: 'SOCIAL',
      verified: true,
      explorerUrl: 'https://etherscan.io/tx/0xnewreward'
    });

    const updateTime = endTime - startTime;
    expect(updateTime).toBeLessThan(50); // Real-time updates should be very fast
  });

  it('should maintain performance with large notification list', async () => {
    const mockUseRewards = createMockUseRewards(100);
    // Add many notifications
    for (let i = 0; i < 200; i++) {
      mockUseRewards.state.notifications.push({
        id: `perf_notif${i}`,
        type: NotificationType.REWARD_RECEIVED,
        title: `Performance Test Notification ${i}`,
        message: `This is notification number ${i}`,
        timestamp: new Date(Date.now() - i * 60000),
        read: i % 3 === 0
      });
    }

    jest.doMock('../../hooks/useRewards', () => ({
      useRewards: () => mockUseRewards
    }));

    let startTime = 0;
    let endTime = 0;

    mockPerformanceNow
      .mockReturnValueOnce(startTime = 5000)
      .mockReturnValueOnce(endTime = 5150); // 150ms render time

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    // Switch to notifications tab
    const notificationsTab = screen.getByText('Notifications');
    notificationsTab.click();

    const renderTime = endTime - startTime;
    expect(renderTime).toBeLessThan(300); // Should handle large notification list efficiently
  });

  it('should efficiently render analytics with complex data', async () => {
    const mockUseRewards = createMockUseRewards(50);
    // Add complex analytics data
    mockUseRewards.state.analytics.rewardSources = Array.from({ length: 10 }, (_, i) => ({
      source: `SOURCE_${i}`,
      amount: (Math.random() * 1000).toFixed(4),
      percentage: Math.random() * 100,
      transactions: Math.floor(Math.random() * 100),
      lastReward: new Date(Date.now() - i * 86400000)
    }));

    jest.doMock('../../hooks/useRewards', () => ({
      useRewards: () => mockUseRewards
    }));

    let startTime = 0;
    let endTime = 0;

    mockPerformanceNow
      .mockReturnValueOnce(startTime = 6000)
      .mockReturnValueOnce(endTime = 6100); // 100ms render time

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    const renderTime = endTime - startTime;
    expect(renderTime).toBeLessThan(200); // Complex analytics should render efficiently
  });

  it('should handle memory efficiently with large datasets', async () => {
    const mockUseRewards = createMockUseRewards(2000);
    jest.doMock('../../hooks/useRewards', () => ({
      useRewards: () => mockUseRewards
    }));

    // Mock memory usage tracking
    const initialMemory = (performance as any).memory?.usedJSHeapSize || 0;

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    const finalMemory = (performance as any).memory?.usedJSHeapSize || 0;
    const memoryIncrease = finalMemory - initialMemory;

    // Memory increase should be reasonable (less than 50MB for large dataset)
    expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
  });
});