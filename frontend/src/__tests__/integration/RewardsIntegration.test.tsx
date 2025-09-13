import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RewardsDashboard } from '../../components/Rewards/RewardsDashboard';
import { RewardType, NotificationType } from '../../types/rewards';

// Mock WebSocket for real-time updates
const mockWebSocket = {
  send: jest.fn(),
  close: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn()
};

global.WebSocket = jest.fn(() => mockWebSocket) as any;

// Mock fetch for API calls
global.fetch = jest.fn();

// Mock URL.createObjectURL for export functionality
global.URL.createObjectURL = jest.fn(() => 'blob:url');
global.URL.revokeObjectURL = jest.fn();

// Mock DOM methods for export
const mockClick = jest.fn();
const mockAppendChild = jest.fn();
const mockRemoveChild = jest.fn();

document.createElement = jest.fn(() => ({
  href: '',
  download: '',
  click: mockClick
})) as any;

document.body.appendChild = mockAppendChild;
document.body.removeChild = mockRemoveChild;

// Mock useAccount hook
jest.mock('wagmi', () => ({
  useAccount: () => ({
    address: '0x1234567890123456789012345678901234567890'
  })
}));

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
};

const mockTransactions = [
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
];

const mockNotifications = [
  {
    id: 'notif1',
    type: NotificationType.REWARD_RECEIVED,
    title: 'New Reward!',
    message: 'You received 10.5 SOCIAL tokens',
    amount: '10.5',
    tokenSymbol: 'SOCIAL',
    timestamp: new Date('2024-01-15'),
    read: false,
    actionUrl: 'https://etherscan.io/tx/0xabcd1234'
  }
];

