import { EventEmitter } from 'events';
import {
  SystemHealthMetrics,
  ChainHealthMetrics,
  UserEngagementMetrics,
  PlatformUsageMetrics,
  ErrorMetrics,
  PerformanceMetrics
} from '../types/monitoring';

export class MetricsCollector extends EventEmitter {
  private systemMetrics: SystemHealthMetrics[] = [];
  private chainMetrics: Map<number, ChainHealthMetrics[]> = new Map();
  private userMetrics: Map<string, UserEngagementMetrics[]> = new Map();
  private platformMetrics: PlatformUsageMetrics[] = [];
  private errorMetrics: ErrorMetrics[] = [];
  private performanceMetrics: PerformanceMetrics[] = [];
  private collectionInterval: NodeJS.Timeout | null = null;

  constructor(private config: {
    collectionIntervalMs: number;
    maxMetricsHistory: number;
    enableRealTimeCollection: boolean;
  }) {
    super();
    this.startCollection();
  }

  private startCollection(): void {
    if (this.config.enableRealTimeCollection) {
      this.collectionInterval = setInterval(() => {
        this.collectSystemMetrics();
        // Collect metrics for common chains
        [1, 137, 56, 42161, 10].forEach(chainId => {
          this.collectChainMetrics(chainId);
        });
        this.collectPlatformMetrics();
      }, this.config.collectionIntervalMs);
    }
  }

  public async collectSystemMetrics(): Promise<SystemHealthMetrics> {
    const metrics: SystemHealthMetrics = {
      timestamp: new Date(),
      cpuUsage: await this.getCPUUsage(),
      memoryUsage: await this.getMemoryUsage(),
      diskUsage: await this.getDiskUsage(),
      networkLatency: await this.getNetworkLatency(),
      activeConnections: await this.getActiveConnections(),
      errorRate: await this.getErrorRate(),
      responseTime: await this.getAverageResponseTime()
    };

    this.systemMetrics.push(metrics);
    this.trimMetricsHistory(this.systemMetrics);
    this.emit('systemMetrics', metrics);

    return metrics;
  }

  public async collectChainMetrics(chainId: number): Promise<ChainHealthMetrics> {
    const metrics: ChainHealthMetrics = {
      chainId,
      chainName: this.getChainName(chainId),
      blockHeight: await this.getBlockHeight(chainId),
      gasPrice: await this.getGasPrice(chainId),
      isHealthy: await this.checkChainHealth(chainId),
      lastBlockTime: await this.getLastBlockTime(chainId),
      rpcLatency: await this.getRPCLatency(chainId),
      transactionCount: await this.getTransactionCount(chainId),
      failedTransactions: await this.getFailedTransactionCount(chainId)
    };

    if (!this.chainMetrics.has(chainId)) {
      this.chainMetrics.set(chainId, []);
    }
    
    const chainHistory = this.chainMetrics.get(chainId)!;
    chainHistory.push(metrics);
    this.trimMetricsHistory(chainHistory);
    
    this.emit('chainMetrics', metrics);
    return metrics;
  }

  public recordUserEngagement(userId: string, engagement: Partial<UserEngagementMetrics>): void {
    if (!this.userMetrics.has(userId)) {
      this.userMetrics.set(userId, []);
    }

    const userHistory = this.userMetrics.get(userId)!;
    const existingMetrics = userHistory[userHistory.length - 1];
    
    const metrics: UserEngagementMetrics = {
      userId,
      sessionDuration: engagement.sessionDuration || 0,
      postsCreated: (existingMetrics?.postsCreated || 0) + (engagement.postsCreated || 0),
      engagements: (existingMetrics?.engagements || 0) + (engagement.engagements || 0),
      tokensEarned: engagement.tokensEarned || existingMetrics?.tokensEarned || '0',
      nftsMinted: (existingMetrics?.nftsMinted || 0) + (engagement.nftsMinted || 0),
      stakingActivity: (existingMetrics?.stakingActivity || 0) + (engagement.stakingActivity || 0),
      bridgeTransactions: (existingMetrics?.bridgeTransactions || 0) + (engagement.bridgeTransactions || 0),
      marketplaceActivity: (existingMetrics?.marketplaceActivity || 0) + (engagement.marketplaceActivity || 0)
    };

    userHistory.push(metrics);
    this.trimMetricsHistory(userHistory);
    this.emit('userEngagement', metrics);
  }

