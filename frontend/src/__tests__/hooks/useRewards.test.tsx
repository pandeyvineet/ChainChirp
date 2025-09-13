import { renderHook, act, waitFor } from '@testing-library/react';
import { useRewards } from '../../hooks/useRewards';
import { RewardType, NotificationType } from '../../types/rewards';

// Mock useAccount hook
jest.mock('wagmi', () => ({
  useAccount: () => ({
    address: '0x1234567890123456789012345678901234567890'
  })
}));

// Mock useWebSocket hook
const mockSubscribe = jest.fn();
const mockUnsubscribe = jest.fn();
jest.mock('../../hooks/useWebSocket', () => ({
  useWebSocket: () => ({
    subscribe: mockSubscribe,
    unsubscribe: mockUnsubscribe
  })
}));

// Mock fetch
global.fetch = jest.fn();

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
    bestPerformingContent: [],
    rewardTrends: [],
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
    read: false
  }
];

describe('useRewards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (fetch as jest.Mock).mockClear();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useRewards());

    expect(result.current.state).toEqual({
      analytics: null,
      transactions: [],
      notifications: [],
      calculationChanges: [],
      loading: false,
      error: null,
      realTimeEnabled: false,
      lastUpdated: null
    });
  });

  it('should fetch data on mount when address is available', async () => {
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

    const { result } = renderHook(() => useRewards());

    await waitFor(() => {
      expect(result.current.state.loading).toBe(false);
    });

    expect(result.current.state.analytics).toEqual(mockAnalytics);
    expect(result.current.state.transactions).toEqual(mockTransactions);
    expect(result.current.state.notifications).toEqual(mockNotifications);
  });

  it('should handle fetch errors gracefully', async () => {
    (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useRewards());

    await act(async () => {
      await result.current.refreshData();
    });

    await waitFor(() => {
      expect(result.current.state.error).toBe('Network error');
    });
  });

  it('should toggle real-time updates', async () => {
    const { result } = renderHook(() => useRewards());

    act(() => {
      result.current.toggleRealTimeUpdates();
    });

    expect(result.current.state.realTimeEnabled).toBe(true);
    expect(mockSubscribe).toHaveBeenCalledWith(
      'rewards:0x1234567890123456789012345678901234567890',
      expect.any(Function)
    );

    act(() => {
      result.current.toggleRealTimeUpdates();
    });

    expect(result.current.state.realTimeEnabled).toBe(false);
    expect(mockUnsubscribe).toHaveBeenCalledWith(
      'rewards:0x1234567890123456789012345678901234567890'
    );
  });

  it('should mark notification as read', () => {
    const { result } = renderHook(() => useRewards());

    // Set initial state with notifications
    act(() => {
      result.current.state.notifications = mockNotifications;
    });

    act(() => {
      result.current.markNotificationAsRead('notif1');
    });

    expect(result.current.state.notifications[0].read).toBe(true);
  });

  it('should export rewards data', async () => {
    const mockBlob = new Blob(['csv data'], { type: 'text/csv' });
    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(mockBlob)
    });

    // Mock URL.createObjectURL
    global.URL.createObjectURL = jest.fn(() => 'blob:url');
    global.URL.revokeObjectURL = jest.fn();

    // Mock DOM methods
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

    const { result } = renderHook(() => useRewards());

    const exportOptions = {
      format: 'csv' as const,
      dateRange: {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      },
      rewardTypes: [RewardType.ENGAGEMENT],
      includeTransactionHashes: true,
      includeTaxInfo: false
    };

    await act(async () => {
      await result.current.exportRewards(exportOptions);
    });

    expect(fetch).toHaveBeenCalledWith('/api/rewards/export', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userAddress: '0x1234567890123456789012345678901234567890',
        ...exportOptions,
        dateRange: {
          startDate: exportOptions.dateRange.startDate.toISOString(),
          endDate: exportOptions.dateRange.endDate.toISOString()
        }
      }),
    });

    expect(mockClick).toHaveBeenCalled();
  });

  it('should get rewards by date range', async () => {
    const dateRange = {
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-31')
    };

    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockTransactions)
    });

    const { result } = renderHook(() => useRewards());

    let rewards;
    await act(async () => {
      rewards = await result.current.getRewardsByDateRange(dateRange);
    });

    expect(fetch).toHaveBeenCalledWith(
      `/api/rewards/transactions/0x1234567890123456789012345678901234567890?startDate=${dateRange.startDate.toISOString()}&endDate=${dateRange.endDate.toISOString()}`
    );
    expect(rewards).toEqual(mockTransactions);
  });

  it('should get rewards by type', async () => {
    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockTransactions)
    });

    const { result } = renderHook(() => useRewards());

    let rewards;
    await act(async () => {
      rewards = await result.current.getRewardsByType(RewardType.ENGAGEMENT);
    });

    expect(fetch).toHaveBeenCalledWith(
      `/api/rewards/transactions/0x1234567890123456789012345678901234567890?rewardType=${RewardType.ENGAGEMENT}`
    );
    expect(rewards).toEqual(mockTransactions);
  });

  it('should handle real-time reward updates', async () => {
    const { result } = renderHook(() => useRewards());

    act(() => {
      result.current.toggleRealTimeUpdates();
    });

    // Simulate real-time update
    const realtimeCallback = mockSubscribe.mock.calls[0][1];
    const newRewardData = {
      type: 'new_reward',
      transaction: {
        ...mockTransactions[0],
        transactionHash: '0xnewreward',
        amount: '25.0'
      }
    };

    act(() => {
      realtimeCallback(newRewardData);
    });

    expect(result.current.state.transactions[0].transactionHash).toBe('0xnewreward');
    expect(result.current.state.notifications[0].type).toBe(NotificationType.REWARD_RECEIVED);
  });
});