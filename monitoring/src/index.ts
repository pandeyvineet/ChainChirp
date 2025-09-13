// Main monitoring system exports
export * from './types/monitoring';
export * from './services/MetricsCollector';
export * from './services/AlertingSystem';
export * from './services/AnalyticsEngine';
export * from './dashboard/MonitoringDashboard';
export * from './reporting/ReportGenerator';

// Main monitoring system class
import { MonitoringDashboard, DashboardConfig } from './dashboard/MonitoringDashboard';
import { ReportGenerator, ReportConfig, ReportType } from './reporting/ReportGenerator';
import { MetricsCollector } from './services/MetricsCollector';
import { AlertingSystem } from './services/AlertingSystem';
import { AnalyticsEngine } from './services/AnalyticsEngine';

export interface MonitoringSystemConfig {
  dashboard: DashboardConfig;
  reporting?: {
    enabled: boolean;
    defaultReports: Array<{
      type: ReportType;
      config: ReportConfig;
    }>;
  };
  storage?: {
    type: 'memory' | 'redis' | 'database';
    connectionString?: string;
  };
}

export class MonitoringSystem {
  private dashboard: MonitoringDashboard;
  private reportGenerator: ReportGenerator;
  private isInitialized = false;

  constructor(private config: MonitoringSystemConfig) {
    this.dashboard = new MonitoringDashboard(config.dashboard);
    this.reportGenerator = new ReportGenerator(
      this.dashboard['analyticsEngine'], // Access private property
      this.dashboard
    );
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      throw new Error('Monitoring system is already initialized');
    }

    // Setup default scheduled reports if enabled
    if (this.config.reporting?.enabled && this.config.reporting.defaultReports) {
      for (const reportConfig of this.config.reporting.defaultReports) {
        this.reportGenerator.scheduleReport(reportConfig.type, reportConfig.config);
      }
    }