  public async collectPlatformMetrics(): Promise<PlatformUsageMetrics> {
    const metrics: PlatformUsageMetrics = {
      timestamp: new Date(),
      dailyActiveUsers: await this.getDailyActiveUsers(),
      monthlyActiveUsers: await this.getMonthlyActiveUsers(),
      totalPosts: await this.getTotalPosts(),
      totalEngagements: await this.getTotalEngagements(),
      totalTokensDistributed: await this.getTotalTokensDistributed(),
      totalNFTsMinted: await this.getTotalNFTsMinted(),
      totalStaked: await this.getTotalStaked(),
      bridgeVolume: await this.getBridgeVolume(),
      marketplaceVolume: await this.getMarketplaceVolume()
    };

    this.platformMetrics.push(metrics);
    this.trimMetricsHistory(this.platformMetrics);
    this.emit('platformMetrics', metrics);

    return metrics;
  }

  public recordError(error: Omit<ErrorMetrics, 'errorId' | 'timestamp' | 'count'>): void {
    const errorId = this.generateErrorId(error);
    const existingError = this.errorMetrics.find(e => e.errorId === errorId);

    if (existingError) {
      existingError.count++;
      existingError.timestamp = new Date();
    } else {
      const errorMetrics: ErrorMetrics = {
        ...error,
        errorId,
        timestamp: new Date(),
        count: 1
      };
      
      this.errorMetrics.push(errorMetrics);
      this.trimMetricsHistory(this.errorMetrics);
    }

    this.emit('error', error);
  }

  public recordPerformance(performance: Omit<PerformanceMetrics, 'timestamp'>): void {
    const metrics: PerformanceMetrics = {
      ...performance,
      timestamp: new Date()
    };

    this.performanceMetrics.push(metrics);
    this.trimMetricsHistory(this.performanceMetrics);
    this.emit('performance', metrics);
  }

  // Getter methods for metrics
  public getSystemMetrics(limit?: number): SystemHealthMetrics[] {
    return limit ? this.systemMetrics.slice(-limit) : this.systemMetrics;
  }

  public getChainMetrics(chainId: number, limit?: number): ChainHealthMetrics[] {
    const metrics = this.chainMetrics.get(chainId) || [];
    return limit ? metrics.slice(-limit) : metrics;
  }

  public getUserMetrics(userId: string, limit?: number): UserEngagementMetrics[] {
    const metrics = this.userMetrics.get(userId) || [];
    return limit ? metrics.slice(-limit) : metrics;
  }

  public getPlatformMetrics(limit?: number): PlatformUsageMetrics[] {
    return limit ? this.platformMetrics.slice(-limit) : this.platformMetrics;
  }

  public getErrorMetrics(limit?: number): ErrorMetrics[] {
    return limit ? this.errorMetrics.slice(-limit) : this.errorMetrics;
  }

  public getPerformanceMetrics(limit?: number): PerformanceMetrics[] {
    return limit ? this.performanceMetrics.slice(-limit) : this.performanceMetrics;
  }

  // Private helper methods
  private async getCPUUsage(): Promise<number> {
    // Implementation would use system monitoring libraries
    return Math.random() * 100;
  }

  private async getMemoryUsage(): Promise<number> {
    const used = process.memoryUsage();
    return (used.heapUsed / used.heapTotal) * 100;
  }

  private async getDiskUsage(): Promise<number> {
    // Implementation would check disk usage
    return Math.random() * 100;
  }

  private async getNetworkLatency(): Promise<number> {
    // Implementation would ping external services
    return Math.random() * 1000;
  }

  private async getActiveConnections(): Promise<number> {
    // Implementation would count active connections
    return Math.floor(Math.random() * 1000);
  }

