import { useState, useEffect, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { useWebSocket } from './useWebSocket';
import {
  RewardAnalytics,
  RewardTransaction,
  RewardNotification,
  RewardCalculationChange,
  RewardDashboardState,
  ExportOptions,
  DateRange,
  RewardType,
  NotificationType
} from '../types/rewards';

interface UseRewardsReturn {
  state: RewardDashboardState;
  refreshData: () => Promise<void>;
  exportRewards: (options: ExportOptions) => Promise<string>;
  markNotificationAsRead: (notificationId: string) => void;
  toggleRealTimeUpdates: () => void;
  getRewardsByDateRange: (dateRange: DateRange) => Promise<RewardTransaction[]>;
  getRewardsByType: (rewardType: RewardType) => Promise<RewardTransaction[]>;
}

export const useRewards = (): UseRewardsReturn => {
  const { address } = useAccount();
  const { subscribe, unsubscribe } = useWebSocket();

  const [state, setState] = useState<RewardDashboardState>({
    analytics: null,
    transactions: [],
    notifications: [],
    calculationChanges: [],
    loading: false,
    error: null,
    realTimeEnabled: false,
    lastUpdated: null
  });

  // Fetch reward analytics
  const fetchAnalytics = useCallback(async (): Promise<RewardAnalytics | null> => {
    if (!address) return null;

    try {
      const response = await fetch(`/api/rewards/analytics/${address}`);
      if (!response.ok) throw new Error('Failed to fetch analytics');
      return await response.json();
    } catch (error) {
      console.error('Error fetching reward analytics:', error);
      throw error;
    }
  }, [address]);

  // Fetch reward transactions
  const fetchTransactions = useCallback(async (): Promise<RewardTransaction[]> => {
    if (!address) return [];

    try {
      const response = await fetch(`/api/rewards/transactions/${address}`);
      if (!response.ok) throw new Error('Failed to fetch transactions');
      const data = await response.json();
      
      // Add explorer URLs to transactions
      return data.map((tx: any) => ({
        ...tx,
        timestamp: new Date(tx.timestamp),
        explorerUrl: getExplorerUrl(tx.transactionHash, tx.chainId)
      }));
    } catch (error) {
      console.error('Error fetching reward transactions:', error);
      throw error;
    }
  }, [address]);

  // Fetch notifications
  const fetchNotifications = useCallback(async (): Promise<RewardNotification[]> => {
    if (!address) return [];

    try {
      const response = await fetch(`/api/rewards/notifications/${address}`);
      if (!response.ok) throw new Error('Failed to fetch notifications');
      const data = await response.json();
      
      return data.map((notification: any) => ({
        ...notification,
        timestamp: new Date(notification.timestamp)
      }));
    } catch (error) {
      console.error('Error fetching notifications:', error);
      throw error;
    }
  }, [address]);

  // Fetch calculation changes
  const fetchCalculationChanges = useCallback(async (): Promise<RewardCalculationChange[]> => {
    try {
      const response = await fetch('/api/rewards/calculation-changes');
      if (!response.ok) throw new Error('Failed to fetch calculation changes');
      const data = await response.json();
      
      return data.map((change: any) => ({
        ...change,
        effectiveDate: new Date(change.effectiveDate)
      }));
    } catch (error) {
      console.error('Error fetching calculation changes:', error);
      throw error;
    }
  }, []);

  // Refresh all data
  const refreshData = useCallback(async () => {
    if (!address) return;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const [analytics, transactions, notifications, calculationChanges] = await Promise.all([
        fetchAnalytics(),
        fetchTransactions(),
        fetchNotifications(),
        fetchCalculationChanges()
      ]);

      setState(prev => ({
        ...prev,
        analytics,
        transactions,
        notifications,
        calculationChanges,
        loading: false,
        lastUpdated: new Date()
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }));
    }
  }, [address, fetchAnalytics, fetchTransactions, fetchNotifications, fetchCalculationChanges]);

  // Export rewards data
  const exportRewards = useCallback(async (options: ExportOptions): Promise<string> => {
    if (!address) throw new Error('No wallet connected');

    try {
      const response = await fetch('/api/rewards/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userAddress: address,
          ...options,
          dateRange: {
            startDate: options.dateRange.startDate.toISOString(),
            endDate: options.dateRange.endDate.toISOString()
          }
        }),
      });

      if (!response.ok) throw new Error('Failed to export rewards');
      
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      
      // Trigger download
      const a = document.createElement('a');
      a.href = url;
      a.download = `rewards-export-${Date.now()}.${options.format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      return url;
    } catch (error) {
      console.error('Error exporting rewards:', error);
      throw error;
    }
  }, [address]);

  // Mark notification as read
  const markNotificationAsRead = useCallback((notificationId: string) => {
    setState(prev => ({
      ...prev,
      notifications: prev.notifications.map(notification =>
        notification.id === notificationId
          ? { ...notification, read: true }
          : notification
      )
    }));

    // Update on server
    fetch(`/api/rewards/notifications/${notificationId}/read`, {
      method: 'PATCH'
    }).catch(console.error);
  }, []);

  // Toggle real-time updates
  const toggleRealTimeUpdates = useCallback(() => {
    setState(prev => {
      const newRealTimeEnabled = !prev.realTimeEnabled;
      
      if (newRealTimeEnabled && address) {
        // Subscribe to real-time updates
        subscribe(`rewards:${address}`, (data) => {
          if (data.type === 'new_reward') {
            setState(current => ({
              ...current,
              transactions: [data.transaction, ...current.transactions],
              notifications: [
                {
                  id: `reward_${Date.now()}`,
                  type: NotificationType.REWARD_RECEIVED,
                  title: 'New Reward Received!',
                  message: `You received ${data.transaction.amount} ${data.transaction.tokenSymbol}`,
                  amount: data.transaction.amount,
                  tokenSymbol: data.transaction.tokenSymbol,
                  timestamp: new Date(),
                  read: false,
                  actionUrl: data.transaction.explorerUrl
                },
                ...current.notifications
              ]
            }));
          } else if (data.type === 'analytics_update') {
            setState(current => ({
              ...current,
              analytics: data.analytics,
              lastUpdated: new Date()
            }));
          }
        });
      } else {
        // Unsubscribe from real-time updates
        unsubscribe(`rewards:${address}`);
      }

      return { ...prev, realTimeEnabled: newRealTimeEnabled };
    });
  }, [address, subscribe, unsubscribe]);

  // Get rewards by date range
  const getRewardsByDateRange = useCallback(async (dateRange: DateRange): Promise<RewardTransaction[]> => {
    if (!address) return [];

    try {
      const response = await fetch(`/api/rewards/transactions/${address}?` + new URLSearchParams({
        startDate: dateRange.startDate.toISOString(),
        endDate: dateRange.endDate.toISOString()
      }));
      
      if (!response.ok) throw new Error('Failed to fetch rewards by date range');
      const data = await response.json();
      
      return data.map((tx: any) => ({
        ...tx,
        timestamp: new Date(tx.timestamp),
        explorerUrl: getExplorerUrl(tx.transactionHash, tx.chainId)
      }));
    } catch (error) {
      console.error('Error fetching rewards by date range:', error);
      throw error;
    }
  }, [address]);

  // Get rewards by type
  const getRewardsByType = useCallback(async (rewardType: RewardType): Promise<RewardTransaction[]> => {
    if (!address) return [];

    try {
      const response = await fetch(`/api/rewards/transactions/${address}?rewardType=${rewardType}`);
      if (!response.ok) throw new Error('Failed to fetch rewards by type');
      const data = await response.json();
      
      return data.map((tx: any) => ({
        ...tx,
        timestamp: new Date(tx.timestamp),
        explorerUrl: getExplorerUrl(tx.transactionHash, tx.chainId)
      }));
    } catch (error) {
      console.error('Error fetching rewards by type:', error);
      throw error;
    }
  }, [address]);

  // Initial data load
  useEffect(() => {
    if (address) {
      refreshData();
    }
  }, [address, refreshData]);

  // Cleanup real-time subscriptions
  useEffect(() => {
    return () => {
      if (address && state.realTimeEnabled) {
        unsubscribe(`rewards:${address}`);
      }
    };
  }, [address, state.realTimeEnabled, unsubscribe]);

  return {
    state,
    refreshData,
    exportRewards,
    markNotificationAsRead,
    toggleRealTimeUpdates,
    getRewardsByDateRange,
    getRewardsByType
  };
};

// Helper function to get blockchain explorer URL
const getExplorerUrl = (txHash: string, chainId: number): string => {
  const explorers: Record<number, string> = {
    1: 'https://etherscan.io/tx/',
    137: 'https://polygonscan.com/tx/',
    56: 'https://bscscan.com/tx/',
    42161: 'https://arbiscan.io/tx/',
    10: 'https://optimistic.etherscan.io/tx/'
  };

  return `${explorers[chainId] || 'https://etherscan.io/tx/'}${txHash}`;
};