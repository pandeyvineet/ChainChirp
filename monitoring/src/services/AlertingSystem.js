"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlertingSystem = void 0;
const events_1 = require("events");
class AlertingSystem extends events_1.EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.alertRules = new Map();
        this.activeAlerts = new Map();
        this.alertHistory = [];
        this.alertCounts = new Map();
        this.setupDefaultRules();
    }
    setupDefaultRules() {
        const defaultRules = [
            {
                id: 'high-cpu-usage',
                name: 'High CPU Usage',
                description: 'CPU usage exceeds 80%',
                metric: 'cpuUsage',
                threshold: 80,
                operator: 'gt',
                severity: 'high',
                enabled: true,
                cooldownPeriod: 15
            },
            {
                id: 'high-memory-usage',
                name: 'High Memory Usage',
                description: 'Memory usage exceeds 85%',
                metric: 'memoryUsage',
                threshold: 85,
                operator: 'gt',
                severity: 'high',
                enabled: true,
                cooldownPeriod: 15
            },
            {
                id: 'high-error-rate',
                name: 'High Error Rate',
                description: 'Error rate exceeds 10 errors per minute',
                metric: 'errorRate',
                threshold: 10,
                operator: 'gt',
                severity: 'critical',
                enabled: true,
                cooldownPeriod: 5
            },
            {
                id: 'slow-response-time',
                name: 'Slow Response Time',
                description: 'Average response time exceeds 2 seconds',
                metric: 'responseTime',
                threshold: 2000,
                operator: 'gt',
                severity: 'medium',
                enabled: true,
                cooldownPeriod: 10
            },
            {
                id: 'chain-unhealthy',
                name: 'Chain Unhealthy',
                description: 'Blockchain connection is unhealthy',
                metric: 'isHealthy',
                threshold: 0,
                operator: 'eq',
                severity: 'critical',
                enabled: true,
                cooldownPeriod: 5
            },
            {
                id: 'high-rpc-latency',
                name: 'High RPC Latency',
                description: 'RPC latency exceeds 5 seconds',
                metric: 'rpcLatency',
                threshold: 5000,
                operator: 'gt',
                severity: 'medium',
                enabled: true,
                cooldownPeriod: 10
            }
        ];
        defaultRules.forEach(rule => this.alertRules.set(rule.id, rule));
    }
    addAlertRule(rule) {
        this.alertRules.set(rule.id, rule);
        this.emit('ruleAdded', rule);
    }
    updateAlertRule(ruleId, updates) {
        const rule = this.alertRules.get(ruleId);
        if (rule) {
            const updatedRule = { ...rule, ...updates };
            this.alertRules.set(ruleId, updatedRule);
            this.emit('ruleUpdated', updatedRule);
        }
    }
    removeAlertRule(ruleId) {
        const rule = this.alertRules.get(ruleId);
        if (rule) {
            this.alertRules.delete(ruleId);
            this.emit('ruleRemoved', rule);
        }
    }
    getAlertRules() {
        return Array.from(this.alertRules.values());
    }
    checkSystemMetrics(metrics) {
        this.alertRules.forEach(rule => {
            if (!rule.enabled)
                return;
            const value = this.extractMetricValue(metrics, rule.metric);
            if (value !== null && this.evaluateCondition(value, rule.threshold, rule.operator)) {
                this.triggerAlert(rule, value);
            }
        });
    }
    checkChainMetrics(metrics) {
        this.alertRules.forEach(rule => {
            if (!rule.enabled)
                return;
            const value = this.extractMetricValue(metrics, rule.metric);
            if (value !== null && this.evaluateCondition(value, rule.threshold, rule.operator)) {
                this.triggerAlert(rule, value, `Chain ${metrics.chainName} (${metrics.chainId})`);
            }
        });
    }
    checkErrorMetrics(error) {
        if (error.severity === 'critical') {
            const criticalErrorRule = {
                id: 'critical-error',
                name: 'Critical Error',
                description: 'A critical error has occurred',
                metric: 'severity',
                threshold: 0,
                operator: 'eq',
                severity: 'critical',
                enabled: true,
                cooldownPeriod: 0
            };
            this.triggerAlert(criticalErrorRule, 1, `Error: ${error.errorMessage}`);
        }
    }
    triggerAlert(rule, value, context) {
        // Check cooldown period
        if (rule.lastTriggered) {
            const timeSinceLastTrigger = Date.now() - rule.lastTriggered.getTime();
            if (timeSinceLastTrigger < rule.cooldownPeriod * 60 * 1000) {
                return; // Still in cooldown
            }
        }
        // Check rate limiting
        if (!this.checkRateLimit(rule.id)) {
            return;
        }
        const alert = {
            id: this.generateAlertId(),
            ruleId: rule.id,
            timestamp: new Date(),
            severity: rule.severity,
            message: context ? `${rule.description} - ${context}` : rule.description,
            value,
            threshold: rule.threshold,
            resolved: false
        };
        this.activeAlerts.set(alert.id, alert);
        this.alertHistory.push(alert);
        // Update rule last triggered time
        rule.lastTriggered = new Date();
        this.alertRules.set(rule.id, rule);
        this.emit('alert', alert);
        this.sendAlert(alert);
    }
    resolveAlert(alertId, resolvedBy) {
        const alert = this.activeAlerts.get(alertId);
        if (alert && !alert.resolved) {
            alert.resolved = true;
            alert.resolvedAt = new Date();
            if (resolvedBy) {
                alert.acknowledgedBy = resolvedBy;
            }
            this.activeAlerts.delete(alertId);
            this.emit('alertResolved', alert);
        }
    }
    acknowledgeAlert(alertId, acknowledgedBy) {
        const alert = this.activeAlerts.get(alertId);
        if (alert) {
            alert.acknowledgedBy = acknowledgedBy;
            this.emit('alertAcknowledged', alert);
        }
    }
    getActiveAlerts() {
        return Array.from(this.activeAlerts.values());
    }
    getAlertHistory(limit) {
        return limit ? this.alertHistory.slice(-limit) : this.alertHistory;
    }
    getAlertsByRule(ruleId) {
        return this.alertHistory.filter(alert => alert.ruleId === ruleId);
    }
    getAlertsBySeverity(severity) {
        return this.alertHistory.filter(alert => alert.severity === severity);
    }
    extractMetricValue(metrics, metricName) {
        const value = metrics[metricName];
        if (typeof value === 'number') {
            return value;
        }
        if (typeof value === 'boolean') {
            return value ? 1 : 0;
        }
        if (typeof value === 'string') {
            const parsed = parseFloat(value);
            return isNaN(parsed) ? null : parsed;
        }
        return null;
    }
    evaluateCondition(value, threshold, operator) {
        switch (operator) {
            case 'gt': return value > threshold;
            case 'lt': return value < threshold;
            case 'eq': return value === threshold;
            case 'gte': return value >= threshold;
            case 'lte': return value <= threshold;
            default: return false;
        }
    }
    checkRateLimit(ruleId) {
        const now = Date.now();
        const hourMs = 60 * 60 * 1000;
        const rateLimit = this.alertCounts.get(ruleId);
        if (!rateLimit || now > rateLimit.resetTime) {
            this.alertCounts.set(ruleId, { count: 1, resetTime: now + hourMs });
            return true;
        }
        if (rateLimit.count >= this.config.maxAlertsPerHour) {
            return false;
        }
        rateLimit.count++;
        return true;
    }
    async sendAlert(alert) {
        try {
            if (this.config.enableEmailAlerts && this.config.emailRecipients.length > 0) {
                await this.sendEmailAlert(alert);
            }
            if (this.config.enableSlackAlerts && this.config.slackWebhookUrl) {
                await this.sendSlackAlert(alert);
            }
            if (this.config.enableWebhookAlerts && this.config.webhookUrl) {
                await this.sendWebhookAlert(alert);
            }
        }
        catch (error) {
            console.error('Failed to send alert:', error);
            this.emit('alertSendError', { alert, error });
        }
    }
    async sendEmailAlert(alert) {
        // Implementation would use email service (SendGrid, SES, etc.)
        console.log(`Email alert sent: ${alert.message}`);
    }
    async sendSlackAlert(alert) {
        const payload = {
            text: `🚨 ${alert.severity.toUpperCase()} Alert`,
            attachments: [
                {
                    color: this.getSeverityColor(alert.severity),
                    fields: [
                        { title: 'Message', value: alert.message, short: false },
                        { title: 'Value', value: alert.value.toString(), short: true },
                        { title: 'Threshold', value: alert.threshold.toString(), short: true },
                        { title: 'Time', value: alert.timestamp.toISOString(), short: true }
                    ]
                }
            ]
        };
        // Implementation would send to Slack webhook
        console.log(`Slack alert sent: ${JSON.stringify(payload)}`);
    }
    async sendWebhookAlert(alert) {
        const payload = {
            type: 'alert',
            alert,
            timestamp: new Date().toISOString()
        };
        // Implementation would send HTTP POST to webhook URL
        console.log(`Webhook alert sent: ${JSON.stringify(payload)}`);
    }
    getSeverityColor(severity) {
        const colors = {
            low: '#36a64f', // Green
            medium: '#ff9500', // Orange
            high: '#ff0000', // Red
            critical: '#8b0000' // Dark Red
        };
        return colors[severity];
    }
    generateAlertId() {
        return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    getAlertStatistics() {
        const alertsBySeverity = {
            low: 0,
            medium: 0,
            high: 0,
            critical: 0
        };
        const alertsByRule = {};
        let totalResolutionTime = 0;
        let resolvedAlertsCount = 0;
        this.alertHistory.forEach(alert => {
            alertsBySeverity[alert.severity]++;
            alertsByRule[alert.ruleId] = (alertsByRule[alert.ruleId] || 0) + 1;
            if (alert.resolved && alert.resolvedAt) {
                totalResolutionTime += alert.resolvedAt.getTime() - alert.timestamp.getTime();
                resolvedAlertsCount++;
            }
        });
        return {
            totalAlerts: this.alertHistory.length,
            activeAlerts: this.activeAlerts.size,
            alertsBySeverity,
            alertsByRule,
            averageResolutionTime: resolvedAlertsCount > 0 ? totalResolutionTime / resolvedAlertsCount : 0
        };
    }
}
exports.AlertingSystem = AlertingSystem;
//# sourceMappingURL=AlertingSystem.js.map