  private async getErrorRate(): Promise<number> {
    const recentErrors = this.errorMetrics.filter(
      e => Date.now() - e.timestamp.getTime() < 60000 // Last minute
    );
    return recentErrors.length;
  }

  private async getAverageResponseTime(): Promise<number> {
    const recentPerformance = this.performanceMetrics.filter(
      p => Date.now() - p.timestamp.getTime() < 60000 // Last minute
    );
    
    if (recentPerformance.length === 0) return 0;
    
    const totalTime = recentPerformance.reduce((sum, p) => sum + p.responseTime, 0);
    return totalTime / recentPerformance.length;
  }

  private getChainName(chainId: number): string {
    const chainNames: Record<number, string> = {
      1: 'Ethereum',
      137: 'Polygon',
      56: 'BSC',
      42161: 'Arbitrum',
      10: 'Optimism'
    };
    return chainNames[chainId] || `Chain ${chainId}`;
  }

  private async getBlockHeight(_chainId: number): Promise<number> {
    // Implementation would query blockchain
    return Math.floor(Math.random() * 1000000);
  }

  private async getGasPrice(_chainId: number): Promise<string> {
    // Implementation would query current gas price
    return (Math.random() * 100).toFixed(2);
  }

  private async checkChainHealth(_chainId: number): Promise<boolean> {
    // Implementation would check chain connectivity
    return Math.random() > 0.1; // 90% healthy
  }

  private async getLastBlockTime(_chainId: number): Promise<Date> {
    // Implementation would get last block timestamp
    return new Date(Date.now() - Math.random() * 60000);
  }

  private async getRPCLatency(_chainId: number): Promise<number> {
    // Implementation would measure RPC response time
    return Math.random() * 1000;
  }

  private async getTransactionCount(_chainId: number): Promise<number> {
    // Implementation would count transactions
    return Math.floor(Math.random() * 10000);
  }

  private async getFailedTransactionCount(_chainId: number): Promise<number> {
    // Implementation would count failed transactions
    return Math.floor(Math.random() * 100);
  }

  private async getDailyActiveUsers(): Promise<number> {
    // Implementation would query user activity
    return Math.floor(Math.random() * 10000);
  }

  private async getMonthlyActiveUsers(): Promise<number> {
    // Implementation would query user activity
    return Math.floor(Math.random() * 50000);
  }

  private async getTotalPosts(): Promise<number> {
    // Implementation would count total posts
    return Math.floor(Math.random() * 1000000);
  }

  private async getTotalEngagements(): Promise<number> {
    // Implementation would count total engagements
    return Math.floor(Math.random() * 5000000);
  }

  private async getTotalTokensDistributed(): Promise<string> {
    // Implementation would sum token distributions
    return (Math.random() * 1000000).toFixed(2);
  }

  private async getTotalNFTsMinted(): Promise<number> {
    // Implementation would count NFTs
    return Math.floor(Math.random() * 100000);
  }

  private async getTotalStaked(): Promise<string> {
    // Implementation would sum staked amounts
    return (Math.random() * 500000).toFixed(2);
  }

  private async getBridgeVolume(): Promise<string> {
    // Implementation would sum bridge volumes
    return (Math.random() * 100000).toFixed(2);
  }

  private async getMarketplaceVolume(): Promise<string> {
    // Implementation would sum marketplace volumes
    return (Math.random() * 50000).toFixed(2);
  }

  private generateErrorId(error: Omit<ErrorMetrics, 'errorId' | 'timestamp' | 'count'>): string {
    const hash = require('crypto')
      .createHash('md5')
      .update(`${error.errorType}-${error.errorMessage}`)
      .digest('hex');
    return hash.substring(0, 8);
  }

  private trimMetricsHistory<T>(metrics: T[]): void {
    if (metrics.length > this.config.maxMetricsHistory) {
      metrics.splice(0, metrics.length - this.config.maxMetricsHistory);
    }
  }

  public destroy(): void {
    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
      this.collectionInterval = null;
    }
    this.removeAllListeners();
  }
}