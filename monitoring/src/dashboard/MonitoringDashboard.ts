import { EventEmitter } from 'events';
import { MetricsCollector } from '../services/MetricsCollector';
import { AlertingSystem } from '../services/AlertingSystem';
import { AnalyticsEngine } from '../services/AnalyticsEngine';
import {
  SystemHealthMetrics,
  ChainHealthMetrics,
  PlatformUsageMetrics,
  Alert,
  PlatformInsight
} from '../types/monitoring';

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

export class MonitoringDashboard extends EventEmitter {
  private metricsCollector: MetricsCollector;
  private alertingSystem: AlertingSystem;
  private analyticsEngine: AnalyticsEngine;
  private dashboardData: DashboardData;
  private updateInterval: NodeJS.Timeout | null = null;
  private supportedChains: number[] = [1, 137, 56, 42161, 10]; // Ethereum, Polygon, BSC, Arbitrum, Optimism

  constructor(private config: DashboardConfig) {
    super();
    
    this.metricsCollector = new MetricsCollector({
      collectionIntervalMs: 30000, // 30 seconds
      maxMetricsHistory: config.maxDataPoints,
      enableRealTimeCollection: config.enableRealTimeUpdates
    });

    this.alertingSystem = new AlertingSystem(config.alertingConfig);

    this.analyticsEngine = new AnalyticsEngine({
      retentionPeriodDays: 30,
      insightGenerationIntervalMs: 300000, // 5 minutes
      enableRealTimeAnalytics: config.enableRealTimeUpdates
    });

    this.dashboardData = this.initializeDashboardData();
    this.setupEventListeners();
    this.startDashboardUpdates();
  }

  private initializeDashboardData(): DashboardData {
    return {
      systemHealth: {
        current: {
          timestamp: new Date(),
          cpuUsage: 0,
          memoryUsage: 0,
          diskUsage: 0,
          networkLatency: 0,
          activeConnections: 0,
          errorRate: 0,
          responseTime: 0
        },
        history: [],
        status: 'healthy'
      },
      chainHealth: {
        chains: new Map()
      },
      platformMetrics: {
        current: {
          timestamp: new Date(),
          dailyActiveUsers: 0,
          monthlyActiveUsers: 0,
          totalPosts: 0,
          totalEngagements: 0,
          totalTokensDistributed: '0',
          totalNFTsMinted: 0,
          totalStaked: '0',
          bridgeVolume: '0',
          marketplaceVolume: '0'
        },
        history: [],
        trends: {
          userGrowth: 0,
          engagementGrowth: 0,
          contentGrowth: 0
        }
      },
      alerts: {
        active: [],
        recent: [],
        statistics: {
          totalAlerts: 0,
          activeAlerts: 0,
          alertsBySeverity: { low: 0, medium: 0, high: 0, critical: 0 },
          averageResolutionTime: 0
        }
      },
      insights: [],
      performance: {
        averageResponseTime: 0,
        errorRate: 0,
        throughput: 0,
        uptime: 100
      }
    };
  }

  private setupEventListeners(): void {
    // Metrics collector events
    this.metricsCollector.on('systemMetrics', (metrics: SystemHealthMetrics) => {
      this.updateSystemHealth(metrics);
      this.alertingSystem.checkSystemMetrics(metrics);
    });

    this.metricsCollector.on('chainMetrics', (metrics: ChainHealthMetrics) => {
      this.updateChainHealth(metrics);
      this.alertingSystem.checkChainMetrics(metrics);
    });

    this.metricsCollector.on('platformMetrics', (metrics: PlatformUsageMetrics) => {
      this.updatePlatformMetrics(metrics);
      this.analyticsEngine.addPlatformMetrics(metrics);
    });

    this.metricsCollector.on('userEngagement', (metrics: any) => {
      this.analyticsEngine.addUserMetrics(metrics.userId, metrics);
    });

    this.metricsCollector.on('performance', (metrics: any) => {
      this.analyticsEngine.addPerformanceMetrics(metrics);
      this.updatePerformanceMetrics(metrics);
    });

    this.metricsCollector.on('error', (error: any) => {
      this.alertingSystem.checkErrorMetrics(error);
    });

    // Alerting system events
    this.alertingSystem.on('alert', (alert: Alert) => {
      this.addAlert(alert);
      this.emit('alert', alert);
    });

    this.alertingSystem.on('alertResolved', (alert: Alert) => {
      this.removeAlert(alert);
      this.emit('alertResolved', alert);
    });

    // Analytics engine events
    this.analyticsEngine.on('insightsGenerated', (insights: PlatformInsight[]) => {
      this.dashboardData.insights = insights;
      this.emit('insightsUpdated', insights);
    });
  }

  private startDashboardUpdates(): void {
    if (this.config.enableRealTimeUpdates) {
      this.updateInterval = setInterval(() => {
        this.updateDashboard();
      }, this.config.refreshIntervalMs);
    }
  }

