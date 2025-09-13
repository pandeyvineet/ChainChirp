import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RewardAnalyticsDashboard } from '../../components/RewardAnalytics/RewardAnalyticsDashboard';
import { RewardTransactionHistory } from '../../components/RewardAnalytics/RewardTransactionHistory';
import { TaxReportPanel } from '../../components/RewardAnalytics/TaxReportPanel';
import { RewardProjections } from '../../components/RewardAnalytics/RewardProjections';
import { RewardType } from '../../types/rewardAnalytics';
import { vi } from 'date-fns/locale';

// Mock wagmi
jest.mock('wagmi', () => ({
  useAccount: () => ({
    address: '0x1234567890123456789012345678901234567890'
  })
}));

// Mock the reward analytics hook
const mockUseRewardAnalytics = jest.fn();
jest.mock('../../hooks/useRewardAnalytics', () => ({
  useRewardAnalytics: mockUseRewardAnalytics
}));

// Mock data
const mockAnalytics = {
  totalEarned: '1000000000000000000000',
  engagementRewards: '300000000000000000000',
  stakingRewards: '400000000000000000000',
  creatorRewards: '200000000000000000000',
  curatorRewards: '100000000000000000000',
  projectedMonthlyEarnings: '500000000000000000000',
  rewardSources: [
    {
      source: 'post_creation',
      amount: '200000000000000000000',
      percentage: 20,
      transactionCount: 10,
      averageAmount: '20000000000000000000',
      trend: 'increasing' as const
    }
  ],
  performanceMetrics: {
    dailyAverageRewards: '33333333333333333333',
    weeklyGrowthRate: 15.5,
    monthlyGrowthRate: 25.2,
    bestPerformingContent: ['post_123', 'post_456'],
    engagementEfficiency: 85.5,
    stakingAPY: 12.5
  },
  taxReportData: {
    totalIncome: '1000000000000000000000',
    deductibleExpenses: '50000000000000000000',
    capitalGains: '100000000000000000000',
    reportPeriod: {
      start: new Date('2024-01-01'),
      end: new Date('2024-12-31')
    },
    rewardsByMonth: [
      {
        month: '2024-01',
        totalRewards: '100000000000000000000',
        rewardTypes: {
          [RewardType.ENGAGEMENT]: '30000000000000000000',
          [RewardType.STAKING]: '40000000000000000000',
          [RewardType.CREATOR]: '30000000000000000000'
        },
        averageTokenPrice: '500000000000000000',
        fiatValue: '50000000000000000000'
      }
    ]
  }
};

const mockTransactions = [
  {
    transactionHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
    blockNumber: 12345678,
    timestamp: new Date('2024-01-15T10:30:00Z'),
    rewardType: RewardType.ENGAGEMENT,
    amount: '50000000000000000000',
    tokenAddress: '0x1111111111111111111111111111111111111111',
    relatedContent: 'post_123',
    verified: true,
    chainId: 137,
    gasUsed: '21000',
    gasPrice: '20000000000',
    blockchainLink: 'https://polygonscan.com/tx/0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890'
  }
];

const mockProjections = {
  daily: '33333333333333333333',
  weekly: '233333333333333333333',
  monthly: '1000000000000000000000',
  yearly: '12000000000000000000000'
};

