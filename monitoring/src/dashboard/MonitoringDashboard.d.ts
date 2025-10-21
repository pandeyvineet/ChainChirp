import { EventEmitter } from 'events';
import { SystemHealthMetrics, ChainHealthMetrics, PlatformUsageMetrics, Alert, PlatformInsight } from '../types/monitoring';
export interface DashboardConfig {
    refreshIntervalMs: number;
    maxDataPoints: number;
    enableRealTimeUpdates: boolean;
    alertingConfig: {
        enableEmailAlerts: boolean;
        enableSlackAlerts: boolean;
        enableWebhookAlerts: boolean;
        emailRecipients: string[];
        slackWebhookUrl?: string;
        webhookUrl?: string;
        maxAlertsPerHour: number;
    };
}
export interface DashboardData {
    systemHealth: {
        current: SystemHealthMetrics;
        history: SystemHealthMetrics[];
        status: 'healthy' | 'warning' | 'critical';
    };
    chainHealth: {
        chains: Map<number, {
            current: ChainHealthMetrics;
            history: ChainHealthMetrics[];
            status: 'healthy' | 'warning' | 'critical';
        }>;
    };
    platformMetrics: {
        current: PlatformUsageMetrics;
        history: PlatformUsageMetrics[];
        trends: {
            userGrowth: number;
            engagementGrowth: number;
            contentGrowth: number;
        };
    };
    alerts: {
        active: Alert[];
        recent: Alert[];
        statistics: {
            totalAlerts: number;
            activeAlerts: number;
            alertsBySeverity: Record<Alert['severity'], number>;
            averageResolutionTime: number;
        };
    };
    insights: PlatformInsight[];
    performance: {
        averageResponseTime: number;
        errorRate: number;
        throughput: number;
        uptime: number;
    };
}
export declare class MonitoringDashboard extends EventEmitter {
    private config;
    private metricsCollector;
    private alertingSystem;
    private analyticsEngine;
    private dashboardData;
    private updateInterval;
    private supportedChains;
    constructor(config: DashboardConfig);
    private initializeDashboardData;
    private setupEventListeners;
    private startDashboardUpdates;
    private updateDashboard;
    private updateSystemHealth;
    private updateChainHealth;
    private updatePlatformMetrics;
    private updatePerformanceMetrics;
    private addAlert;
    private removeAlert;
    private determineSystemHealthStatus;
    private determineChainHealthStatus;
    getDashboardData(): DashboardData;
    getAnalyticsReport(timeRange: {
        start: Date;
        end: Date;
    }): Promise<any>;
    getUserInsights(userId: string): Promise<any>;
    getAlerts(filter?: {
        severity?: Alert['severity'];
        active?: boolean;
    }): Alert[];
    acknowledgeAlert(alertId: string, acknowledgedBy: string): void;
    resolveAlert(alertId: string, resolvedBy?: string): void;
    addAlertRule(rule: any): void;
    updateAlertRule(ruleId: string, updates: any): void;
    removeAlertRule(ruleId: string): void;
    getAlertRules(): any[];
    executeAnalyticsQuery(query: any): Promise<any>;
    recordUserEngagement(userId: string, engagement: any): void;
    recordError(error: any): void;
    recordPerformance(performance: any): void;
    getSystemHealth(): any;
    getChainHealth(chainId?: number): any;
    getPlatformMetrics(): any;
    getInsights(): PlatformInsight[];
    getPerformanceMetrics(): any;
    exportData(format: 'json' | 'csv', timeRange?: {
        start: Date;
        end: Date;
    }): Promise<string>;
    private convertToCSV;
    destroy(): void;
}
//# sourceMappingURL=MonitoringDashboard.d.ts.map