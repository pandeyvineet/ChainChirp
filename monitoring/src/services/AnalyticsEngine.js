"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsEngine = void 0;
const events_1 = require("events");
class AnalyticsEngine extends events_1.EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.userMetrics = new Map();
        this.platformMetrics = [];
        this.performanceMetrics = [];
        this.growthMetrics = [];
        this.insights = [];
        if (config.enableRealTimeAnalytics) {
            setInterval(() => {
                this.generateInsights();
            }, config.insightGenerationIntervalMs);
        }
    }
    addUserMetrics(userId, metrics) {
        if (!this.userMetrics.has(userId)) {
            this.userMetrics.set(userId, []);
        }
        const userHistory = this.userMetrics.get(userId);
        userHistory.push(metrics);
        // Trim old data
        const cutoffDate = new Date(Date.now() - this.config.retentionPeriodDays * 24 * 60 * 60 * 1000);
        const filteredHistory = userHistory.filter(m => new Date() >= cutoffDate // Assuming metrics have timestamp
        );
        this.userMetrics.set(userId, filteredHistory);
        this.emit('userMetricsAdded', { userId, metrics });
    }
    addPlatformMetrics(metrics) {
        this.platformMetrics.push(metrics);
        this.trimOldData(this.platformMetrics, m => m.timestamp);
        this.emit('platformMetricsAdded', metrics);
    }
    addPerformanceMetrics(metrics) {
        this.performanceMetrics.push(metrics);
        this.trimOldData(this.performanceMetrics, m => m.timestamp);
        this.emit('performanceMetricsAdded', metrics);
    }
    async executeQuery(query) {
        let data = [];
        // Select data source based on metric
        if (query.metric.startsWith('user.')) {
            data = this.getUserMetricsForQuery(query);
        }
        else if (query.metric.startsWith('platform.')) {
            data = this.getPlatformMetricsForQuery(query);
        }
        else if (query.metric.startsWith('performance.')) {
            data = this.getPerformanceMetricsForQuery(query);
        }
        // Filter by time range
        data = data.filter(item => {
            const timestamp = this.extractTimestamp(item);
            return timestamp >= query.timeRange.start && timestamp <= query.timeRange.end;
        });
        // Apply filters
        if (query.filters) {
            data = data.filter(item => this.matchesFilters(item, query.filters));
        }
        // Group and aggregate data
        const groupedData = this.groupData(data, query.groupBy || 'day');
        const aggregatedData = this.aggregateData(groupedData, query.metric, query.aggregation || 'sum');
        // Calculate summary statistics
        const values = aggregatedData.map(d => d.value);
        const summary = {
            total: values.reduce((sum, val) => sum + val, 0),
            average: values.length > 0 ? values.reduce((sum, val) => sum + val, 0) / values.length : 0,
            min: values.length > 0 ? Math.min(...values) : 0,
            max: values.length > 0 ? Math.max(...values) : 0,
            count: values.length
        };
        return {
            query,
            data: aggregatedData,
            summary
        };
    }
    async getUserBehaviorInsights(userId) {
        const userHistory = this.userMetrics.get(userId);
        if (!userHistory || userHistory.length === 0) {
            return null;
        }
        const totalSessions = userHistory.length;
        const totalSessionDuration = userHistory.reduce((sum, m) => sum + m.sessionDuration, 0);
        const totalEngagements = userHistory.reduce((sum, m) => sum + m.engagements, 0);
        const totalPosts = userHistory.reduce((sum, m) => sum + m.postsCreated, 0);
        // Calculate retention rate (simplified)
        const firstSession = userHistory[0];
        const lastSession = userHistory[userHistory.length - 1];
        const daysSinceFirst = Math.floor((Date.now() - new Date().getTime()) / (24 * 60 * 60 * 1000));
        const retentionRate = daysSinceFirst > 0 ? (totalSessions / daysSinceFirst) * 100 : 100;
        return {
            userId,
            engagementScore: totalEngagements / Math.max(totalPosts, 1),
            retentionRate: Math.min(retentionRate, 100),
            averageSessionDuration: totalSessionDuration / totalSessions,
            preferredContentTypes: ['text', 'image'], // Would be calculated from actual data
            mostActiveChains: [137, 1], // Would be calculated from actual data
            stakingBehavior: {
                totalStaked: userHistory.reduce((sum, m) => sum + m.stakingActivity, 0).toString(),
                averageStakeDuration: 30, // Would be calculated from actual data
                preferredPools: ['pool1', 'pool2'] // Would be calculated from actual data
            },
            marketplaceBehavior: {
                totalPurchases: userHistory.reduce((sum, m) => sum + m.marketplaceActivity, 0),
                totalSales: 0, // Would be calculated from actual data
                averageTransactionValue: '100' // Would be calculated from actual data
            }
        };
    }
    async generateInsights() {
        const insights = [];
        // Growth insights
        const growthInsight = await this.generateGrowthInsights();
        if (growthInsight)
            insights.push(growthInsight);
        // Engagement insights
        const engagementInsight = await this.generateEngagementInsights();
        if (engagementInsight)
            insights.push(engagementInsight);
        // Performance insights
        const performanceInsight = await this.generatePerformanceInsights();
        if (performanceInsight)
            insights.push(performanceInsight);
        // Revenue insights
        const revenueInsight = await this.generateRevenueInsights();
        if (revenueInsight)
            insights.push(revenueInsight);
        this.insights = insights;
        this.emit('insightsGenerated', insights);
        return insights;
    }
    async generateGrowthInsights() {
        if (this.platformMetrics.length < 2)
            return null;
        const latest = this.platformMetrics[this.platformMetrics.length - 1];
        const previous = this.platformMetrics[this.platformMetrics.length - 2];
        const userGrowth = ((latest.dailyActiveUsers - previous.dailyActiveUsers) / previous.dailyActiveUsers) * 100;
        return {
            type: 'growth',
            title: 'Daily Active Users Growth',
            description: `Daily active users ${userGrowth > 0 ? 'increased' : 'decreased'} by ${Math.abs(userGrowth).toFixed(1)}%`,
            value: latest.dailyActiveUsers,
            change: userGrowth,
            trend: userGrowth > 5 ? 'up' : userGrowth < -5 ? 'down' : 'stable',
            severity: userGrowth < -10 ? 'critical' : userGrowth < 0 ? 'warning' : 'info',
            recommendations: userGrowth < 0 ? [
                'Analyze user retention strategies',
                'Review recent platform changes',
                'Increase marketing efforts'
            ] : [
                'Maintain current growth strategies',
                'Scale infrastructure for increased load'
            ]
        };
    }
    async generateEngagementInsights() {
        if (this.platformMetrics.length < 2)
            return null;
        const latest = this.platformMetrics[this.platformMetrics.length - 1];
        const previous = this.platformMetrics[this.platformMetrics.length - 2];
        const engagementGrowth = ((latest.totalEngagements - previous.totalEngagements) / previous.totalEngagements) * 100;
        return {
            type: 'engagement',
            title: 'Platform Engagement',
            description: `Total engagements ${engagementGrowth > 0 ? 'increased' : 'decreased'} by ${Math.abs(engagementGrowth).toFixed(1)}%`,
            value: latest.totalEngagements,
            change: engagementGrowth,
            trend: engagementGrowth > 5 ? 'up' : engagementGrowth < -5 ? 'down' : 'stable',
            severity: engagementGrowth < -15 ? 'critical' : engagementGrowth < -5 ? 'warning' : 'info',
            recommendations: engagementGrowth < 0 ? [
                'Review content quality and relevance',
                'Improve reward mechanisms',
                'Enhance user experience'
            ] : [
                'Continue successful engagement strategies',
                'Analyze top-performing content types'
            ]
        };
    }
    async generatePerformanceInsights() {
        if (this.performanceMetrics.length === 0)
            return null;
        const recentMetrics = this.performanceMetrics.filter(m => Date.now() - m.timestamp.getTime() < 60 * 60 * 1000 // Last hour
        );
        if (recentMetrics.length === 0)
            return null;
        const avgResponseTime = recentMetrics.reduce((sum, m) => sum + m.responseTime, 0) / recentMetrics.length;
        const errorRate = recentMetrics.filter(m => m.statusCode >= 400).length / recentMetrics.length * 100;
        return {
            type: 'performance',
            title: 'System Performance',
            description: `Average response time: ${avgResponseTime.toFixed(0)}ms, Error rate: ${errorRate.toFixed(1)}%`,
            value: avgResponseTime,
            change: 0, // Would compare with previous period
            trend: avgResponseTime > 2000 ? 'down' : avgResponseTime < 500 ? 'up' : 'stable',
            severity: avgResponseTime > 5000 || errorRate > 5 ? 'critical' : avgResponseTime > 2000 || errorRate > 2 ? 'warning' : 'info',
            recommendations: avgResponseTime > 2000 ? [
                'Optimize database queries',
                'Scale infrastructure',
                'Implement caching strategies'
            ] : [
                'Monitor performance trends',
                'Continue optimization efforts'
            ]
        };
    }
    async generateRevenueInsights() {
        if (this.platformMetrics.length < 2)
            return null;
        const latest = this.platformMetrics[this.platformMetrics.length - 1];
        const previous = this.platformMetrics[this.platformMetrics.length - 2];
        const marketplaceGrowth = ((parseFloat(latest.marketplaceVolume) - parseFloat(previous.marketplaceVolume)) / parseFloat(previous.marketplaceVolume)) * 100;
        return {
            type: 'revenue',
            title: 'Marketplace Revenue',
            description: `Marketplace volume ${marketplaceGrowth > 0 ? 'increased' : 'decreased'} by ${Math.abs(marketplaceGrowth).toFixed(1)}%`,
            value: parseFloat(latest.marketplaceVolume),
            change: marketplaceGrowth,
            trend: marketplaceGrowth > 10 ? 'up' : marketplaceGrowth < -10 ? 'down' : 'stable',
            severity: marketplaceGrowth < -20 ? 'critical' : marketplaceGrowth < -10 ? 'warning' : 'info',
            recommendations: marketplaceGrowth < 0 ? [
                'Review marketplace fees and incentives',
                'Improve content discovery',
                'Enhance creator tools'
            ] : [
                'Expand marketplace features',
                'Attract more creators'
            ]
        };
    }
    getInsights() {
        return this.insights;
    }
    getInsightsByType(type) {
        return this.insights.filter(insight => insight.type === type);
    }
    async generateReport(timeRange) {
        const metricsInRange = this.platformMetrics.filter(m => m.timestamp >= timeRange.start && m.timestamp <= timeRange.end);
        if (metricsInRange.length === 0) {
            throw new Error('No data available for the specified time range');
        }
        const latest = metricsInRange[metricsInRange.length - 1];
        const earliest = metricsInRange[0];
        // Calculate growth rates
        const userGrowth = earliest.dailyActiveUsers > 0
            ? ((latest.dailyActiveUsers - earliest.dailyActiveUsers) / earliest.dailyActiveUsers) * 100
            : 0;
        const contentGrowth = earliest.totalPosts > 0
            ? ((latest.totalPosts - earliest.totalPosts) / earliest.totalPosts) * 100
            : 0;
        const engagementGrowth = earliest.totalEngagements > 0
            ? ((latest.totalEngagements - earliest.totalEngagements) / earliest.totalEngagements) * 100
            : 0;
        const revenueGrowth = parseFloat(earliest.marketplaceVolume) > 0
            ? ((parseFloat(latest.marketplaceVolume) - parseFloat(earliest.marketplaceVolume)) / parseFloat(earliest.marketplaceVolume)) * 100
            : 0;
        // Get top users (simplified)
        const topUsers = Array.from(this.userMetrics.entries())
            .map(([userId, metrics]) => ({
            userId,
            score: metrics.reduce((sum, m) => sum + m.engagements + m.postsCreated, 0)
        }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 10);
        // Calculate performance metrics
        const performanceInRange = this.performanceMetrics.filter(m => m.timestamp >= timeRange.start && m.timestamp <= timeRange.end);
        const averageResponseTime = performanceInRange.length > 0
            ? performanceInRange.reduce((sum, m) => sum + m.responseTime, 0) / performanceInRange.length
            : 0;
        const errorRate = performanceInRange.length > 0
            ? (performanceInRange.filter(m => m.statusCode >= 400).length / performanceInRange.length) * 100
            : 0;
        return {
            summary: {
                totalUsers: latest.monthlyActiveUsers,
                totalPosts: latest.totalPosts,
                totalEngagements: latest.totalEngagements,
                totalRevenue: latest.marketplaceVolume
            },
            growth: {
                userGrowth,
                contentGrowth,
                engagementGrowth,
                revenueGrowth
            },
            insights: await this.generateInsights(),
            topUsers,
            performance: {
                averageResponseTime,
                errorRate,
                uptime: 99.9 // Would be calculated from actual uptime data
            }
        };
    }
    // Helper methods
    getUserMetricsForQuery(query) {
        const allUserMetrics = [];
        this.userMetrics.forEach((metrics, userId) => {
            metrics.forEach(metric => {
                allUserMetrics.push({ ...metric, userId });
            });
        });
        return allUserMetrics;
    }
    getPlatformMetricsForQuery(query) {
        return this.platformMetrics;
    }
    getPerformanceMetricsForQuery(query) {
        return this.performanceMetrics;
    }
    extractTimestamp(item) {
        return item.timestamp || new Date();
    }
    matchesFilters(item, filters) {
        return Object.entries(filters).every(([key, value]) => {
            return item[key] === value;
        });
    }
    groupData(data, groupBy) {
        const groups = new Map();
        data.forEach(item => {
            const timestamp = this.extractTimestamp(item);
            const key = this.getGroupKey(timestamp, groupBy);
            if (!groups.has(key)) {
                groups.set(key, []);
            }
            groups.get(key).push(item);
        });
        return groups;
    }
    getGroupKey(timestamp, groupBy) {
        switch (groupBy) {
            case 'hour':
                return `${timestamp.getFullYear()}-${timestamp.getMonth()}-${timestamp.getDate()}-${timestamp.getHours()}`;
            case 'day':
                return `${timestamp.getFullYear()}-${timestamp.getMonth()}-${timestamp.getDate()}`;
            case 'week':
                const weekStart = new Date(timestamp);
                weekStart.setDate(timestamp.getDate() - timestamp.getDay());
                return `${weekStart.getFullYear()}-W${Math.ceil(weekStart.getDate() / 7)}`;
            case 'month':
                return `${timestamp.getFullYear()}-${timestamp.getMonth()}`;
            default:
                return timestamp.toISOString();
        }
    }
    aggregateData(groupedData, metric, aggregation) {
        const result = [];
        groupedData.forEach((items, key) => {
            const values = items.map(item => this.extractMetricValue(item, metric)).filter(v => v !== null);
            let aggregatedValue = 0;
            switch (aggregation) {
                case 'sum':
                    aggregatedValue = values.reduce((sum, val) => sum + val, 0);
                    break;
                case 'avg':
                    aggregatedValue = values.length > 0 ? values.reduce((sum, val) => sum + val, 0) / values.length : 0;
                    break;
                case 'min':
                    aggregatedValue = values.length > 0 ? Math.min(...values) : 0;
                    break;
                case 'max':
                    aggregatedValue = values.length > 0 ? Math.max(...values) : 0;
                    break;
                case 'count':
                    aggregatedValue = values.length;
                    break;
            }
            result.push({
                timestamp: items[0] ? this.extractTimestamp(items[0]) : new Date(),
                value: aggregatedValue,
                metadata: { count: items.length }
            });
        });
        return result.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    }
    extractMetricValue(item, metricPath) {
        const parts = metricPath.split('.');
        let value = item;
        for (const part of parts) {
            if (value && typeof value === 'object' && part in value) {
                value = value[part];
            }
            else {
                return null;
            }
        }
        if (typeof value === 'number')
            return value;
        if (typeof value === 'string') {
            const parsed = parseFloat(value);
            return isNaN(parsed) ? null : parsed;
        }
        if (typeof value === 'boolean')
            return value ? 1 : 0;
        return null;
    }
    trimOldData(data, timestampExtractor) {
        const cutoffDate = new Date(Date.now() - this.config.retentionPeriodDays * 24 * 60 * 60 * 1000);
        const filteredData = data.filter(item => timestampExtractor(item) >= cutoffDate);
        // Replace array contents
        data.length = 0;
        data.push(...filteredData);
    }
}
exports.AnalyticsEngine = AnalyticsEngine;
//# sourceMappingURL=AnalyticsEngine.js.map