describe('RewardAnalyticsDashboard', () => {
  beforeEach(() => {
    mockUseRewardAnalytics.mockReturnValue({
      analytics: mockAnalytics,
      transactions: mockTransactions,
      projections: mockProjections,
      performanceMetrics: mockAnalytics.performanceMetrics,
      taxReportData: mockAnalytics.taxReportData,
      loading: false,
      error: null,
      unreadNotifications: [],
      refreshData: jest.fn(),
      clearError: jest.fn(),
      markNotificationAsRead: jest.fn(),
      downloadRewardData: jest.fn(),
      generateTaxReport: jest.fn(),
      loadMoreTransactions: jest.fn(),
      hasMoreTransactions: false
    });
  });

  it('renders dashboard with analytics data', () => {
    render(<RewardAnalyticsDashboard />);
    
    expect(screen.getByText('Reward Analytics')).toBeInTheDocument();
    expect(screen.getByText('Track your earnings, verify transactions, and analyze performance')).toBeInTheDocument();
  });

  it('displays overview cards with correct data', () => {
    render(<RewardAnalyticsDashboard />);
    
    // Check if overview cards are rendered
    expect(screen.getByText('Overview')).toBeInTheDocument();
  });

  it('switches between tabs correctly', () => {
    render(<RewardAnalyticsDashboard />);
    
    // Click on transactions tab
    fireEvent.click(screen.getByText('Transactions'));
    expect(screen.getByText('Transaction History')).toBeInTheDocument();
    
    // Click on performance tab
    fireEvent.click(screen.getByText('Performance'));
    
    // Click on tax report tab
    fireEvent.click(screen.getByText('Tax Report'));
  });

  it('handles refresh button click', () => {
    const mockRefreshData = jest.fn();
    mockUseRewardAnalytics.mockReturnValue({
      analytics: mockAnalytics,
      transactions: mockTransactions,
      projections: mockProjections,
      performanceMetrics: mockAnalytics.performanceMetrics,
      taxReportData: mockAnalytics.taxReportData,
      loading: false,
      error: null,
      unreadNotifications: [],
      refreshData: mockRefreshData,
      clearError: jest.fn(),
      markNotificationAsRead: jest.fn(),
      downloadRewardData: jest.fn(),
      generateTaxReport: jest.fn(),
      loadMoreTransactions: jest.fn(),
      hasMoreTransactions: false
    });

    render(<RewardAnalyticsDashboard />);
    
    fireEvent.click(screen.getByText('Refresh'));
    expect(mockRefreshData).toHaveBeenCalled();
  });

  it('shows loading state when no analytics data', () => {
    mockUseRewardAnalytics.mockReturnValue({
      analytics: null,
      transactions: [],
      projections: null,
      performanceMetrics: null,
      taxReportData: null,
      loading: true,
      error: null,
      unreadNotifications: [],
      refreshData: jest.fn(),
      clearError: jest.fn(),
      markNotificationAsRead: jest.fn(),
      downloadRewardData: jest.fn(),
      generateTaxReport: jest.fn(),
      loadMoreTransactions: jest.fn(),
      hasMoreTransactions: false
    });

    render(<RewardAnalyticsDashboard />);
    
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('shows error state when there is an error', () => {
    const mockClearError = jest.fn();
    mockUseRewardAnalytics.mockReturnValue({
      analytics: null,
      transactions: [],
      projections: null,
      performanceMetrics: null,
      taxReportData: null,
      loading: false,
      error: 'Failed to fetch analytics',
      unreadNotifications: [],
      refreshData: jest.fn(),
      clearError: mockClearError,
      markNotificationAsRead: jest.fn(),
      downloadRewardData: jest.fn(),
      generateTaxReport: jest.fn(),
      loadMoreTransactions: jest.fn(),
      hasMoreTransactions: false
    });

    render(<RewardAnalyticsDashboard />);
    
    expect(screen.getByText('Failed to fetch analytics')).toBeInTheDocument();
    
    // Test retry functionality
    fireEvent.click(screen.getByText('Try again'));
    expect(mockClearError).toHaveBeenCalled();
  });

  it('shows connect wallet message when no address', () => {
    vi.mocked(require('wagmi').useAccount).mockReturnValue({
      address: undefined
    });

    render(<RewardAnalyticsDashboard />);
    
    expect(screen.getByText('Connect Your Wallet')).toBeInTheDocument();
    expect(screen.getByText('Please connect your wallet to view reward analytics')).toBeInTheDocument();
  });
});

describe('RewardTransactionHistory', () => {
  const mockProps = {
    transactions: mockTransactions,
    loading: false,
    onLoadMore: jest.fn(),
    onVerifyTransaction: jest.fn(),
    onUpdateFilters: jest.fn(),
    hasMore: false
  };

  it('renders transaction history with data', () => {
    render(<RewardTransactionHistory {...mockProps} />);
    
    expect(screen.getByText('Transaction History')).toBeInTheDocument();
    expect(screen.getByText('1 transaction')).toBeInTheDocument();
  });

  it('displays transaction details correctly', () => {
    render(<RewardTransactionHistory {...mockProps} />);
    
    // Check transaction hash (truncated)
    expect(screen.getByText(/0xabcdef12/)).toBeInTheDocument();
    
    // Check reward type
    expect(screen.getByText('engagement')).toBeInTheDocument();
    
    // Check verification status
    expect(screen.getByText('Verified')).toBeInTheDocument();
  });

  it('handles filter changes', () => {
    const mockUpdateFilters = jest.fn();
    render(<RewardTransactionHistory {...mockProps} onUpdateFilters={mockUpdateFilters} />);
    
    // Change reward type filter
    const rewardTypeSelect = screen.getByDisplayValue('All Types');
    fireEvent.change(rewardTypeSelect, { target: { value: RewardType.ENGAGEMENT } });
    
    expect(mockUpdateFilters).toHaveBeenCalledWith({
      rewardType: RewardType.ENGAGEMENT
    });
  });

  it('handles transaction verification', async () => {
    const mockVerifyTransaction = jest.fn().mockResolvedValue({});
    render(<RewardTransactionHistory {...mockProps} onVerifyTransaction={mockVerifyTransaction} />);
    
    // For unverified transactions, there should be a verify button
    const unverifiedTransaction = {
      ...mockTransactions[0],
      verified: false
    };
    
    render(<RewardTransactionHistory {...mockProps} transactions={[unverifiedTransaction]} />);
    
    const verifyButton = screen.getByText('Verify');
    fireEvent.click(verifyButton);
    
    await waitFor(() => {
      expect(mockVerifyTransaction).toHaveBeenCalledWith(
        unverifiedTransaction.transactionHash,
        unverifiedTransaction.chainId
      );
    });
  });

  it('shows empty state when no transactions', () => {
    render(<RewardTransactionHistory {...mockProps} transactions={[]} />);
    
    expect(screen.getByText('No transactions found')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    render(<RewardTransactionHistory {...mockProps} loading={true} transactions={[]} />);
    
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('handles load more functionality', () => {
    const mockLoadMore = jest.fn();
    render(<RewardTransactionHistory {...mockProps} onLoadMore={mockLoadMore} hasMore={true} />);
    
    fireEvent.click(screen.getByText('Load More'));
    expect(mockLoadMore).toHaveBeenCalled();
  });
});

describe('TaxReportPanel', () => {
  const mockProps = {
    taxData: mockAnalytics.taxReportData,
    onGenerateReport: jest.fn(),
    onExportReport: jest.fn(),
    loading: false
  };

  it('renders tax report with data', () => {
    render(<TaxReportPanel {...mockProps} />);
    
    expect(screen.getByText('Tax Report')).toBeInTheDocument();
    expect(screen.getByText('Total Income')).toBeInTheDocument();
    expect(screen.getByText('Deductible Expenses')).toBeInTheDocument();
    expect(screen.getByText('Capital Gains')).toBeInTheDocument();
  });

  it('handles year selection and report generation', async () => {
    const mockGenerateReport = jest.fn().mockResolvedValue({});
    render(<TaxReportPanel {...mockProps} onGenerateReport={mockGenerateReport} />);
    
    // Change year
    const yearSelect = screen.getByDisplayValue('2025');
    fireEvent.change(yearSelect, { target: { value: '2024' } });
    
    // Generate report
    fireEvent.click(screen.getByText('Generate Report'));
    
    await waitFor(() => {
      expect(mockGenerateReport).toHaveBeenCalledWith(2024);
    });
  });

  it('handles export functionality', () => {
    const mockExportReport = jest.fn();
    render(<TaxReportPanel {...mockProps} onExportReport={mockExportReport} />);
    
    // Export CSV
    fireEvent.click(screen.getByText('Export CSV'));
    expect(mockExportReport).toHaveBeenCalledWith(2025, 'csv');
    
    // Export PDF
    fireEvent.click(screen.getByText('Export PDF'));
    expect(mockExportReport).toHaveBeenCalledWith(2025, 'pdf');
  });

  it('shows monthly breakdown details', () => {
    render(<TaxReportPanel {...mockProps} />);
    
    expect(screen.getByText('Monthly Breakdown')).toBeInTheDocument();
    expect(screen.getByText('January 2024')).toBeInTheDocument();
  });

  it('toggles details view', () => {
    render(<TaxReportPanel {...mockProps} />);
    
    const toggleButton = screen.getByText('Show Details');
    fireEvent.click(toggleButton);
    
    expect(screen.getByText('Hide Details')).toBeInTheDocument();
  });

  it('shows empty state when no tax data', () => {
    render(<TaxReportPanel {...mockProps} taxData={null} />);
    
    expect(screen.getByText('No tax report generated')).toBeInTheDocument();
  });

  it('shows loading state during report generation', () => {
    render(<TaxReportPanel {...mockProps} loading={true} />);
    
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner in button
  });
});

describe('RewardProjections', () => {
  const mockProps = {
    projections: mockProjections,
    performanceMetrics: mockAnalytics.performanceMetrics
  };

  it('renders projections with data', () => {
    render(<RewardProjections {...mockProps} />);
    
    expect(screen.getByText('Reward Projections')).toBeInTheDocument();
    expect(screen.getByText('Daily')).toBeInTheDocument();
    expect(screen.getByText('Weekly')).toBeInTheDocument();
    expect(screen.getByText('Monthly')).toBeInTheDocument();
    expect(screen.getByText('Yearly')).toBeInTheDocument();
  });

  it('displays performance metrics', () => {
    render(<RewardProjections {...mockProps} />);
    
    expect(screen.getByText('Growth Trends')).toBeInTheDocument();
    expect(screen.getByText('+15.5%')).toBeInTheDocument(); // Weekly growth
    expect(screen.getByText('+25.2%')).toBeInTheDocument(); // Monthly growth
  });

  it('shows projection accuracy disclaimer', () => {
    render(<RewardProjections {...mockProps} />);
    
    expect(screen.getByText('Projection Accuracy')).toBeInTheDocument();
    expect(screen.getByText(/Projections are based on your recent activity/)).toBeInTheDocument();
  });

  it('shows empty state when no projections', () => {
    render(<RewardProjections projections={null} performanceMetrics={null} />);
    
    expect(screen.getByText('No projections available')).toBeInTheDocument();
  });

  it('formats amounts correctly', () => {
    render(<RewardProjections {...mockProps} />);
    
    // Check if amounts are formatted with proper decimals
    expect(screen.getByText(/33\.33/)).toBeInTheDocument(); // Daily projection
  });

  it('displays USD estimates', () => {
    render(<RewardProjections {...mockProps} />);
    
    // Check for USD conversion (mock rate)
    expect(screen.getByText(/\$16\.67/)).toBeInTheDocument(); // Daily USD estimate
  });
});