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
export declare class AlertingSystem extends EventEmitter {
    private config;
    private alertRules;
    private activeAlerts;
    private alertHistory;
    private alertCounts;
    constructor(config: AlertingConfig);
    private setupDefaultRules;
    addAlertRule(rule: AlertRule): void;
    updateAlertRule(ruleId: string, updates: Partial<AlertRule>): void;
    removeAlertRule(ruleId: string): void;
    getAlertRules(): AlertRule[];
    checkSystemMetrics(metrics: SystemHealthMetrics): void;
    checkChainMetrics(metrics: ChainHealthMetrics): void;
    checkErrorMetrics(error: ErrorMetrics): void;
    private triggerAlert;
    resolveAlert(alertId: string, resolvedBy?: string): void;
    acknowledgeAlert(alertId: string, acknowledgedBy: string): void;
    getActiveAlerts(): Alert[];
    getAlertHistory(limit?: number): Alert[];
    getAlertsByRule(ruleId: string): Alert[];
    getAlertsBySeverity(severity: Alert['severity']): Alert[];
    private extractMetricValue;
    private evaluateCondition;
    private checkRateLimit;
    private sendAlert;
    private sendEmailAlert;
    private sendSlackAlert;
    private sendWebhookAlert;
    private getSeverityColor;
    private generateAlertId;
    getAlertStatistics(): {
        totalAlerts: number;
        activeAlerts: number;
        alertsBySeverity: Record<Alert['severity'], number>;
        alertsByRule: Record<string, number>;
        averageResolutionTime: number;
    };
}
//# sourceMappingURL=AlertingSystem.d.ts.map