    this.isInitialized = true;
  }

  public getDashboard(): MonitoringDashboard {
    return this.dashboard;
  }

  public getReportGenerator(): ReportGenerator {
    return this.reportGenerator;
  }

  public async getSystemStatus(): Promise<{
    status: 'healthy' | 'warning' | 'critical';
    uptime: number;
    version: string;
    components: {
      dashboard: boolean;
      alerting: boolean;
      analytics: boolean;
      reporting: boolean;
    };
  }> {
    const dashboardData = this.dashboard.getDashboardData();
    
    return {
      status: dashboardData.systemHealth.status,
      uptime: dashboardData.performance.uptime,
      version: '1.0.0',
      components: {
        dashboard: true,
        alerting: dashboardData.alerts.active.length >= 0, // Always true if we can get alerts
        analytics: dashboardData.insights.length >= 0, // Always true if we can get insights
        reporting: this.config.reporting?.enabled || false
      }
    };
  }

  public async generateHealthCheck(): Promise<{
    timestamp: Date;
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks: Array<{
      name: string;
      status: 'pass' | 'fail' | 'warn';
      message: string;
      duration: number;
    }>;
  }> {
    const startTime = Date.now();
    const checks: Array<{
      name: string;
      status: 'pass' | 'fail' | 'warn';
      message: string;
      duration: number;
    }> = [];

    // Check dashboard
    try {
      const checkStart = Date.now();
      const dashboardData = this.dashboard.getDashboardData();
      checks.push({
        name: 'Dashboard',
        status: 'pass',
        message: 'Dashboard is operational',
        duration: Date.now() - checkStart
      });
    } catch (error) {
      checks.push({
        name: 'Dashboard',
        status: 'fail',
        message: `Dashboard error: ${error}`,
        duration: Date.now() - startTime
      });
    }

    // Check system health
    try {
      const checkStart = Date.now();
      const systemHealth = this.dashboard.getSystemHealth();
      const status = systemHealth.status === 'healthy' ? 'pass' : 
                    systemHealth.status === 'warning' ? 'warn' : 'fail';
      checks.push({
        name: 'System Health',
        status,
        message: `System status: ${systemHealth.status}`,
        duration: Date.now() - checkStart
      });
    } catch (error) {
      checks.push({
        name: 'System Health',
        status: 'fail',
        message: `System health check failed: ${error}`,
        duration: Date.now() - startTime
      });
    }

    // Check chain health
    try {
      const checkStart = Date.now();
      const chainHealth = this.dashboard.getChainHealth();
      const unhealthyChains = Object.entries(chainHealth).filter(
        ([_, data]: [string, any]) => data.status !== 'healthy'
      );
      
      if (unhealthyChains.length === 0) {
        checks.push({
          name: 'Chain Health',
          status: 'pass',
          message: 'All chains are healthy',
          duration: Date.now() - checkStart
        });
      } else {
        checks.push({
          name: 'Chain Health',
          status: 'warn',
          message: `${unhealthyChains.length} chains are unhealthy`,
          duration: Date.now() - checkStart
        });
      }
    } catch (error) {
      checks.push({
        name: 'Chain Health',
        status: 'fail',
        message: `Chain health check failed: ${error}`,
        duration: Date.now() - startTime
      });
    }

    // Determine overall status
    const failedChecks = checks.filter(c => c.status === 'fail').length;
    const warnChecks = checks.filter(c => c.status === 'warn').length;
    
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
    if (failedChecks > 0) {
      overallStatus = 'unhealthy';
    } else if (warnChecks > 0) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'healthy';
    }

    return {
      timestamp: new Date(),
      status: overallStatus,
      checks
    };
  }

  public async exportMetrics(
    format: 'json' | 'csv' | 'prometheus',
    timeRange?: { start: Date; end: Date }
  ): Promise<string> {
    if (format === 'prometheus') {
      return this.exportPrometheusMetrics();
    }
    
    return await this.dashboard.exportData(format as 'json' | 'csv', timeRange);
  }

  private exportPrometheusMetrics(): string {
    const dashboardData = this.dashboard.getDashboardData();
    const metrics: string[] = [];

    // System metrics
    const systemHealth = dashboardData.systemHealth.current;
    metrics.push(`# HELP system_cpu_usage CPU usage percentage`);
    metrics.push(`# TYPE system_cpu_usage gauge`);
    metrics.push(`system_cpu_usage ${systemHealth.cpuUsage}`);

    metrics.push(`# HELP system_memory_usage Memory usage percentage`);
    metrics.push(`# TYPE system_memory_usage gauge`);
    metrics.push(`system_memory_usage ${systemHealth.memoryUsage}`);

    metrics.push(`# HELP system_response_time Average response time in milliseconds`);
    metrics.push(`# TYPE system_response_time gauge`);
    metrics.push(`system_response_time ${systemHealth.responseTime}`);

    // Platform metrics
    const platformMetrics = dashboardData.platformMetrics.current;
    metrics.push(`# HELP platform_daily_active_users Daily active users count`);
    metrics.push(`# TYPE platform_daily_active_users gauge`);
    metrics.push(`platform_daily_active_users ${platformMetrics.dailyActiveUsers}`);

    metrics.push(`# HELP platform_total_posts Total posts count`);
    metrics.push(`# TYPE platform_total_posts counter`);
    metrics.push(`platform_total_posts ${platformMetrics.totalPosts}`);

    metrics.push(`# HELP platform_total_engagements Total engagements count`);
    metrics.push(`# TYPE platform_total_engagements counter`);
    metrics.push(`platform_total_engagements ${platformMetrics.totalEngagements}`);

    // Chain metrics
    dashboardData.chainHealth.chains.forEach((chainData, chainId) => {
      const chainName = chainData.current.chainName.toLowerCase();
      
      metrics.push(`# HELP chain_rpc_latency RPC latency in milliseconds`);
      metrics.push(`# TYPE chain_rpc_latency gauge`);
      metrics.push(`chain_rpc_latency{chain="${chainName}",chain_id="${chainId}"} ${chainData.current.rpcLatency}`);

      metrics.push(`# HELP chain_transaction_count Transaction count`);
      metrics.push(`# TYPE chain_transaction_count counter`);
      metrics.push(`chain_transaction_count{chain="${chainName}",chain_id="${chainId}"} ${chainData.current.transactionCount}`);

      metrics.push(`# HELP chain_failed_transactions Failed transaction count`);
      metrics.push(`# TYPE chain_failed_transactions counter`);
      metrics.push(`chain_failed_transactions{chain="${chainName}",chain_id="${chainId}"} ${chainData.current.failedTransactions}`);
    });

    // Alert metrics
    metrics.push(`# HELP alerts_active Active alerts count`);
    metrics.push(`# TYPE alerts_active gauge`);
    metrics.push(`alerts_active ${dashboardData.alerts.active.length}`);

    metrics.push(`# HELP alerts_total Total alerts count`);
    metrics.push(`# TYPE alerts_total counter`);
    metrics.push(`alerts_total ${dashboardData.alerts.statistics.totalAlerts}`);

    return metrics.join('\n');
  }

  public destroy(): void {
    this.dashboard.destroy();
    this.reportGenerator.destroy();
    this.isInitialized = false;
  }
}

// Default configuration factory
export function createDefaultConfig(): MonitoringSystemConfig {
  return {
    dashboard: {
      refreshIntervalMs: 30000,
      maxDataPoints: 1000,
      enableRealTimeUpdates: true,
      alertingConfig: {
        enableEmailAlerts: false,
        enableSlackAlerts: false,
        enableWebhookAlerts: false,
        emailRecipients: [],
        maxAlertsPerHour: 10
      }
    },
    reporting: {
      enabled: false,
      defaultReports: []
    },
    storage: {
      type: 'memory'
    }
  };
}