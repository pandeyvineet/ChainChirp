export interface SystemHealthMetrics {
    timestamp: Date;
    cpuUsage: number;
    memoryUsage: number;
    diskUsage: number;
    networkLatency: number;
    activeConnections: number;
    errorRate: number;
    responseTime: number;
}
export interface ChainHealthMetrics {
    chainId: number;
    chainName: string;
    blockHeight: number;
    gasPrice: string;
    isHealthy: boolean;
    lastBlockTime: Date;
    rpcLatency: number;
    transactionCount: number;
    failedTransactions: number;
}
export interface UserEngagementMetrics {
    userId: string;
    sessionDuration: number;
    postsCreated: number;
    engagements: number;
    tokensEarned: string;
    nftsMinted: number;
    stakingActivity: number;
    bridgeTransactions: number;
    marketplaceActivity: number;
}
export interface PlatformUsageMetrics {
    timestamp: Date;
    dailyActiveUsers: number;
    monthlyActiveUsers: number;
    totalPosts: number;
    totalEngagements: number;
    totalTokensDistributed: string;
    totalNFTsMinted: number;
    totalStaked: string;
    bridgeVolume: string;
    marketplaceVolume: string;
}
export interface ErrorMetrics {
    errorId: string;
    timestamp: Date;
    errorType: string;
    errorMessage: string;
    stackTrace: string;
    userId?: string;
    chainId?: number;
    severity: 'low' | 'medium' | 'high' | 'critical';
    resolved: boolean;
    count: number;
}
export interface PerformanceMetrics {
    timestamp: Date;
    endpoint: string;
    method: string;
    responseTime: number;
    statusCode: number;
    userAgent?: string;
    chainId?: number;
    gasUsed?: string;
    transactionHash?: string;
}
export interface AlertRule {
    id: string;
    name: string;
    description: string;
    metric: string;
    threshold: number;
    operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
    severity: 'low' | 'medium' | 'high' | 'critical';
    enabled: boolean;
    cooldownPeriod: number;
    lastTriggered?: Date;
}
export interface Alert {
    id: string;
    ruleId: string;
    timestamp: Date;
    severity: 'low' | 'medium' | 'high' | 'critical';
    message: string;
    value: number;
    threshold: number;
    resolved: boolean;
    resolvedAt?: Date;
    acknowledgedBy?: string;
}
export interface GrowthMetrics {
    period: 'daily' | 'weekly' | 'monthly';
    timestamp: Date;
    newUsers: number;
    userRetention: number;
    contentGrowth: number;
    engagementGrowth: number;
    tokenDistributionGrowth: number;
    revenueGrowth: number;
    crossChainActivity: number;
}
export interface PlatformInsight {
    type: 'growth' | 'engagement' | 'performance' | 'revenue';
    title: string;
    description: string;
    value: number;
    change: number;
    trend: 'up' | 'down' | 'stable';
    severity: 'info' | 'warning' | 'critical';
    recommendations: string[];
}
//# sourceMappingURL=monitoring.d.ts.map