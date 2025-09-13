import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RewardsDashboard } from '../../components/Rewards/RewardsDashboard';
import { RewardType, NotificationType } from '../../types/rewards';

// Mock the useRewards hook
const mockUseRewards = {
  state: {
    analytics: {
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
          }
        ],
        rewardTrends: [
          {
            date: new Date('2024-01-15'),
            amount: '50.0',
            rewardType: RewardType.ENGAGEMENT
          }
        ],
        engagementEfficiency: 75.5
      }
    },
    transactions: [
      {
        transactionHash: '0xabcd1234',
        blockNumber: 12345,
        timestamp: new Date('2024-01-15'),
        rewardType: RewardType.ENGAGEMENT,
        amount: '10.5',
        tokenAddress: '0xtoken',
        tokenSymbol: 'SOCIAL',
        verified: true,
        explorerUrl: 'https://etherscan.io/tx/0xabcd1234'
      }
    ],
    notifications: [
      {
        id: 'notif1',
        type: NotificationType.REWARD_RECEIVED,
        title: 'New Reward!',
        message: 'You received 10.5 SOCIAL tokens',
        amount: '10.5',
        tokenSymbol: 'SOCIAL',
        timestamp: new Date('2024-01-15'),
        read: false
      }
    ],
    calculationChanges: [
      {
        id: 'change1',
        changeType: 'rate_update',
        description: 'Updated engagement reward rate',
        effectiveDate: new Date('2024-01-01'),
        newValue: '0.1',
        impact: 'positive',
        notified: true
      }
    ],
    loading: false,
    error: null,
    realTimeEnabled: false,
    lastUpdated: new Date('2024-01-15T10:00:00Z')
  },
  refreshData: jest.fn(),
  exportRewards: jest.fn(),
  markNotificationAsRead: jest.fn(),
  toggleRealTimeUpdates: jest.fn(),
  getRewardsByDateRange: jest.fn(),
  getRewardsByType: jest.fn()
};

jest.mock('../../hooks/useRewards', () => ({
  useRewards: () => mockUseRewards
}));

describe('RewardsDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render dashboard with analytics data', () => {
    render(<RewardsDashboard />);

    expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Track your earnings and reward history transparently')).toBeInTheDocument();
    expect(screen.getByText('1000.5')).toBeInTheDocument(); // Total earned
    expect(screen.getByText('200.0')).toBeInTheDocument(); // Monthly projection
  });

  it('should display last updated timestamp', () => {
    render(<RewardsDashboard />);

    expect(screen.getByText(/Last updated:/)).toBeInTheDocument();
  });

  it('should show loading state', () => {
    const loadingState = {
      ...mockUseRewards.state,
      loading: true,
      analytics: null
    };

    jest.mocked(mockUseRewards).state = loadingState;

    render(<RewardsDashboard />);

    expect(screen.getByRole('status')).toBeInTheDocument(); // LoadingSpinner
  });

  it('should show error state with retry option', () => {
    const errorState = {
      ...mockUseRewards.state,
      error: 'Failed to load rewards data'
    };

    jest.mocked(mockUseRewards).state = errorState;

    render(<RewardsDashboard />);

    expect(screen.getByText('Failed to load rewards data')).toBeInTheDocument();
    
    const retryButton = screen.getByText('Retry');
    fireEvent.click(retryButton);
    
    expect(mockUseRewards.refreshData).toHaveBeenCalled();
  });

  it('should toggle real-time updates', () => {
    render(<RewardsDashboard />);

    const realTimeButton = screen.getByText(/Real-time/);
    fireEvent.click(realTimeButton);

    expect(mockUseRewards.toggleRealTimeUpdates).toHaveBeenCalled();
  });

  it('should refresh data when refresh button is clicked', () => {
    render(<RewardsDashboard />);

    const refreshButton = screen.getByText('Refresh');
    fireEvent.click(refreshButton);

    expect(mockUseRewards.refreshData).toHaveBeenCalled();
  });

  it('should open export modal when export button is clicked', () => {
    render(<RewardsDashboard />);

    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);

    expect(screen.getByText('Export Reward Data')).toBeInTheDocument();
  });

  it('should switch between tabs', () => {
    render(<RewardsDashboard />);

    // Check initial tab (Overview)
    expect(screen.getByText('Overview')).toHaveClass('border-blue-500');

    // Switch to Transactions tab
    const transactionsTab = screen.getByText('Transactions');
    fireEvent.click(transactionsTab);

    expect(transactionsTab).toHaveClass('border-blue-500');
  });

  it('should display notification count in tab', () => {
    render(<RewardsDashboard />);

    const notificationsTab = screen.getByText('Notifications');
    expect(notificationsTab.parentElement).toHaveTextContent('1'); // 1 unread notification
  });

  it('should display transaction count in tab', () => {
    render(<RewardsDashboard />);

    const transactionsTab = screen.getByText('Transactions');
    expect(transactionsTab.parentElement).toHaveTextContent('1'); // 1 transaction
  });

  it('should show real-time indicator when enabled', () => {
    const realTimeState = {
      ...mockUseRewards.state,
      realTimeEnabled: true
    };

    jest.mocked(mockUseRewards).state = realTimeState;

    render(<RewardsDashboard />);

    expect(screen.getByText('Real-time On')).toBeInTheDocument();
  });

  it('should handle export modal close', async () => {
    render(<RewardsDashboard />);

    // Open export modal
    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);

    expect(screen.getByText('Export Reward Data')).toBeInTheDocument();

    // Close modal
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);

    await waitFor(() => {
      expect(screen.queryByText('Export Reward Data')).not.toBeInTheDocument();
    });
  });

  it('should handle export functionality', async () => {
    mockUseRewards.exportRewards.mockResolvedValue('blob:url');

    render(<RewardsDashboard />);

    // Open export modal
    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);

    // Trigger export
    const exportDataButton = screen.getByText('Export Data');
    fireEvent.click(exportDataButton);

    await waitFor(() => {
      expect(mockUseRewards.exportRewards).toHaveBeenCalled();
    });
  });

  it('should render analytics panel in overview tab', () => {
    render(<RewardsDashboard />);

    // Should show analytics by default
    expect(screen.getByText('Total Earned')).toBeInTheDocument();
    expect(screen.getByText('Monthly Projection')).toBeInTheDocument();
    expect(screen.getByText('Engagement Rewards')).toBeInTheDocument();
    expect(screen.getByText('Staking Rewards')).toBeInTheDocument();
  });

  it('should render transaction history in transactions tab', () => {
    render(<RewardsDashboard />);

    // Switch to transactions tab
    const transactionsTab = screen.getByText('Transactions');
    fireEvent.click(transactionsTab);

    expect(screen.getByText('0xabcd12...cd1234')).toBeInTheDocument();
    expect(screen.getByText('SOCIAL')).toBeInTheDocument();
  });

  it('should render notifications in notifications tab', () => {
    render(<RewardsDashboard />);

    // Switch to notifications tab
    const notificationsTab = screen.getByText('Notifications');
    fireEvent.click(notificationsTab);

    expect(screen.getByText('New Reward!')).toBeInTheDocument();
    expect(screen.getByText('You received 10.5 SOCIAL tokens')).toBeInTheDocument();
  });

  it('should render calculation changes in changes tab', () => {
    render(<RewardsDashboard />);

    // Switch to changes tab
    const changesTab = screen.getByText('Calculation Changes');
    fireEvent.click(changesTab);

    expect(screen.getByText('Rate Update')).toBeInTheDocument();
    expect(screen.getByText('Updated engagement reward rate')).toBeInTheDocument();
  });
});