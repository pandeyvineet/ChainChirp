import { EventEmitter } from 'events';
import { AlertRule, Alert, SystemHealthMetrics, ChainHealthMetrics, ErrorMetrics } from '../types/monitoring';

export interface AlertingConfig {
  enableEmailAlerts: boolean;
  enableSlackAlerts: boolean;
  enableWebhookAlerts: boolean;
  emailRecipients: string[];
  slackWebhookUrl?: string;
  webhookUrl?: string;
  maxAlertsPerHour: number;
}

export class AlertingSystem extends EventEmitter {
  private alertRules: Map<string, AlertRule> = new Map();
  private activeAlerts: Map<string, Alert> = new Map();
  private alertHistory: Alert[] = [];
  private alertCounts: Map<string, { count: number; resetTime: number }> = new Map();

  constructor(private config: AlertingConfig) {
    super();
    this.setupDefaultRules();
  }

  private setupDefaultRules(): void {
    const defaultRules: AlertRule[] = [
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

  public addAlertRule(rule: AlertRule): void {
    this.alertRules.set(rule.id, rule);
    this.emit('ruleAdded', rule);
  }

  public updateAlertRule(ruleId: string, updates: Partial<AlertRule>): void {
    const rule = this.alertRules.get(ruleId);
    if (rule) {
      const updatedRule = { ...rule, ...updates };
      this.alertRules.set(ruleId, updatedRule);
      this.emit('ruleUpdated', updatedRule);
    }
  }

  public removeAlertRule(ruleId: string): void {
    const rule = this.alertRules.get(ruleId);
    if (rule) {
      this.alertRules.delete(ruleId);
      this.emit('ruleRemoved', rule);
    }
  }

  public getAlertRules(): AlertRule[] {
    return Array.from(this.alertRules.values());
  }

  public checkSystemMetrics(metrics: SystemHealthMetrics): void {
    this.alertRules.forEach(rule => {
      if (!rule.enabled) return;

      const value = this.extractMetricValue(metrics, rule.metric);
      if (value !== null && this.evaluateCondition(value, rule.threshold, rule.operator)) {
        this.triggerAlert(rule, value);
      }
    });
  }

  public checkChainMetrics(metrics: ChainHealthMetrics): void {
    this.alertRules.forEach(rule => {
      if (!rule.enabled) return;

      const value = this.extractMetricValue(metrics, rule.metric);
      if (value !== null && this.evaluateCondition(value, rule.threshold, rule.operator)) {
        this.triggerAlert(rule, value, `Chain ${metrics.chainName} (${metrics.chainId})`);
      }
    });
  }

  public checkErrorMetrics(error: ErrorMetrics): void {
    if (error.severity === 'critical') {
      const criticalErrorRule: AlertRule = {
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

  private triggerAlert(rule: AlertRule, value: number, context?: string): void {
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

    const alert: Alert = {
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

  public resolveAlert(alertId: string, resolvedBy?: string): void {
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

  public acknowledgeAlert(alertId: string, acknowledgedBy: string): void {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.acknowledgedBy = acknowledgedBy;
      this.emit('alertAcknowledged', alert);
    }
  }

  public getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values());
  }

  public getAlertHistory(limit?: number): Alert[] {
    return limit ? this.alertHistory.slice(-limit) : this.alertHistory;
  }

  public getAlertsByRule(ruleId: string): Alert[] {
    return this.alertHistory.filter(alert => alert.ruleId === ruleId);
  }

  public getAlertsBySeverity(severity: Alert['severity']): Alert[] {
    return this.alertHistory.filter(alert => alert.severity === severity);
  }

  private extractMetricValue(metrics: any, metricName: string): number | null {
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

  private evaluateCondition(value: number, threshold: number, operator: AlertRule['operator']): boolean {
    switch (operator) {
      case 'gt': return value > threshold;
      case 'lt': return value < threshold;
      case 'eq': return value === threshold;
      case 'gte': return value >= threshold;
      case 'lte': return value <= threshold;
      default: return false;
    }
  }

  private checkRateLimit(ruleId: string): boolean {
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

  private async sendAlert(alert: Alert): Promise<void> {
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
    } catch (error) {
      console.error('Failed to send alert:', error);
      this.emit('alertSendError', { alert, error });
    }
  }

  private async sendEmailAlert(alert: Alert): Promise<void> {
    // Implementation would use email service (SendGrid, SES, etc.)
    console.log(`Email alert sent: ${alert.message}`);
  }

  private async sendSlackAlert(alert: Alert): Promise<void> {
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

  private async sendWebhookAlert(alert: Alert): Promise<void> {
    const payload = {
      type: 'alert',
      alert,
      timestamp: new Date().toISOString()
    };

    // Implementation would send HTTP POST to webhook URL
    console.log(`Webhook alert sent: ${JSON.stringify(payload)}`);
  }

  private getSeverityColor(severity: Alert['severity']): string {
    const colors = {
      low: '#36a64f',      // Green
      medium: '#ff9500',   // Orange
      high: '#ff0000',     // Red
      critical: '#8b0000'  // Dark Red
    };
    return colors[severity];
  }

  private generateAlertId(): string {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public getAlertStatistics(): {
    totalAlerts: number;
    activeAlerts: number;
    alertsBySeverity: Record<Alert['severity'], number>;
    alertsByRule: Record<string, number>;
    averageResolutionTime: number;
  } {
    const alertsBySeverity = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0
    };

    const alertsByRule: Record<string, number> = {};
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