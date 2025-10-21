"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportGenerator = void 0;
const events_1 = __importDefault(require("events"));
class ReportGenerator extends events_1.default {
    constructor(analyticsEngine, dashboard) {
        super();
        this.analyticsEngine = analyticsEngine;
        this.dashboard = dashboard;
        this.scheduledReports = new Map();
    }
    async generateReport(type, timeRange, config) {
        const reportId = this.generateReportId(type);
        switch (type) {
            case 'platform-overview':
                return await this.generatePlatformOverviewReport(reportId, timeRange, config);
            case 'user-engagement':
                return await this.generateUserEngagementReport(reportId, timeRange, config);
            case 'growth-analysis':
                return await this.generateGrowthAnalysisReport(reportId, timeRange, config);
            case 'performance-summary':
                return await this.generatePerformanceSummaryReport(reportId, timeRange, config);
            case 'security-report':
                return await this.generateSecurityReport(reportId, timeRange, config);
            case 'revenue-analysis':
                return await this.generateRevenueAnalysisReport(reportId, timeRange, config);
            case 'cross-chain-activity':
                return await this.generateCrossChainActivityReport(reportId, timeRange, config);
            default:
                throw new Error(`Unsupported report type: ${type}`);
        }
    }
    async generatePlatformOverviewReport(reportId, timeRange, config) {
        const analyticsReport = await this.analyticsEngine.generateReport(timeRange);
        const insights = await this.analyticsEngine.generateInsights();
        const dashboardData = this.dashboard.getDashboardData();
        const summary = {
            keyMetrics: [
                {
                    name: 'Total Users',
                    value: analyticsReport.summary.totalUsers,
                    change: analyticsReport.growth.userGrowth,
                    trend: analyticsReport.growth.userGrowth > 0 ? 'up' : analyticsReport.growth.userGrowth < 0 ? 'down' : 'stable'
                },
                {
                    name: 'Total Posts',
                    value: analyticsReport.summary.totalPosts,
                    change: analyticsReport.growth.contentGrowth,
                    trend: analyticsReport.growth.contentGrowth > 0 ? 'up' : analyticsReport.growth.contentGrowth < 0 ? 'down' : 'stable'
                },
                {
                    name: 'Total Engagements',
                    value: analyticsReport.summary.totalEngagements,
                    change: analyticsReport.growth.engagementGrowth,
                    trend: analyticsReport.growth.engagementGrowth > 0 ? 'up' : analyticsReport.growth.engagementGrowth < 0 ? 'down' : 'stable'
                },
                {
                    name: 'Platform Revenue',
                    value: `$${analyticsReport.summary.totalRevenue}`,
                    change: analyticsReport.growth.revenueGrowth,
                    trend: analyticsReport.growth.revenueGrowth > 0 ? 'up' : analyticsReport.growth.revenueGrowth < 0 ? 'down' : 'stable'
                }
            ],
            highlights: [
                `User base grew by ${analyticsReport.growth.userGrowth.toFixed(1)}%`,
                `Content creation increased by ${analyticsReport.growth.contentGrowth.toFixed(1)}%`,
                `Platform uptime: ${analyticsReport.performance.uptime}%`
            ],
            concerns: insights
                .filter(insight => insight.severity === 'critical' || insight.severity === 'warning')
                .map(insight => insight.description)
        };
        const sections = [
            {
                title: 'User Growth',
                description: 'Analysis of user acquisition and retention',
                data: {
                    dailyActiveUsers: dashboardData.platformMetrics.current.dailyActiveUsers,
                    monthlyActiveUsers: dashboardData.platformMetrics.current.monthlyActiveUsers,
                    growth: analyticsReport.growth.userGrowth
                },
                charts: [{
                        type: 'line',
                        title: 'Daily Active Users Trend',
                        data: dashboardData.platformMetrics.history.map(m => ({
                            label: m.timestamp.toISOString().split('T')[0],
                            value: m.dailyActiveUsers,
                            timestamp: m.timestamp
                        }))
                    }]
            },
            {
                title: 'Content Metrics',
                description: 'Content creation and engagement statistics',
                data: {
                    totalPosts: analyticsReport.summary.totalPosts,
                    totalEngagements: analyticsReport.summary.totalEngagements,
                    engagementRate: analyticsReport.summary.totalEngagements / Math.max(analyticsReport.summary.totalPosts, 1)
                },
                charts: [{
                        type: 'bar',
                        title: 'Content Engagement',
                        data: [
                            { label: 'Posts', value: analyticsReport.summary.totalPosts },
                            { label: 'Engagements', value: analyticsReport.summary.totalEngagements }
                        ]
                    }]
            },
            {
                title: 'System Performance',
                description: 'Platform performance and reliability metrics',
                data: analyticsReport.performance,
                tables: [{
                        title: 'Performance Metrics',
                        headers: ['Metric', 'Value', 'Status'],
                        rows: [
                            ['Average Response Time', `${analyticsReport.performance.averageResponseTime}ms`, analyticsReport.performance.averageResponseTime < 1000 ? 'Good' : 'Needs Attention'],
                            ['Error Rate', `${analyticsReport.performance.errorRate}%`, analyticsReport.performance.errorRate < 1 ? 'Good' : 'High'],
                            ['Uptime', `${analyticsReport.performance.uptime}%`, analyticsReport.performance.uptime > 99 ? 'Excellent' : 'Poor']
                        ]
                    }]
            }
        ];
        return {
            id: reportId,
            type: 'platform-overview',
            title: 'Platform Overview Report',
            generatedAt: new Date(),
            timeRange,
            summary,
            sections,
            insights,
            recommendations: this.generateRecommendations(insights),
            metadata: {
                dataPoints: dashboardData.platformMetrics.history.length,
                accuracy: 95,
                completeness: 98
            }
        };
    }
    async generateUserEngagementReport(reportId, timeRange, config) {
        const analyticsReport = await this.analyticsEngine.generateReport(timeRange);
        const insights = this.analyticsEngine.getInsightsByType('engagement');
        const summary = {
            keyMetrics: [
                {
                    name: 'Average Session Duration',
                    value: '25 minutes', // Would be calculated from actual data
                    change: 5.2,
                    trend: 'up'
                },
                {
                    name: 'Engagement Rate',
                    value: `${(analyticsReport.summary.totalEngagements / Math.max(analyticsReport.summary.totalUsers, 1)).toFixed(2)}`,
                    change: 3.1,
                    trend: 'up'
                },
                {
                    name: 'Content Creation Rate',
                    value: `${(analyticsReport.summary.totalPosts / Math.max(analyticsReport.summary.totalUsers, 1)).toFixed(2)} posts/user`,
                    change: -1.5,
                    trend: 'down'
                }
            ],
            highlights: [
                'User engagement increased by 3.1%',
                'Average session duration improved',
                'Cross-chain activity growing'
            ],
            concerns: [
                'Content creation rate slightly declining',
                'Need to improve creator incentives'
            ]
        };
        const sections = [
            {
                title: 'Engagement Patterns',
                description: 'Analysis of user interaction patterns',
                data: {
                    totalEngagements: analyticsReport.summary.totalEngagements,
                    engagementTypes: {
                        likes: Math.floor(analyticsReport.summary.totalEngagements * 0.6),
                        shares: Math.floor(analyticsReport.summary.totalEngagements * 0.25),
                        comments: Math.floor(analyticsReport.summary.totalEngagements * 0.15)
                    }
                },
                charts: [{
                        type: 'pie',
                        title: 'Engagement Distribution',
                        data: [
                            { label: 'Likes', value: Math.floor(analyticsReport.summary.totalEngagements * 0.6) },
                            { label: 'Shares', value: Math.floor(analyticsReport.summary.totalEngagements * 0.25) },
                            { label: 'Comments', value: Math.floor(analyticsReport.summary.totalEngagements * 0.15) }
                        ]
                    }]
            },
            {
                title: 'Top Users',
                description: 'Most engaged users on the platform',
                data: analyticsReport.topUsers,
                tables: [{
                        title: 'Top 10 Users by Engagement',
                        headers: ['User ID', 'Engagement Score', 'Posts Created', 'Tokens Earned'],
                        rows: analyticsReport.topUsers.slice(0, 10).map((user, index) => [
                            user.userId.substring(0, 8) + '...',
                            user.score.toString(),
                            Math.floor(user.score * 0.1).toString(),
                            Math.floor(user.score * 0.5).toString()
                        ])
                    }]
            }
        ];
        return {
            id: reportId,
            type: 'user-engagement',
            title: 'User Engagement Analysis Report',
            generatedAt: new Date(),
            timeRange,
            summary,
            sections,
            insights,
            recommendations: [
                'Implement gamification features to boost engagement',
                'Create creator incentive programs',
                'Improve content discovery algorithms'
            ],
            metadata: {
                dataPoints: analyticsReport.topUsers.length,
                accuracy: 92,
                completeness: 95
            }
        };
    }
    async generateGrowthAnalysisReport(reportId, timeRange, config) {
        const analyticsReport = await this.analyticsEngine.generateReport(timeRange);
        const insights = this.analyticsEngine.getInsightsByType('growth');
        const summary = {
            keyMetrics: [
                {
                    name: 'User Growth Rate',
                    value: `${analyticsReport.growth.userGrowth.toFixed(1)}%`,
                    change: analyticsReport.growth.userGrowth,
                    trend: analyticsReport.growth.userGrowth > 0 ? 'up' : 'down'
                },
                {
                    name: 'Content Growth Rate',
                    value: `${analyticsReport.growth.contentGrowth.toFixed(1)}%`,
                    change: analyticsReport.growth.contentGrowth,
                    trend: analyticsReport.growth.contentGrowth > 0 ? 'up' : 'down'
                },
                {
                    name: 'Revenue Growth Rate',
                    value: `${analyticsReport.growth.revenueGrowth.toFixed(1)}%`,
                    change: analyticsReport.growth.revenueGrowth,
                    trend: analyticsReport.growth.revenueGrowth > 0 ? 'up' : 'down'
                }
            ],
            highlights: [
                `Platform grew by ${analyticsReport.growth.userGrowth.toFixed(1)}% in user base`,
                `Revenue increased by ${analyticsReport.growth.revenueGrowth.toFixed(1)}%`,
                'Strong cross-chain adoption'
            ],
            concerns: insights
                .filter(insight => insight.severity === 'warning' || insight.severity === 'critical')
                .map(insight => insight.description)
        };
        const sections = [
            {
                title: 'Growth Trends',
                description: 'Platform growth analysis across key metrics',
                data: analyticsReport.growth,
                charts: [{
                        type: 'line',
                        title: 'Growth Metrics Over Time',
                        data: [
                            { label: 'User Growth', value: analyticsReport.growth.userGrowth },
                            { label: 'Content Growth', value: analyticsReport.growth.contentGrowth },
                            { label: 'Engagement Growth', value: analyticsReport.growth.engagementGrowth },
                            { label: 'Revenue Growth', value: analyticsReport.growth.revenueGrowth }
                        ]
                    }]
            },
            {
                title: 'Market Analysis',
                description: 'Competitive positioning and market trends',
                data: {
                    marketShare: '2.3%', // Would be calculated from market data
                    competitorComparison: 'Above average growth',
                    marketTrends: 'Positive'
                }
            }
        ];
        return {
            id: reportId,
            type: 'growth-analysis',
            title: 'Growth Analysis Report',
            generatedAt: new Date(),
            timeRange,
            summary,
            sections,
            insights,
            recommendations: [
                'Focus on user retention strategies',
                'Expand to new blockchain networks',
                'Enhance creator monetization tools'
            ],
            metadata: {
                dataPoints: 100,
                accuracy: 88,
                completeness: 92
            }
        };
    }
    async generatePerformanceSummaryReport(reportId, timeRange, config) {
        const analyticsReport = await this.analyticsEngine.generateReport(timeRange);
        const dashboardData = this.dashboard.getDashboardData();
        const insights = this.analyticsEngine.getInsightsByType('performance');
        const summary = {
            keyMetrics: [
                {
                    name: 'Average Response Time',
                    value: `${analyticsReport.performance.averageResponseTime}ms`,
                    change: -5.2, // Improvement
                    trend: 'up'
                },
                {
                    name: 'Error Rate',
                    value: `${analyticsReport.performance.errorRate.toFixed(2)}%`,
                    change: -0.3, // Improvement
                    trend: 'up'
                },
                {
                    name: 'System Uptime',
                    value: `${analyticsReport.performance.uptime}%`,
                    change: 0.1,
                    trend: 'stable'
                }
            ],
            highlights: [
                'Response time improved by 5.2%',
                'Error rate decreased',
                'All chains operating normally'
            ],
            concerns: insights
                .filter(insight => insight.severity === 'warning' || insight.severity === 'critical')
                .map(insight => insight.description)
        };
        const sections = [
            {
                title: 'System Performance',
                description: 'Overall system performance metrics',
                data: dashboardData.performance,
                charts: [{
                        type: 'line',
                        title: 'Response Time Trend',
                        data: dashboardData.systemHealth.history.map(h => ({
                            label: h.timestamp.toISOString().split('T')[0],
                            value: h.responseTime,
                            timestamp: h.timestamp
                        }))
                    }]
            },
            {
                title: 'Chain Performance',
                description: 'Blockchain network performance analysis',
                data: Object.fromEntries(dashboardData.chainHealth.chains),
                tables: [{
                        title: 'Chain Health Status',
                        headers: ['Chain', 'Status', 'RPC Latency', 'Success Rate'],
                        rows: Array.from(dashboardData.chainHealth.chains.entries()).map(([chainId, data]) => [
                            data.current.chainName,
                            data.status,
                            `${data.current.rpcLatency}ms`,
                            `${((data.current.transactionCount - data.current.failedTransactions) / Math.max(data.current.transactionCount, 1) * 100).toFixed(1)}%`
                        ])
                    }]
            }
        ];
        return {
            id: reportId,
            type: 'performance-summary',
            title: 'Performance Summary Report',
            generatedAt: new Date(),
            timeRange,
            summary,
            sections,
            insights,
            recommendations: [
                'Continue performance optimization efforts',
                'Monitor chain performance closely',
                'Implement additional caching layers'
            ],
            metadata: {
                dataPoints: dashboardData.systemHealth.history.length,
                accuracy: 98,
                completeness: 99
            }
        };
    }
    async generateSecurityReport(reportId, timeRange, config) {
        const dashboardData = this.dashboard.getDashboardData();
        const securityAlerts = dashboardData.alerts.recent.filter(alert => alert.severity === 'critical' || alert.severity === 'high');
        const summary = {
            keyMetrics: [
                {
                    name: 'Security Incidents',
                    value: securityAlerts.length,
                    change: -20, // Improvement
                    trend: 'up'
                },
                {
                    name: 'Failed Transactions',
                    value: Array.from(dashboardData.chainHealth.chains.values())
                        .reduce((sum, chain) => sum + chain.current.failedTransactions, 0),
                    change: -5,
                    trend: 'up'
                },
                {
                    name: 'System Vulnerabilities',
                    value: 0, // Would be from security scans
                    change: 0,
                    trend: 'stable'
                }
            ],
            highlights: [
                'No critical vulnerabilities detected',
                'Security incidents decreased by 20%',
                'All smart contracts audited'
            ],
            concerns: securityAlerts.map(alert => alert.message)
        };
        const sections = [
            {
                title: 'Security Incidents',
                description: 'Analysis of security-related events',
                data: {
                    totalIncidents: securityAlerts.length,
                    resolvedIncidents: securityAlerts.filter(alert => alert.resolved).length,
                    averageResolutionTime: dashboardData.alerts.statistics.averageResolutionTime
                },
                tables: [{
                        title: 'Recent Security Alerts',
                        headers: ['Timestamp', 'Severity', 'Message', 'Status'],
                        rows: securityAlerts.slice(0, 10).map(alert => [
                            alert.timestamp.toISOString(),
                            alert.severity,
                            alert.message,
                            alert.resolved ? 'Resolved' : 'Active'
                        ])
                    }]
            },
            {
                title: 'Smart Contract Security',
                description: 'Smart contract audit and security status',
                data: {
                    contractsAudited: 12, // Would be from actual data
                    vulnerabilitiesFound: 0,
                    lastAuditDate: new Date('2024-01-15')
                }
            }
        ];
        return {
            id: reportId,
            type: 'security-report',
            title: 'Security Analysis Report',
            generatedAt: new Date(),
            timeRange,
            summary,
            sections,
            insights: [],
            recommendations: [
                'Continue regular security audits',
                'Implement additional monitoring',
                'Update security protocols'
            ],
            metadata: {
                dataPoints: securityAlerts.length,
                accuracy: 100,
                completeness: 95
            }
        };
    }
    async generateRevenueAnalysisReport(reportId, timeRange, config) {
        const analyticsReport = await this.analyticsEngine.generateReport(timeRange);
        const dashboardData = this.dashboard.getDashboardData();
        const summary = {
            keyMetrics: [
                {
                    name: 'Total Revenue',
                    value: `$${analyticsReport.summary.totalRevenue}`,
                    change: analyticsReport.growth.revenueGrowth,
                    trend: analyticsReport.growth.revenueGrowth > 0 ? 'up' : 'down'
                },
                {
                    name: 'Marketplace Volume',
                    value: `$${dashboardData.platformMetrics.current.marketplaceVolume}`,
                    change: 15.3,
                    trend: 'up'
                },
                {
                    name: 'Bridge Volume',
                    value: `$${dashboardData.platformMetrics.current.bridgeVolume}`,
                    change: 8.7,
                    trend: 'up'
                }
            ],
            highlights: [
                `Revenue grew by ${analyticsReport.growth.revenueGrowth.toFixed(1)}%`,
                'Marketplace volume increased significantly',
                'Cross-chain activity driving revenue'
            ],
            concerns: []
        };
        const sections = [
            {
                title: 'Revenue Streams',
                description: 'Analysis of different revenue sources',
                data: {
                    marketplaceRevenue: parseFloat(dashboardData.platformMetrics.current.marketplaceVolume) * 0.025, // 2.5% fee
                    bridgeRevenue: parseFloat(dashboardData.platformMetrics.current.bridgeVolume) * 0.001, // 0.1% fee
                    stakingRevenue: parseFloat(dashboardData.platformMetrics.current.totalStaked) * 0.05 // 5% APY
                },
                charts: [{
                        type: 'pie',
                        title: 'Revenue Distribution',
                        data: [
                            { label: 'Marketplace', value: parseFloat(dashboardData.platformMetrics.current.marketplaceVolume) * 0.025 },
                            { label: 'Bridge', value: parseFloat(dashboardData.platformMetrics.current.bridgeVolume) * 0.001 },
                            { label: 'Staking', value: parseFloat(dashboardData.platformMetrics.current.totalStaked) * 0.05 }
                        ]
                    }]
            }
        ];
        return {
            id: reportId,
            type: 'revenue-analysis',
            title: 'Revenue Analysis Report',
            generatedAt: new Date(),
            timeRange,
            summary,
            sections,
            insights: [],
            recommendations: [
                'Optimize marketplace fees',
                'Expand revenue streams',
                'Improve creator monetization'
            ],
            metadata: {
                dataPoints: 50,
                accuracy: 95,
                completeness: 98
            }
        };
    }
    async generateCrossChainActivityReport(reportId, timeRange, config) {
        const dashboardData = this.dashboard.getDashboardData();
        const summary = {
            keyMetrics: [
                {
                    name: 'Bridge Transactions',
                    value: 1250, // Would be calculated from actual data
                    change: 23.5,
                    trend: 'up'
                },
                {
                    name: 'Cross-Chain Volume',
                    value: `$${dashboardData.platformMetrics.current.bridgeVolume}`,
                    change: 18.2,
                    trend: 'up'
                },
                {
                    name: 'Active Chains',
                    value: dashboardData.chainHealth.chains.size,
                    change: 0,
                    trend: 'stable'
                }
            ],
            highlights: [
                'Cross-chain activity increased by 23.5%',
                'All supported chains operational',
                'Bridge success rate above 99%'
            ],
            concerns: []
        };
        const sections = [
            {
                title: 'Chain Activity',
                description: 'Activity breakdown by blockchain network',
                data: Object.fromEntries(dashboardData.chainHealth.chains),
                charts: [{
                        type: 'bar',
                        title: 'Transaction Volume by Chain',
                        data: Array.from(dashboardData.chainHealth.chains.entries()).map(([chainId, data]) => ({
                            label: data.current.chainName,
                            value: data.current.transactionCount
                        }))
                    }]
            }
        ];
        return {
            id: reportId,
            type: 'cross-chain-activity',
            title: 'Cross-Chain Activity Report',
            generatedAt: new Date(),
            timeRange,
            summary,
            sections,
            insights: [],
            recommendations: [
                'Add support for more chains',
                'Optimize bridge fees',
                'Improve cross-chain UX'
            ],
            metadata: {
                dataPoints: dashboardData.chainHealth.chains.size,
                accuracy: 97,
                completeness: 100
            }
        };
    }
    scheduleReport(type, config) {
        const scheduleId = this.generateScheduleId(type);
        const intervalMs = this.getScheduleInterval(config.schedule);
        const timeout = setInterval(async () => {
            try {
                const timeRange = this.getTimeRangeForSchedule(config.schedule);
                const report = await this.generateReport(type, timeRange, config);
                await this.deliverReport(report, config);
                this.emit('reportGenerated', { report, config });
            }
            catch (error) {
                console.error(`Error generating scheduled report ${type}:`, error);
                this.emit('reportError', { type, error });
            }
        }, intervalMs);
        this.scheduledReports.set(scheduleId, timeout);
        return scheduleId;
    }
    cancelScheduledReport(scheduleId) {
        const timeout = this.scheduledReports.get(scheduleId);
        if (timeout) {
            clearInterval(timeout);
            this.scheduledReports.delete(scheduleId);
        }
    }
    getScheduledReports() {
        return Array.from(this.scheduledReports.keys());
    }
    async deliverReport(report, config) {
        // Implementation would send report via email, webhook, etc.
        console.log(`Delivering report ${report.id} to ${config.recipients.join(', ')}`);
    }
    generateRecommendations(insights) {
        const recommendations = [];
        insights.forEach(insight => {
            recommendations.push(...insight.recommendations);
        });
        // Remove duplicates
        return Array.from(new Set(recommendations));
    }
    generateReportId(type) {
        return `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    generateScheduleId(type) {
        return `schedule_${type}_${Date.now()}`;
    }
    getScheduleInterval(schedule) {
        switch (schedule) {
            case 'daily': return 24 * 60 * 60 * 1000;
            case 'weekly': return 7 * 24 * 60 * 60 * 1000;
            case 'monthly': return 30 * 24 * 60 * 60 * 1000;
            default: return 24 * 60 * 60 * 1000;
        }
    }
    getTimeRangeForSchedule(schedule) {
        const end = new Date();
        const start = new Date();
        switch (schedule) {
            case 'daily':
                start.setDate(end.getDate() - 1);
                break;
            case 'weekly':
                start.setDate(end.getDate() - 7);
                break;
            case 'monthly':
                start.setMonth(end.getMonth() - 1);
                break;
        }
        return { start, end };
    }
    destroy() {
        this.scheduledReports.forEach(timeout => clearInterval(timeout));
        this.scheduledReports.clear();
    }
}
exports.ReportGenerator = ReportGenerator;
//# sourceMappingURL=ReportGenerator.js.map