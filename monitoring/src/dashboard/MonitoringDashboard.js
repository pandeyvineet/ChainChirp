"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonitoringDashboard = void 0;
const events_1 = require("events");
const MetricsCollector_1 = require("../services/MetricsCollector");
const AlertingSystem_1 = require("../services/AlertingSystem");
const AnalyticsEngine_1 = require("../services/AnalyticsEngine");
class MonitoringDashboard extends events_1.EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.updateInterval = null;
        this.supportedChains = [1, 137, 56, 42161, 10]; // Ethereum, Polygon, BSC, Arbitrum, Optimism
        this.metricsCollector = new MetricsCollector_1.MetricsCollector({
            collectionIntervalMs: 30000, // 30 seconds
            maxMetricsHistory: config.maxDataPoints,
            enableRealTimeCollection: config.enableRealTimeUpdates
        });
        this.alertingSystem = new AlertingSystem_1.AlertingSystem(config.alertingConfig);
        this.analyticsEngine = new AnalyticsEngine_1.AnalyticsEngine({
            retentionPeriodDays: 30,
            insightGenerationIntervalMs: 300000, // 5 minutes
            enableRealTimeAnalytics: config.enableRealTimeUpdates
        });
        this.dashboardData = this.initializeDashboardData();
        this.setupEventListeners();
        this.startDashboardUpdates();
    }
    initializeDashboardData() {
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
    setupEventListeners() {
        // Metrics collector events
        this.metricsCollector.on('systemMetrics', (metrics) => {
            this.updateSystemHealth(metrics);
            this.alertingSystem.checkSystemMetrics(metrics);
        });
        this.metricsCollector.on('chainMetrics', (metrics) => {
            this.updateChainHealth(metrics);
            this.alertingSystem.checkChainMetrics(metrics);
        });
        this.metricsCollector.on('platformMetrics', (metrics) => {
            this.updatePlatformMetrics(metrics);
            this.analyticsEngine.addPlatformMetrics(metrics);
        });
        this.metricsCollector.on('userEngagement', (metrics) => {
            this.analyticsEngine.addUserMetrics(metrics.userId, metrics);
        });
        this.metricsCollector.on('performance', (metrics) => {
            this.analyticsEngine.addPerformanceMetrics(metrics);
            this.updatePerformanceMetrics(metrics);
        });
        this.metricsCollector.on('error', (error) => {
            this.alertingSystem.checkErrorMetrics(error);
        });
        // Alerting system events
        this.alertingSystem.on('alert', (alert) => {
            this.addAlert(alert);
            this.emit('alert', alert);
        });
        this.alertingSystem.on('alertResolved', (alert) => {
            this.removeAlert(alert);
            this.emit('alertResolved', alert);
        });
        // Analytics engine events
        this.analyticsEngine.on('insightsGenerated', (insights) => {
            this.dashboardData.insights = insights;
            this.emit('insightsUpdated', insights);
        });
    }
    startDashboardUpdates() {
        if (this.config.enableRealTimeUpdates) {
            this.updateInterval = setInterval(() => {
                this.updateDashboard();
            }, this.config.refreshIntervalMs);
        }
    }
    async updateDashboard() {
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
        }
        catch (error) {
            console.error('Error updating dashboard:', error);
            this.emit('dashboardError', error);
        }
    }
    updateSystemHealth(metrics) {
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
    updateChainHealth(metrics) {
        if (!this.dashboardData.chainHealth.chains.has(metrics.chainId)) {
            this.dashboardData.chainHealth.chains.set(metrics.chainId, {
                current: metrics,
                history: [],
                status: 'healthy'
            });
        }
        const chainData = this.dashboardData.chainHealth.chains.get(metrics.chainId);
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
    updatePlatformMetrics(metrics) {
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
    updatePerformanceMetrics(metrics) {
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
    addAlert(alert) {
        this.dashboardData.alerts.active.push(alert);
        this.dashboardData.alerts.recent.unshift(alert);
        // Keep only recent 100 alerts
        if (this.dashboardData.alerts.recent.length > 100) {
            this.dashboardData.alerts.recent = this.dashboardData.alerts.recent.slice(0, 100);
        }
        this.emit('alertAdded', alert);
    }
    removeAlert(alert) {
        this.dashboardData.alerts.active = this.dashboardData.alerts.active.filter(a => a.id !== alert.id);
        this.emit('alertRemoved', alert);
    }
    determineSystemHealthStatus(metrics) {
        if (metrics.cpuUsage > 90 || metrics.memoryUsage > 90 || metrics.errorRate > 10) {
            return 'critical';
        }
        if (metrics.cpuUsage > 70 || metrics.memoryUsage > 70 || metrics.errorRate > 5 || metrics.responseTime > 2000) {
            return 'warning';
        }
        return 'healthy';
    }
    determineChainHealthStatus(metrics) {
        if (!metrics.isHealthy || metrics.rpcLatency > 10000) {
            return 'critical';
        }
        if (metrics.rpcLatency > 5000 || metrics.failedTransactions > metrics.transactionCount * 0.1) {
            return 'warning';
        }
        return 'healthy';
    }
    // Public API methods
    getDashboardData() {
        return this.dashboardData;
    }
    async getAnalyticsReport(timeRange) {
        return await this.analyticsEngine.generateReport(timeRange);
    }
    async getUserInsights(userId) {
        return await this.analyticsEngine.getUserBehaviorInsights(userId);
    }
    getAlerts(filter) {
        let alerts = filter?.active ? this.dashboardData.alerts.active : this.dashboardData.alerts.recent;
        if (filter?.severity) {
            alerts = alerts.filter(alert => alert.severity === filter.severity);
        }
        return alerts;
    }
    acknowledgeAlert(alertId, acknowledgedBy) {
        this.alertingSystem.acknowledgeAlert(alertId, acknowledgedBy);
    }
    resolveAlert(alertId, resolvedBy) {
        this.alertingSystem.resolveAlert(alertId, resolvedBy);
    }
    addAlertRule(rule) {
        this.alertingSystem.addAlertRule(rule);
    }
    updateAlertRule(ruleId, updates) {
        this.alertingSystem.updateAlertRule(ruleId, updates);
    }
    removeAlertRule(ruleId) {
        this.alertingSystem.removeAlertRule(ruleId);
    }
    getAlertRules() {
        return this.alertingSystem.getAlertRules();
    }
    async executeAnalyticsQuery(query) {
        return await this.analyticsEngine.executeQuery(query);
    }
    recordUserEngagement(userId, engagement) {
        this.metricsCollector.recordUserEngagement(userId, engagement);
    }
    recordError(error) {
        this.metricsCollector.recordError(error);
    }
    recordPerformance(performance) {
        this.metricsCollector.recordPerformance(performance);
    }
    getSystemHealth() {
        return this.dashboardData.systemHealth;
    }
    getChainHealth(chainId) {
        if (chainId) {
            return this.dashboardData.chainHealth.chains.get(chainId);
        }
        return Object.fromEntries(this.dashboardData.chainHealth.chains);
    }
    getPlatformMetrics() {
        return this.dashboardData.platformMetrics;
    }
    getInsights() {
        return this.dashboardData.insights;
    }
    getPerformanceMetrics() {
        return this.dashboardData.performance;
    }
    async exportData(format, timeRange) {
        const data = {
            systemHealth: this.dashboardData.systemHealth.history,
            chainHealth: Object.fromEntries(Array.from(this.dashboardData.chainHealth.chains.entries()).map(([chainId, data]) => [
                chainId,
                data.history
            ])),
            platformMetrics: this.dashboardData.platformMetrics.history,
            alerts: this.dashboardData.alerts.recent,
            insights: this.dashboardData.insights
        };
        if (format === 'json') {
            return JSON.stringify(data, null, 2);
        }
        else {
            // Convert to CSV format (simplified)
            return this.convertToCSV(data);
        }
    }
    convertToCSV(data) {
        // Simplified CSV conversion - would need proper implementation
        const headers = ['timestamp', 'metric', 'value'];
        const rows = [headers.join(',')];
        // Add system health data
        data.systemHealth.forEach((metric) => {
            rows.push(`${metric.timestamp.toISOString()},cpuUsage,${metric.cpuUsage}`);
            rows.push(`${metric.timestamp.toISOString()},memoryUsage,${metric.memoryUsage}`);
            rows.push(`${metric.timestamp.toISOString()},responseTime,${metric.responseTime}`);
        });
        return rows.join('\n');
    }
    destroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
        this.metricsCollector.destroy();
        this.removeAllListeners();
    }
}
exports.MonitoringDashboard = MonitoringDashboard;
//# sourceMappingURL=MonitoringDashboard.js.map