describe('Rewards Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (fetch as jest.Mock).mockClear();
  });

  it('should complete full dashboard workflow', async () => {
    // Mock API responses
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAnalytics)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockTransactions)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockNotifications)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      });

    render(<RewardsDashboard />);

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    // Verify analytics are displayed
    expect(screen.getByText('1000.5')).toBeInTheDocument();
    expect(screen.getByText('200.0')).toBeInTheDocument();

    // Switch to transactions tab
    const transactionsTab = screen.getByText('Transactions');
    fireEvent.click(transactionsTab);

    // Verify transaction data is displayed
    await waitFor(() => {
      expect(screen.getByText('0xabcd12...cd1234')).toBeInTheDocument();
    });

    // Switch to notifications tab
    const notificationsTab = screen.getByText('Notifications');
    fireEvent.click(notificationsTab);

    // Verify notification data is displayed
    await waitFor(() => {
      expect(screen.getByText('New Reward!')).toBeInTheDocument();
    });

    // Mark notification as read
    const markReadButton = screen.getByText('Mark as Read');
    fireEvent.click(markReadButton);

    // Verify notification is marked as read
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/rewards/notifications/notif1/read', {
        method: 'PATCH'
      });
    });
  });

  it('should handle real-time updates end-to-end', async () => {
    // Mock initial API responses
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAnalytics)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockTransactions)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      });

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    // Enable real-time updates
    const realTimeButton = screen.getByText(/Real-time/);
    fireEvent.click(realTimeButton);

    // Verify real-time is enabled
    expect(screen.getByText('Real-time On')).toBeInTheDocument();

    // Simulate WebSocket connection and message
    const wsEventListener = mockWebSocket.addEventListener.mock.calls.find(
      call => call[0] === 'message'
    )?.[1];

    if (wsEventListener) {
      const newRewardEvent = {
        data: JSON.stringify({
          type: 'new_reward',
          transaction: {
            transactionHash: '0xnewreward',
            blockNumber: 99999,
            timestamp: new Date().toISOString(),
            rewardType: RewardType.ENGAGEMENT,
            amount: '25.0',
            tokenAddress: '0xtoken',
            tokenSymbol: 'SOCIAL',
            verified: true,
            explorerUrl: 'https://etherscan.io/tx/0xnewreward'
          }
        })
      };

      wsEventListener(newRewardEvent);

      // Verify new transaction appears in the list
      fireEvent.click(screen.getByText('Transactions'));
      await waitFor(() => {
        expect(screen.getByText('0xnewrew...reward')).toBeInTheDocument();
      });

      // Verify notification was created
      fireEvent.click(screen.getByText('Notifications'));
      await waitFor(() => {
        expect(screen.getByText('New Reward Received!')).toBeInTheDocument();
      });
    }
  });

  it('should complete export workflow', async () => {
    // Mock initial API responses
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAnalytics)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockTransactions)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      });

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    // Open export modal
    const exportButton = screen.getByText('Export Data');
    fireEvent.click(exportButton);

    expect(screen.getByText('Export Reward Data')).toBeInTheDocument();

    // Configure export options
    const csvOption = screen.getByText('CSV');
    fireEvent.click(csvOption);

    // Set date range
    const startDateInput = screen.getByLabelText('Start Date');
    fireEvent.change(startDateInput, { target: { value: '2024-01-01' } });

    const endDateInput = screen.getByLabelText('End Date');
    fireEvent.change(endDateInput, { target: { value: '2024-01-31' } });

    // Select reward types
    const engagementCheckbox = screen.getByLabelText(/engagement/i);
    fireEvent.click(engagementCheckbox);

    // Enable additional options
    const includeHashesCheckbox = screen.getByLabelText(/transaction hashes/i);
    fireEvent.click(includeHashesCheckbox);

    const includeTaxCheckbox = screen.getByLabelText(/tax reporting/i);
    fireEvent.click(includeTaxCheckbox);

    // Mock export API response
    const mockBlob = new Blob(['csv data'], { type: 'text/csv' });
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      blob: () => Promise.resolve(mockBlob)
    });

    // Trigger export
    const exportDataButton = screen.getAllByText('Export Data')[1]; // Second one is in modal
    fireEvent.click(exportDataButton);

    // Verify export API call
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/rewards/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userAddress: '0x1234567890123456789012345678901234567890',
          format: 'csv',
          dateRange: {
            startDate: '2024-01-01T00:00:00.000Z',
            endDate: '2024-01-31T00:00:00.000Z'
          },
          rewardTypes: [RewardType.ENGAGEMENT],
          includeTransactionHashes: true,
          includeTaxInfo: true
        }),
      });
    });

    // Verify download was triggered
    expect(mockClick).toHaveBeenCalled();
    expect(mockAppendChild).toHaveBeenCalled();
    expect(mockRemoveChild).toHaveBeenCalled();
  });

  it('should handle error states gracefully', async () => {
    // Mock API error
    (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    render(<RewardsDashboard />);

    // Wait for error state
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });

    // Verify retry functionality
    const retryButton = screen.getByText('Retry');
    
    // Mock successful retry
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAnalytics)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockTransactions)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      });

    fireEvent.click(retryButton);

    // Verify data loads after retry
    await waitFor(() => {
      expect(screen.getByText('1000.5')).toBeInTheDocument();
    });
  });

  it('should handle blockchain explorer links', async () => {
    // Mock initial API responses
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAnalytics)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockTransactions)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockNotifications)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      });

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    // Switch to transactions tab
    const transactionsTab = screen.getByText('Transactions');
    fireEvent.click(transactionsTab);

    // Verify explorer link is present and clickable
    await waitFor(() => {
      const explorerLink = screen.getByText('0xabcd12...cd1234');
      expect(explorerLink).toHaveAttribute('href', 'https://etherscan.io/tx/0xabcd1234');
      expect(explorerLink).toHaveAttribute('target', '_blank');
    });

    // Check notification explorer link
    const notificationsTab = screen.getByText('Notifications');
    fireEvent.click(notificationsTab);

    await waitFor(() => {
      const notificationLink = screen.getByRole('link');
      expect(notificationLink).toHaveAttribute('href', 'https://etherscan.io/tx/0xabcd1234');
    });
  });

  it('should handle pagination in transaction history', async () => {
    // Create large transaction dataset
    const largeTransactionSet = Array.from({ length: 50 }, (_, i) => ({
      transactionHash: `0x${i.toString(16).padStart(64, '0')}`,
      blockNumber: 12345 + i,
      timestamp: new Date(Date.now() - i * 86400000),
      rewardType: RewardType.ENGAGEMENT,
      amount: (Math.random() * 100).toFixed(4),
      tokenAddress: '0xtoken',
      tokenSymbol: 'SOCIAL',
      verified: true,
      explorerUrl: `https://etherscan.io/tx/0x${i.toString(16).padStart(64, '0')}`
    }));

    // Mock API responses
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAnalytics)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(largeTransactionSet)
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      });

    render(<RewardsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Rewards Dashboard')).toBeInTheDocument();
    });

    // Switch to transactions tab
    const transactionsTab = screen.getByText('Transactions');
    fireEvent.click(transactionsTab);

    // Verify pagination controls appear
    await waitFor(() => {
      expect(screen.getByText('Next')).toBeInTheDocument();
      expect(screen.getByText('Previous')).toBeInTheDocument();
    });

    // Test pagination
    const nextButton = screen.getByText('Next');
    fireEvent.click(nextButton);

    // Verify page changed
    await waitFor(() => {
      expect(screen.getByText('Page 2')).toBeInTheDocument();
    });
  });
});