  private async updateDashboard(): Promise<void> {
    try {
      // Collect system metrics
      await this.metricsCollector.collectSystemMetrics();

      // Collect chain metrics for all supported chains
      for (const chainId of this.supportedChains) {
        await this.metricsCollector.collectChainMetrics(chainId);
      }

      // Collect platform metrics
      await this.metricsCollector.collectPlatformMetrics();

      // Update alert statistics
      this.dashboardData.alerts.statistics = this.alertingSystem.getAlertStatistics();

      // Generate insights
      await this.analyticsEngine.generateInsights();

      this.emit('dashboardUpdated', this.dashboardData);
    } catch (error) {
      console.error('Error updating dashboard:', error);
      this.emit('dashboardError', error);
    }
  }

  private updateSystemHealth(metrics: SystemHealthMetrics): void {
    this.dashboardData.systemHealth.current = metrics;
    this.dashboardData.systemHealth.history.push(metrics);
    
    // Trim history
    if (this.dashboardData.systemHealth.history.length > this.config.maxDataPoints) {
      this.dashboardData.systemHealth.history.shift();
    }

    // Determine health status
    this.dashboardData.systemHealth.status = this.determineSystemHealthStatus(metrics);
    
    this.emit('systemHealthUpdated', this.dashboardData.systemHealth);
  }

  private updateChainHealth(metrics: ChainHealthMetrics): void {
    if (!this.dashboardData.chainHealth.chains.has(metrics.chainId)) {
      this.dashboardData.chainHealth.chains.set(metrics.chainId, {
        current: metrics,
        history: [],
        status: 'healthy'
      });
    }

    const chainData = this.dashboardData.chainHealth.chains.get(metrics.chainId)!;
    chainData.current = metrics;
    chainData.history.push(metrics);
    
    // Trim history
    if (chainData.history.length > this.config.maxDataPoints) {
      chainData.history.shift();
    }

    // Determine health status
    chainData.status = this.determineChainHealthStatus(metrics);
    
    this.emit('chainHealthUpdated', { chainId: metrics.chainId, data: chainData });
  }

  private updatePlatformMetrics(metrics: PlatformUsageMetrics): void {
    const previous = this.dashboardData.platformMetrics.current;
    this.dashboardData.platformMetrics.current = metrics;
    this.dashboardData.platformMetrics.history.push(metrics);
    
    // Trim history
    if (this.dashboardData.platformMetrics.history.length > this.config.maxDataPoints) {
      this.dashboardData.platformMetrics.history.shift();
    }

    // Calculate trends
    if (previous.dailyActiveUsers > 0) {
      this.dashboardData.platformMetrics.trends.userGrowth = 
        ((metrics.dailyActiveUsers - previous.dailyActiveUsers) / previous.dailyActiveUsers) * 100;
    }

    if (previous.totalEngagements > 0) {
      this.dashboardData.platformMetrics.trends.engagementGrowth = 
        ((metrics.totalEngagements - previous.totalEngagements) / previous.totalEngagements) * 100;
    }

    if (previous.totalPosts > 0) {
      this.dashboardData.platformMetrics.trends.contentGrowth = 
        ((metrics.totalPosts - previous.totalPosts) / previous.totalPosts) * 100;
    }

    this.emit('platformMetricsUpdated', this.dashboardData.platformMetrics);
  }

  private updatePerformanceMetrics(metrics: any): void {
    // Update performance data based on recent metrics
    const recentMetrics = this.metricsCollector.getPerformanceMetrics(100); // Last 100 requests
    
    if (recentMetrics.length > 0) {
      this.dashboardData.performance.averageResponseTime = 
        recentMetrics.reduce((sum, m) => sum + m.responseTime, 0) / recentMetrics.length;
      
      this.dashboardData.performance.errorRate = 
        (recentMetrics.filter(m => m.statusCode >= 400).length / recentMetrics.length) * 100;
      
      this.dashboardData.performance.throughput = recentMetrics.length; // Simplified
    }

    this.emit('performanceUpdated', this.dashboardData.performance);
  }

  private addAlert(alert: Alert): void {
    this.dashboardData.alerts.active.push(alert);
    this.dashboardData.alerts.recent.unshift(alert);
    
    // Keep only recent 100 alerts
    if (this.dashboardData.alerts.recent.length > 100) {
      this.dashboardData.alerts.recent = this.dashboardData.alerts.recent.slice(0, 100);
    }

    this.emit('alertAdded', alert);
  }

  private removeAlert(alert: Alert): void {
    this.dashboardData.alerts.active = this.dashboardData.alerts.active.filter(a => a.id !== alert.id);
    this.emit('alertRemoved', alert);
  }

