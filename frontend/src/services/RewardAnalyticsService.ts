import {
  RewardAnalytics,
  RewardTransaction,
  RewardProjections,
  PerformanceMetrics,
  TaxReportData,
  RewardVerification,
  RewardExportOptions,
  RewardTransactionFilters
} from '../types/rewardAnalytics';

class RewardAnalyticsService {
  private baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001';

  async getRewardAnalytics(userAddress: string): Promise<RewardAnalytics> {
    const response = await fetch(`${this.baseUrl}/api/rewards/analytics/${userAddress}`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch reward analytics: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch reward analytics');
    }

    return result.data;
  }

  async getRewardTransactions(
    userAddress: string,
    filters?: RewardTransactionFilters
  ): Promise<{
    transactions: RewardTransaction[];
    pagination: {
      limit: number;
      offset: number;
      hasMore: boolean;
    };
  }> {
    const params = new URLSearchParams();
    
    if (filters?.startDate) {
      params.append('startDate', filters.startDate.toISOString());
    }
    if (filters?.endDate) {
      params.append('endDate', filters.endDate.toISOString());
    }
    if (filters?.rewardType) {
      params.append('rewardType', filters.rewardType);
    }
    if (filters?.chainId) {
      params.append('chainId', filters.chainId.toString());
    }
    if (filters?.limit) {
      params.append('limit', filters.limit.toString());
    }
    if (filters?.offset) {
      params.append('offset', filters.offset.toString());
    }

    const url = `${this.baseUrl}/api/rewards/analytics/${userAddress}/transactions?${params.toString()}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch reward transactions: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch reward transactions');
    }

    return {
      transactions: result.data.map((tx: any) => ({
        ...tx,
        timestamp: new Date(tx.timestamp)
      })),
      pagination: result.pagination
    };
  }

  async verifyRewardTransaction(
    userAddress: string,
    transactionHash: string,
    chainId: number
  ): Promise<RewardVerification> {
    const response = await fetch(
      `${this.baseUrl}/api/rewards/analytics/${userAddress}/verify-transaction`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ transactionHash, chainId })
      }
    );
    
    if (!response.ok) {
      throw new Error(`Failed to verify transaction: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to verify transaction');
    }

    return {
      ...result.data,
      details: {
        ...result.data.details,
        timestamp: result.data.details.timestamp ? new Date(result.data.details.timestamp) : undefined
      }
    };
  }

  async getRewardProjections(userAddress: string): Promise<RewardProjections> {
    const response = await fetch(`${this.baseUrl}/api/rewards/analytics/${userAddress}/projections`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch reward projections: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch reward projections');
    }

    return result.data;
  }

  async getPerformanceMetrics(userAddress: string): Promise<PerformanceMetrics> {
    const response = await fetch(`${this.baseUrl}/api/rewards/analytics/${userAddress}/performance`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch performance metrics: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch performance metrics');
    }

    return result.data;
  }

  async getTaxReportData(userAddress: string, year?: number): Promise<TaxReportData> {
    const params = year ? `?year=${year}` : '';
    const response = await fetch(`${this.baseUrl}/api/rewards/analytics/${userAddress}/tax-report${params}`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch tax report data: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch tax report data');
    }

    return {
      ...result.data,
      reportPeriod: {
        start: new Date(result.data.reportPeriod.start),
        end: new Date(result.data.reportPeriod.end)
      }
    };
  }

  async exportRewardData(
    userAddress: string,
    options: RewardExportOptions
  ): Promise<{ data: string; filename: string }> {
    const params = new URLSearchParams();
    params.append('format', options.format);
    
    if (options.startDate) {
      params.append('startDate', options.startDate.toISOString());
    }
    if (options.endDate) {
      params.append('endDate', options.endDate.toISOString());
    }
    if (options.includeVerification) {
      params.append('includeVerification', 'true');
    }

    const url = `${this.baseUrl}/api/rewards/analytics/${userAddress}/export?${params.toString()}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Failed to export reward data: ${response.statusText}`);
    }

    if (response.headers.get('content-type')?.includes('application/json')) {
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.error || 'Failed to export reward data');
      }
      return {
        data: result.data,
        filename: result.filename
      };
    } else {
      // Direct file download
      const data = await response.text();
      const contentDisposition = response.headers.get('content-disposition');
      const filename = contentDisposition?.match(/filename="(.+)"/)?.[1] || 
        `rewards_${userAddress}_${new Date().toISOString().split('T')[0]}.${options.format}`;
      
      return { data, filename };
    }
  }

  async downloadRewardData(
    userAddress: string,
    options: RewardExportOptions
  ): Promise<void> {
    const { data, filename } = await this.exportRewardData(userAddress, options);
    
    const blob = new Blob([data], {
      type: options.format === 'json' ? 'application/json' : 'text/csv'
    });
    
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  // Real-time updates via WebSocket
  subscribeToRewardUpdates(
    userAddress: string,
    callback: (update: {
      type: 'new_reward' | 'verification_update' | 'projection_change';
      data: any;
    }) => void
  ): () => void {
    const wsUrl = process.env.REACT_APP_WS_URL || 'ws://localhost:3001';
    const ws = new WebSocket(`${wsUrl}/rewards/${userAddress}`);

    ws.onmessage = (event) => {
      try {
        const update = JSON.parse(event.data);
        callback(update);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    // Return cleanup function
    return () => {
      ws.close();
    };
  }

  // Utility methods
  formatRewardAmount(amount: string, decimals: number = 18): string {
    const value = parseFloat(amount) / Math.pow(10, decimals);
    return value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    });
  }

  calculateRewardGrowth(
    current: string,
    previous: string,
    decimals: number = 18
  ): number {
    const currentValue = parseFloat(current) / Math.pow(10, decimals);
    const previousValue = parseFloat(previous) / Math.pow(10, decimals);
    
    if (previousValue === 0) return 0;
    return ((currentValue - previousValue) / previousValue) * 100;
  }

  getRewardTypeColor(rewardType: string): string {
    const colors: Record<string, string> = {
      engagement: '#3B82F6',
      staking: '#10B981',
      creator: '#8B5CF6',
      curator: '#F59E0B',
      referral: '#EF4444',
      governance: '#6366F1'
    };
    return colors[rewardType] || '#6B7280';
  }

  getChainName(chainId: number): string {
    const chains: Record<number, string> = {
      1: 'Ethereum',
      137: 'Polygon',
      56: 'BSC',
      42161: 'Arbitrum',
      10: 'Optimism'
    };
    return chains[chainId] || `Chain ${chainId}`;
  }

  getBlockchainExplorerName(chainId: number): string {
    const explorers: Record<number, string> = {
      1: 'Etherscan',
      137: 'PolygonScan',
      56: 'BscScan',
      42161: 'Arbiscan',
      10: 'Optimistic Etherscan'
    };
    return explorers[chainId] || 'Explorer';
  }
}

export default new RewardAnalyticsService();