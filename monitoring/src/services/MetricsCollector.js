"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricsCollector = void 0;
const events_1 = require("events");
class MetricsCollector extends events_1.EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.systemMetrics = [];
        this.chainMetrics = new Map();
        this.userMetrics = new Map();
        this.platformMetrics = [];
        this.errorMetrics = [];
        this.performanceMetrics = [];
        this.collectionInterval = null;
        this.startCollection();
    }
    startCollection() {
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
    async collectSystemMetrics() {
        const metrics = {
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
    async collectChainMetrics(chainId) {
        const metrics = {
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
        const chainHistory = this.chainMetrics.get(chainId);
        chainHistory.push(metrics);
        this.trimMetricsHistory(chainHistory);
        this.emit('chainMetrics', metrics);
        return metrics;
    }
    recordUserEngagement(userId, engagement) {
        if (!this.userMetrics.has(userId)) {
            this.userMetrics.set(userId, []);
        }
        const userHistory = this.userMetrics.get(userId);
        const existingMetrics = userHistory[userHistory.length - 1];
        const metrics = {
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
    async collectPlatformMetrics() {
        const metrics = {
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
    recordError(error) {
        const errorId = this.generateErrorId(error);
        const existingError = this.errorMetrics.find(e => e.errorId === errorId);
        if (existingError) {
            existingError.count++;
            existingError.timestamp = new Date();
        }
        else {
            const errorMetrics = {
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
    recordPerformance(performance) {
        const metrics = {
            ...performance,
            timestamp: new Date()
        };
        this.performanceMetrics.push(metrics);
        this.trimMetricsHistory(this.performanceMetrics);
        this.emit('performance', metrics);
    }
    // Getter methods for metrics
    getSystemMetrics(limit) {
        return limit ? this.systemMetrics.slice(-limit) : this.systemMetrics;
    }
    getChainMetrics(chainId, limit) {
        const metrics = this.chainMetrics.get(chainId) || [];
        return limit ? metrics.slice(-limit) : metrics;
    }
    getUserMetrics(userId, limit) {
        const metrics = this.userMetrics.get(userId) || [];
        return limit ? metrics.slice(-limit) : metrics;
    }
    getPlatformMetrics(limit) {
        return limit ? this.platformMetrics.slice(-limit) : this.platformMetrics;
    }
    getErrorMetrics(limit) {
        return limit ? this.errorMetrics.slice(-limit) : this.errorMetrics;
    }
    getPerformanceMetrics(limit) {
        return limit ? this.performanceMetrics.slice(-limit) : this.performanceMetrics;
    }
    // Private helper methods
    async getCPUUsage() {
        // Implementation would use system monitoring libraries
        return Math.random() * 100;
    }
    async getMemoryUsage() {
        const used = process.memoryUsage();
        return (used.heapUsed / used.heapTotal) * 100;
    }
    async getDiskUsage() {
        // Implementation would check disk usage
        return Math.random() * 100;
    }
    async getNetworkLatency() {
        // Implementation would ping external services
        return Math.random() * 1000;
    }
    async getActiveConnections() {
        // Implementation would count active connections
        return Math.floor(Math.random() * 1000);
    }
    async getErrorRate() {
        const recentErrors = this.errorMetrics.filter(e => Date.now() - e.timestamp.getTime() < 60000 // Last minute
        );
        return recentErrors.length;
    }
    async getAverageResponseTime() {
        const recentPerformance = this.performanceMetrics.filter(p => Date.now() - p.timestamp.getTime() < 60000 // Last minute
        );
        if (recentPerformance.length === 0)
            return 0;
        const totalTime = recentPerformance.reduce((sum, p) => sum + p.responseTime, 0);
        return totalTime / recentPerformance.length;
    }
    getChainName(chainId) {
        const chainNames = {
            1: 'Ethereum',
            137: 'Polygon',
            56: 'BSC',
            42161: 'Arbitrum',
            10: 'Optimism'
        };
        return chainNames[chainId] || `Chain ${chainId}`;
    }
    async getBlockHeight(_chainId) {
        // Implementation would query blockchain
        return Math.floor(Math.random() * 1000000);
    }
    async getGasPrice(_chainId) {
        // Implementation would query current gas price
        return (Math.random() * 100).toFixed(2);
    }
    async checkChainHealth(_chainId) {
        // Implementation would check chain connectivity
        return Math.random() > 0.1; // 90% healthy
    }
    async getLastBlockTime(_chainId) {
        // Implementation would get last block timestamp
        return new Date(Date.now() - Math.random() * 60000);
    }
    async getRPCLatency(_chainId) {
        // Implementation would measure RPC response time
        return Math.random() * 1000;
    }
    async getTransactionCount(_chainId) {
        // Implementation would count transactions
        return Math.floor(Math.random() * 10000);
    }
    async getFailedTransactionCount(_chainId) {
        // Implementation would count failed transactions
        return Math.floor(Math.random() * 100);
    }
    async getDailyActiveUsers() {
        // Implementation would query user activity
        return Math.floor(Math.random() * 10000);
    }
    async getMonthlyActiveUsers() {
        // Implementation would query user activity
        return Math.floor(Math.random() * 50000);
    }
    async getTotalPosts() {
        // Implementation would count total posts
        return Math.floor(Math.random() * 1000000);
    }
    async getTotalEngagements() {
        // Implementation would count total engagements
        return Math.floor(Math.random() * 5000000);
    }
    async getTotalTokensDistributed() {
        // Implementation would sum token distributions
        return (Math.random() * 1000000).toFixed(2);
    }
    async getTotalNFTsMinted() {
        // Implementation would count NFTs
        return Math.floor(Math.random() * 100000);
    }
    async getTotalStaked() {
        // Implementation would sum staked amounts
        return (Math.random() * 500000).toFixed(2);
    }
    async getBridgeVolume() {
        // Implementation would sum bridge volumes
        return (Math.random() * 100000).toFixed(2);
    }
    async getMarketplaceVolume() {
        // Implementation would sum marketplace volumes
        return (Math.random() * 50000).toFixed(2);
    }
    generateErrorId(error) {
        const hash = require('crypto')
            .createHash('md5')
            .update(`${error.errorType}-${error.errorMessage}`)
            .digest('hex');
        return hash.substring(0, 8);
    }
    trimMetricsHistory(metrics) {
        if (metrics.length > this.config.maxMetricsHistory) {
            metrics.splice(0, metrics.length - this.config.maxMetricsHistory);
        }
    }
    destroy() {
        if (this.collectionInterval) {
            clearInterval(this.collectionInterval);
            this.collectionInterval = null;
        }
        this.removeAllListeners();
    }
}
exports.MetricsCollector = MetricsCollector;
//# sourceMappingURL=MetricsCollector.js.map