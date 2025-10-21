import { EventEmitter } from 'events';
import { UserEngagementMetrics, PlatformUsageMetrics, PerformanceMetrics } from '../types/monitoring';
export interface AnalyticsQuery {
    metric: string;
    timeRange: {
        start: Date;
        end: Date;
    };
    groupBy?: 'hour' | 'day' | 'week' | 'month';
    filters?: Record<string, any>;
    aggregation?: 'sum' | 'avg' | 'min' | 'max' | 'count';
}
export interface AnalyticsResult {
    query: AnalyticsQuery;
    data: Array<{
        timestamp: Date;
        value: number;
        metadata?: Record<string, any>;
    }>;
    summary: {
        total: number;
        average: number;
        min: number;
        max: number;
        count: number;
    };
}
export interface UserBehaviorInsight {
    userId: string;
    engagementScore: number;
    retentionRate: number;
    averageSessionDuration: number;
    preferredContentTypes: string[];
    mostActiveChains: number[];
    stakingBehavior: {
        totalStaked: string;
        averageStakeDuration: number;
        preferredPools: string[];
    };
    marketplaceBehavior: {
        totalPurchases: number;
        totalSales: number;
        averageTransactionValue: string;
    };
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
export declare class AnalyticsEngine extends EventEmitter {
    private config;
    private userMetrics;
    private platformMetrics;
    private performanceMetrics;
    private growthMetrics;
    private insights;
    constructor(config: {
        retentionPeriodDays: number;
        insightGenerationIntervalMs: number;
        enableRealTimeAnalytics: boolean;
    });
    addUserMetrics(userId: string, metrics: UserEngagementMetrics): void;
    addPlatformMetrics(metrics: PlatformUsageMetrics): void;
    addPerformanceMetrics(metrics: PerformanceMetrics): void;
    executeQuery(query: AnalyticsQuery): Promise<AnalyticsResult>;
    getUserBehaviorInsights(userId: string): Promise<UserBehaviorInsight | null>;
    generateInsights(): Promise<PlatformInsight[]>;
    private generateGrowthInsights;
    private generateEngagementInsights;
    private generatePerformanceInsights;
    private generateRevenueInsights;
    getInsights(): PlatformInsight[];
    getInsightsByType(type: PlatformInsight['type']): PlatformInsight[];
    generateReport(timeRange: {
        start: Date;
        end: Date;
    }): Promise<{
        summary: {
            totalUsers: number;
            totalPosts: number;
            totalEngagements: number;
            totalRevenue: string;
        };
        growth: {
            userGrowth: number;
            contentGrowth: number;
            engagementGrowth: number;
            revenueGrowth: number;
        };
        insights: PlatformInsight[];
        topUsers: Array<{
            userId: string;
            score: number;
        }>;
        performance: {
            averageResponseTime: number;
            errorRate: number;
            uptime: number;
        };
    }>;
    private getUserMetricsForQuery;
    private getPlatformMetricsForQuery;
    private getPerformanceMetricsForQuery;
    private extractTimestamp;
    private matchesFilters;
    private groupData;
    private getGroupKey;
    private aggregateData;
    private extractMetricValue;
    private trimOldData;
}
//# sourceMappingURL=AnalyticsEngine.d.ts.map