  private determineSystemHealthStatus(metrics: SystemHealthMetrics): 'healthy' | 'warning' | 'critical' {
    if (metrics.cpuUsage > 90 || metrics.memoryUsage > 90 || metrics.errorRate > 10) {
      return 'critical';
    }
    if (metrics.cpuUsage > 70 || metrics.memoryUsage > 70 || metrics.errorRate > 5 || metrics.responseTime > 2000) {
      return 'warning';
    }
    return 'healthy';
  }

  private determineChainHealthStatus(metrics: ChainHealthMetrics): 'healthy' | 'warning' | 'critical' {
    if (!metrics.isHealthy || metrics.rpcLatency > 10000) {
      return 'critical';
    }
    if (metrics.rpcLatency > 5000 || metrics.failedTransactions > metrics.transactionCount * 0.1) {
      return 'warning';
    }
    return 'healthy';
  }

  // Public API methods
  public getDashboardData(): DashboardData {
    return this.dashboardData;
  }

  public async getAnalyticsReport(timeRange: { start: Date; end: Date }): Promise<any> {
    return await this.analyticsEngine.generateReport(timeRange);
  }

  public async getUserInsights(userId: string): Promise<any> {
    return await this.analyticsEngine.getUserBehaviorInsights(userId);
  }

  public getAlerts(filter?: { severity?: Alert['severity']; active?: boolean }): Alert[] {
    let alerts = filter?.active ? this.dashboardData.alerts.active : this.dashboardData.alerts.recent;
    
    if (filter?.severity) {
      alerts = alerts.filter(alert => alert.severity === filter.severity);
    }

    return alerts;
  }

  public acknowledgeAlert(alertId: string, acknowledgedBy: string): void {
    this.alertingSystem.acknowledgeAlert(alertId, acknowledgedBy);
  }

  public resolveAlert(alertId: string, resolvedBy?: string): void {
    this.alertingSystem.resolveAlert(alertId, resolvedBy);
  }

  public addAlertRule(rule: any): void {
    this.alertingSystem.addAlertRule(rule);
  }

  public updateAlertRule(ruleId: string, updates: any): void {
    this.alertingSystem.updateAlertRule(ruleId, updates);
  }

  public removeAlertRule(ruleId: string): void {
    this.alertingSystem.removeAlertRule(ruleId);
  }

  public getAlertRules(): any[] {
    return this.alertingSystem.getAlertRules();
  }

  public async executeAnalyticsQuery(query: any): Promise<any> {
    return await this.analyticsEngine.executeQuery(query);
  }

  public recordUserEngagement(userId: string, engagement: any): void {
    this.metricsCollector.recordUserEngagement(userId, engagement);
  }

  public recordError(error: any): void {
    this.metricsCollector.recordError(error);
  }

  public recordPerformance(performance: any): void {
    this.metricsCollector.recordPerformance(performance);
  }

  public getSystemHealth(): any {
    return this.dashboardData.systemHealth;
  }

  public getChainHealth(chainId?: number): any {
    if (chainId) {
      return this.dashboardData.chainHealth.chains.get(chainId);
    }
    return Object.fromEntries(this.dashboardData.chainHealth.chains);
  }

  public getPlatformMetrics(): any {
    return this.dashboardData.platformMetrics;
  }

  public getInsights(): PlatformInsight[] {
    return this.dashboardData.insights;
  }

  public getPerformanceMetrics(): any {
    return this.dashboardData.performance;
  }

  public async exportData(format: 'json' | 'csv', timeRange?: { start: Date; end: Date }): Promise<string> {
    const data = {
      systemHealth: this.dashboardData.systemHealth.history,
      chainHealth: Object.fromEntries(
        Array.from(this.dashboardData.chainHealth.chains.entries()).map(([chainId, data]) => [
          chainId,
          data.history
        ])
      ),
      platformMetrics: this.dashboardData.platformMetrics.history,
      alerts: this.dashboardData.alerts.recent,
      insights: this.dashboardData.insights
    };

    if (format === 'json') {
      return JSON.stringify(data, null, 2);
    } else {
      // Convert to CSV format (simplified)
      return this.convertToCSV(data);
    }
  }

  private convertToCSV(data: any): string {
    // Simplified CSV conversion - would need proper implementation
    const headers = ['timestamp', 'metric', 'value'];
    const rows = [headers.join(',')];
    
    // Add system health data
    data.systemHealth.forEach((metric: SystemHealthMetrics) => {
      rows.push(`${metric.timestamp.toISOString()},cpuUsage,${metric.cpuUsage}`);
      rows.push(`${metric.timestamp.toISOString()},memoryUsage,${metric.memoryUsage}`);
      rows.push(`${metric.timestamp.toISOString()},responseTime,${metric.responseTime}`);
    });

    return rows.join('\n');
  }

  public destroy(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }

    this.metricsCollector.destroy();
    this.removeAllListeners();
  }
}