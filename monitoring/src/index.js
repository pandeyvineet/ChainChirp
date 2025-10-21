"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonitoringSystem = void 0;
exports.createDefaultConfig = createDefaultConfig;
// Main monitoring system exports
__exportStar(require("./types/monitoring"), exports);
__exportStar(require("./services/MetricsCollector"), exports);
__exportStar(require("./services/AlertingSystem"), exports);
__exportStar(require("./services/AnalyticsEngine"), exports);
__exportStar(require("./dashboard/MonitoringDashboard"), exports);
__exportStar(require("./reporting/ReportGenerator"), exports);
// Main monitoring system class
const MonitoringDashboard_1 = require("./dashboard/MonitoringDashboard");
const ReportGenerator_1 = require("./reporting/ReportGenerator");
class MonitoringSystem {
    constructor(config) {
        this.config = config;
        this.isInitialized = false;
        this.dashboard = new MonitoringDashboard_1.MonitoringDashboard(config.dashboard);
        this.reportGenerator = new ReportGenerator_1.ReportGenerator(this.dashboard['analyticsEngine'], // Access private property
        this.dashboard);
    }
    async initialize() {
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
    getDashboard() {
        return this.dashboard;
    }
    getReportGenerator() {
        return this.reportGenerator;
    }
    async getSystemStatus() {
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
    async generateHealthCheck() {
        const startTime = Date.now();
        const checks = [];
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
        }
        catch (error) {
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
        }
        catch (error) {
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
            const unhealthyChains = Object.entries(chainHealth).filter(([_, data]) => data.status !== 'healthy');
            if (unhealthyChains.length === 0) {
                checks.push({
                    name: 'Chain Health',
                    status: 'pass',
                    message: 'All chains are healthy',
                    duration: Date.now() - checkStart
                });
            }
            else {
                checks.push({
                    name: 'Chain Health',
                    status: 'warn',
                    message: `${unhealthyChains.length} chains are unhealthy`,
                    duration: Date.now() - checkStart
                });
            }
        }
        catch (error) {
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
        let overallStatus;
        if (failedChecks > 0) {
            overallStatus = 'unhealthy';
        }
        else if (warnChecks > 0) {
            overallStatus = 'degraded';
        }
        else {
            overallStatus = 'healthy';
        }
        return {
            timestamp: new Date(),
            status: overallStatus,
            checks
        };
    }
    async exportMetrics(format, timeRange) {
        if (format === 'prometheus') {
            return this.exportPrometheusMetrics();
        }
        return await this.dashboard.exportData(format, timeRange);
    }
    exportPrometheusMetrics() {
        const dashboardData = this.dashboard.getDashboardData();
        const metrics = [];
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
    destroy() {
        this.dashboard.destroy();
        this.reportGenerator.destroy();
        this.isInitialized = false;
    }
}
exports.MonitoringSystem = MonitoringSystem;
// Default configuration factory
function createDefaultConfig() {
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
//# sourceMappingURL=index.js.map