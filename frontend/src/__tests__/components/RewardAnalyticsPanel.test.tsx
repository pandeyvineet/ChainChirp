import React from 'react';
import { render, screen } from '@testing-library/react';
import { RewardAnalyticsPanel } from '../../components/Rewards/RewardAnalyticsPanel';
import { RewardType } from '../../types/rewards';

const mockAnalytics = {
  totalEarned: '1000.5',
  engagementRewards: '500.25',
  stakingRewards: '300.15',
  creatorRewards: '150.1',
  curatorRewards: '50.0',
  nftRewards: '0.0',
  projectedMonthlyEarnings: '200.0',
  rewardSources: [
    {
      source: 'POST_CREATION',
      amount: '500.0',
      percentage: 50,
      transactions: 10,
      lastReward: new Date('2024-01-15')
    },
    {
      source: 'LIKES_RECEIVED',
      amount: '300.0',
      percentage: 30,
      transactions: 15,
      lastReward: new Date('2024-01-14')
    }
  ],
  performanceMetrics: {
    totalTransactions: 25,
    averageRewardPerTransaction: '40.02',
    bestPerformingContent: [
      {
        contentId: 'content1',
        contentType: 'text',
        totalRewards: '100.0',
        engagementScore: 85.5,
        createdAt: new Date('2024-01-10')
      },
      {
        contentId: 'content2',
        contentType: 'image',
        totalRewards: '75.5',
        engagementScore: 72.3,
        createdAt: new Date('2024-01-12')
      }
    ],
    rewardTrends: [
      {
        date: new Date('2024-01-15'),
        amount: '50.0',
        rewardType: RewardType.ENGAGEMENT
      },
      {
        date: new Date('2024-01-14'),
        amount: '35.0',
        rewardType: RewardType.STAKING
      }
    ],
    engagementEfficiency: 75.5
  }
};

describe('RewardAnalyticsPanel', () => {
  it('should render loading state', () => {
    render(<RewardAnalyticsPanel analytics={null} loading={true} />);

    expect(screen.getByRole('status')).toBeInTheDocument(); // LoadingSpinner
  });

  it('should render empty state when no analytics data', () => {
    render(<RewardAnalyticsPanel analytics={null} loading={false} />);

    expect(screen.getByText('No Reward Data Available')).toBeInTheDocument();
    expect(screen.getByText('Start creating content and engaging to earn your first rewards!')).toBeInTheDocument();
  });

  it('should render analytics summary cards', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    // Check summary cards
    expect(screen.getByText('Total Earned')).toBeInTheDocument();
    expect(screen.getByText('1000.5')).toBeInTheDocument();

    expect(screen.getByText('Monthly Projection')).toBeInTheDocument();
    expect(screen.getByText('200.0')).toBeInTheDocument();

    expect(screen.getByText('Engagement Rewards')).toBeInTheDocument();
    expect(screen.getByText('500.25')).toBeInTheDocument();

    expect(screen.getByText('Staking Rewards')).toBeInTheDocument();
    expect(screen.getByText('300.15')).toBeInTheDocument();
  });

  it('should format large numbers correctly', () => {
    const largeAnalytics = {
      ...mockAnalytics,
      totalEarned: '1500000.0', // 1.5M
      projectedMonthlyEarnings: '2500.0' // 2.5K
    };

    render(<RewardAnalyticsPanel analytics={largeAnalytics} loading={false} />);

    expect(screen.getByText('1.50M')).toBeInTheDocument();
    expect(screen.getByText('2.50K')).toBeInTheDocument();
  });

  it('should render reward trends chart section', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    expect(screen.getByText('Reward Trends')).toBeInTheDocument();
  });

  it('should render reward sources breakdown section', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    expect(screen.getByText('Reward Sources')).toBeInTheDocument();
  });

  it('should render performance metrics section', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    expect(screen.getByText('Performance Metrics')).toBeInTheDocument();
  });

  it('should render best performing content table', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    expect(screen.getByText('Best Performing Content')).toBeInTheDocument();
    
    // Check table headers
    expect(screen.getByText('Content')).toBeInTheDocument();
    expect(screen.getByText('Type')).toBeInTheDocument();
    expect(screen.getByText('Total Rewards')).toBeInTheDocument();
    expect(screen.getByText('Engagement Score')).toBeInTheDocument();
    expect(screen.getByText('Created')).toBeInTheDocument();

    // Check content data
    expect(screen.getByText('content1...')).toBeInTheDocument();
    expect(screen.getByText('text')).toBeInTheDocument();
    expect(screen.getByText('100.0')).toBeInTheDocument();
    expect(screen.getByText('85.50')).toBeInTheDocument();
  });

  it('should handle empty best performing content', () => {
    const emptyContentAnalytics = {
      ...mockAnalytics,
      performanceMetrics: {
        ...mockAnalytics.performanceMetrics,
        bestPerformingContent: []
      }
    };

    render(<RewardAnalyticsPanel analytics={emptyContentAnalytics} loading={false} />);

    expect(screen.getByText('Best Performing Content')).toBeInTheDocument();
    // Table should still render but with no data rows
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('should display formatted dates correctly', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    // Check if dates are formatted properly in the content table
    const expectedDate = new Date('2024-01-10').toLocaleDateString();
    expect(screen.getByText(expectedDate)).toBeInTheDocument();
  });

  it('should render all reward source breakdown data', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    // The RewardSourceBreakdown component should receive the sources data
    expect(screen.getByText('Reward Sources')).toBeInTheDocument();
  });

  it('should render performance metrics with correct data', () => {
    render(<RewardAnalyticsPanel analytics={mockAnalytics} loading={false} />);

    expect(screen.getByText('Performance Metrics')).toBeInTheDocument();
  });

  it('should handle zero values gracefully', () => {
    const zeroAnalytics = {
      ...mockAnalytics,
      totalEarned: '0.0',
      engagementRewards: '0.0',
      stakingRewards: '0.0',
      nftRewards: '0.0'
    };

    render(<RewardAnalyticsPanel analytics={zeroAnalytics} loading={false} />);

    expect(screen.getAllByText('0.0000')).toHaveLength(4); // All zero values formatted
  });

  it('should render with minimal data', () => {
    const minimalAnalytics = {
      totalEarned: '10.0',
      engagementRewards: '5.0',
      stakingRewards: '3.0',
      creatorRewards: '2.0',
      curatorRewards: '0.0',
      nftRewards: '0.0',
      projectedMonthlyEarnings: '15.0',
      rewardSources: [],
      performanceMetrics: {
        totalTransactions: 1,
        averageRewardPerTransaction: '10.0',
        bestPerformingContent: [],
        rewardTrends: [],
        engagementEfficiency: 50.0
      }
    };

    render(<RewardAnalyticsPanel analytics={minimalAnalytics} loading={false} />);

    expect(screen.getByText('10.0000')).toBeInTheDocument();
    expect(screen.getByText('15.0000')).toBeInTheDocument();
  });
});