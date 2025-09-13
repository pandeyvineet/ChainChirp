import { useState, useEffect, useCallback, useRef } from 'react';
import {
  RewardAnalytics,
  RewardTransaction,
  RewardProjections,
  PerformanceMetrics,
  TaxReportData,
  RewardVerification,
  RewardExportOptions,
  RewardTransactionFilters,
  RewardNotification,
  RewardAnalyticsState,
  RewardType
} from '../types/rewardAnalytics';
import RewardAnalyticsService from '../services/RewardAnalyticsService';

export const useRewardAnalytics = (userAddress?: string) => {
  const [state, setState] = useState<RewardAnalyticsState>({
    analytics: null,
    transactions: [],
    projections: null,
    performanceMetrics: null,
    taxReportData: null,
    loading: false,
    error: null,
    filters: {},
    notifications: []
  });

  const wsCleanupRef = useRef<(() => void) | null>(null);

  // Fetch comprehensive analytics
  const fetchAnalytics = useCallback(async (address: string) => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const analytics = await RewardAnalyticsService.getRewardAnalytics(address);
      setState(prev => ({ ...prev, analytics, loading: false }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to fetch analytics',
        loading: false
      }));
    }
  }, []);

  // Fetch transaction history with filters
  const fetchTransactions = useCallback(async (
    address: string,
    filters?: RewardTransactionFilters
  ) => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const result = await RewardAnalyticsService.getRewardTransactions(address, filters);
      setState(prev => ({
        ...prev,
        transactions: filters?.offset ? [...prev.transactions, ...result.transactions] : result.transactions,
        filters: { ...prev.filters, ...filters },
        loading: false
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to fetch transactions',
        loading: false
      }));
    }
  }, []);

  // Verify a specific transaction
  const verifyTransaction = useCallback(async (
    address: string,
    transactionHash: string,
    chainId: number
  ): Promise<RewardVerification> => {
    try {
      const verification = await RewardAnalyticsService.verifyRewardTransaction(
        address,
        transactionHash,
        chainId
      );

      // Update transaction in state
      setState(prev => ({
        ...prev,
        transactions: prev.transactions.map(tx =>
          tx.transactionHash === transactionHash
            ? { ...tx, verified: verification.verified }
            : tx
        )
      }));

      return verification;
    } catch (error) {
      throw error;
    }
  }, []);

  // Fetch reward projections
  const fetchProjections = useCallback(async (address: string) => {
    try {
      const projections = await RewardAnalyticsService.getRewardProjections(address);
      setState(prev => ({ ...prev, projections }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to fetch projections'
      }));
    }
  }, []);

  // Fetch performance metrics
  const fetchPerformanceMetrics = useCallback(async (address: string) => {
    try {
      const performanceMetrics = await RewardAnalyticsService.getPerformanceMetrics(address);
      setState(prev => ({ ...prev, performanceMetrics }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to fetch performance metrics'
      }));
    }
  }, []);

  // Generate tax report
  const generateTaxReport = useCallback(async (address: string, year?: number) => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const taxReportData = await RewardAnalyticsService.getTaxReportData(address, year);
      setState(prev => ({ ...prev, taxReportData, loading: false }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to generate tax report',
        loading: false
      }));
    }
  }, []);

  // Export reward data
  const exportRewardData = useCallback(async (
    address: string,
    options: RewardExportOptions
  ): Promise<string> => {
    try {
      const result = await RewardAnalyticsService.exportRewardData(address, options);
      return result.data;
    } catch (error) {
      throw error;
    }
  }, []);

  // Download reward data
  const downloadRewardData = useCallback(async (
    address: string,
    options: RewardExportOptions
  ) => {
    try {
      await RewardAnalyticsService.downloadRewardData(address, options);
      
      // Add success notification
      const notification: RewardNotification = {
        id: Date.now().toString(),
        type: 'projection_update',
        title: 'Export Complete',
        message: `Reward data exported successfully as ${options.format.toUpperCase()}`,
        timestamp: new Date(),
        read: false
      };
      
      setState(prev => ({
        ...prev,
        notifications: [notification, ...prev.notifications]
      }));
    } catch (error) {
      throw error;
    }
  }, []);

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<RewardTransactionFilters>) => {
    setState(prev => ({
      ...prev,
      filters: { ...prev.filters, ...newFilters }
    }));
  }, []);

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
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // Real-time updates
  const subscribeToUpdates = useCallback((address: string) => {
    if (wsCleanupRef.current) {
      wsCleanupRef.current();
    }

    wsCleanupRef.current = RewardAnalyticsService.subscribeToRewardUpdates(
      address,
      (update) => {
        switch (update.type) {
          case 'new_reward':
            // Add new transaction to the list
            setState(prev => ({
              ...prev,
              transactions: [update.data, ...prev.transactions],
              notifications: [{
                id: Date.now().toString(),
                type: 'reward_received',
                title: 'New Reward Received!',
                message: `You received ${RewardAnalyticsService.formatRewardAmount(update.data.amount)} tokens`,
                amount: update.data.amount,
                rewardType: update.data.rewardType,
                timestamp: new Date(),
                read: false,
                actionUrl: `/rewards/transactions/${update.data.transactionHash}`
              }, ...prev.notifications]
            }));
            break;

          case 'verification_update':
            // Update transaction verification status
            setState(prev => ({
              ...prev,
              transactions: prev.transactions.map(tx =>
                tx.transactionHash === update.data.transactionHash
                  ? { ...tx, verified: update.data.verified }
                  : tx
              )
            }));
            break;

          case 'projection_change':
            // Update projections
            setState(prev => ({
              ...prev,
              projections: update.data,
              notifications: [{
                id: Date.now().toString(),
                type: 'projection_update',
                title: 'Earnings Projection Updated',
                message: 'Your reward projections have been recalculated',
                timestamp: new Date(),
                read: false
              }, ...prev.notifications]
            }));
            break;
        }
      }
    );
  }, []);

  // Load initial data when userAddress changes
  useEffect(() => {
    if (userAddress) {
      fetchAnalytics(userAddress);
      fetchTransactions(userAddress);
      subscribeToUpdates(userAddress);
    }

    return () => {
      if (wsCleanupRef.current) {
        wsCleanupRef.current();
      }
    };
  }, [userAddress, fetchAnalytics, fetchTransactions, subscribeToUpdates]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsCleanupRef.current) {
        wsCleanupRef.current();
      }
    };
  }, []);

  // Computed values
  const unreadNotifications = state.notifications.filter(n => !n.read);
  const hasMoreTransactions = state.transactions.length > 0 && state.transactions.length % (state.filters.limit || 100) === 0;

  // Load more transactions
  const loadMoreTransactions = useCallback(() => {
    if (userAddress && hasMoreTransactions && !state.loading) {
      fetchTransactions(userAddress, {
        ...state.filters,
        offset: state.transactions.length
      });
    }
  }, [userAddress, hasMoreTransactions, state.loading, state.filters, state.transactions.length, fetchTransactions]);

  // Refresh all data
  const refreshData = useCallback(() => {
    if (userAddress) {
      fetchAnalytics(userAddress);
      fetchTransactions(userAddress, { ...state.filters, offset: 0 });
      fetchProjections(userAddress);
      fetchPerformanceMetrics(userAddress);
    }
  }, [userAddress, state.filters, fetchAnalytics, fetchTransactions, fetchProjections, fetchPerformanceMetrics]);

  return {
    // State
    ...state,
    unreadNotifications,
    hasMoreTransactions,

    // Actions
    fetchAnalytics,
    fetchTransactions,
    verifyTransaction,
    fetchProjections,
    fetchPerformanceMetrics,
    generateTaxReport,
    exportRewardData,
    downloadRewardData,
    updateFilters,
    markNotificationAsRead,
    clearError,
    loadMoreTransactions,
    refreshData,

    // Utility functions
    formatAmount: RewardAnalyticsService.formatRewardAmount,
    calculateGrowth: RewardAnalyticsService.calculateRewardGrowth,
    getRewardTypeColor: RewardAnalyticsService.getRewardTypeColor,
    getChainName: RewardAnalyticsService.getChainName,
    getExplorerName: RewardAnalyticsService.getBlockchainExplorerName
  };
};