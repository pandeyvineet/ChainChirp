import { AlertingSystem, AlertingConfig } from '../../services/AlertingSystem';
import { SystemHealthMetrics, ChainHealthMetrics, ErrorMetrics, AlertRule, Alert } from '../../types/monitoring';

describe('AlertingSystem', () => {
  let alertingSystem: AlertingSystem;
  let config: AlertingConfig;

  beforeEach(() => {
    config = {
      enableEmailAlerts: false,
      enableSlackAlerts: false,
      enableWebhookAlerts: false,
      emailRecipients: [],
      maxAlertsPerHour: 10
    };
    alertingSystem = new AlertingSystem(config);
  });

  describe('Alert Rules Management', () => {
    it('should have default alert rules', () => {
      const rules = alertingSystem.getAlertRules();
      expect(rules.length).toBeGreaterThan(0);
      
      const cpuRule = rules.find(rule => rule.id === 'high-cpu-usage');
      expect(cpuRule).toBeDefined();
      expect(cpuRule?.threshold).toBe(80);
      expect(cpuRule?.operator).toBe('gt');
    });

    it('should add new alert rule', () => {
      const newRule: AlertRule = {
        id: 'test-rule',
        name: 'Test Rule',
        description: 'Test description',
        metric: 'testMetric',
        threshold: 50,
        operator: 'gt',
        severity: 'medium',
        enabled: true,
        cooldownPeriod: 5
      };

      alertingSystem.addAlertRule(newRule);

      const rules = alertingSystem.getAlertRules();
      const addedRule = rules.find(rule => rule.id === 'test-rule');
      expect(addedRule).toEqual(newRule);
    });

    it('should update existing alert rule', () => {
      const rules = alertingSystem.getAlertRules();
      const existingRule = rules[0];
      const originalThreshold = existingRule.threshold;

      alertingSystem.updateAlertRule(existingRule.id, { threshold: 90 });

      const updatedRules = alertingSystem.getAlertRules();
      const updatedRule = updatedRules.find(rule => rule.id === existingRule.id);
      expect(updatedRule?.threshold).toBe(90);
      expect(updatedRule?.threshold).not.toBe(originalThreshold);
    });

    it('should remove alert rule', () => {
      const rules = alertingSystem.getAlertRules();
      const ruleToRemove = rules[0];

      alertingSystem.removeAlertRule(ruleToRemove.id);

      const updatedRules = alertingSystem.getAlertRules();
      const removedRule = updatedRules.find(rule => rule.id === ruleToRemove.id);
      expect(removedRule).toBeUndefined();
    });

    it('should emit events when managing rules', () => {
      const addedSpy = jest.fn();
      const updatedSpy = jest.fn();
      const removedSpy = jest.fn();

      alertingSystem.on('ruleAdded', addedSpy);
      alertingSystem.on('ruleUpdated', updatedSpy);
      alertingSystem.on('ruleRemoved', removedSpy);

      const newRule: AlertRule = {
        id: 'test-rule',
        name: 'Test Rule',
        description: 'Test description',
        metric: 'testMetric',
        threshold: 50,
        operator: 'gt',
        severity: 'medium',
        enabled: true,
        cooldownPeriod: 5
      };

      alertingSystem.addAlertRule(newRule);
      alertingSystem.updateAlertRule(newRule.id, { threshold: 60 });
      alertingSystem.removeAlertRule(newRule.id);

      expect(addedSpy).toHaveBeenCalledWith(newRule);
      expect(updatedSpy).toHaveBeenCalledWith(expect.objectContaining({ threshold: 60 }));
      expect(removedSpy).toHaveBeenCalledWith(expect.objectContaining({ id: newRule.id }));
    });
  });

  describe('System Metrics Checking', () => {
    it('should trigger alert for high CPU usage', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85, // Above 80% threshold
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({
        severity: 'high',
        value: 85,
        threshold: 80
      }));
    });

    it('should trigger alert for high memory usage', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 50,
        memoryUsage: 90, // Above 85% threshold
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({
        severity: 'high',
        value: 90,
        threshold: 85
      }));
    });

    it('should trigger alert for high error rate', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 50,
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 15, // Above 10 threshold
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({
        severity: 'critical',
        value: 15,
        threshold: 10
      }));
    });

    it('should not trigger alert when metrics are within thresholds', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 50, // Below 80% threshold
        memoryUsage: 60, // Below 85% threshold
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2, // Below 10 threshold
        responseTime: 500 // Below 2000ms threshold
      };

      alertingSystem.checkSystemMetrics(metrics);

      expect(alertSpy).not.toHaveBeenCalled();
    });

    it('should not trigger alert for disabled rules', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      // Disable the high CPU usage rule
      alertingSystem.updateAlertRule('high-cpu-usage', { enabled: false });

      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 95, // Well above threshold
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      expect(alertSpy).not.toHaveBeenCalled();
    });
  });

  describe('Chain Metrics Checking', () => {
    it('should trigger alert for unhealthy chain', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const metrics: ChainHealthMetrics = {
        chainId: 1,
        chainName: 'Ethereum',
        blockHeight: 1000000,
        gasPrice: '20',
        isHealthy: false, // Unhealthy
        lastBlockTime: new Date(),
        rpcLatency: 1000,
        transactionCount: 100,
        failedTransactions: 5
      };

      alertingSystem.checkChainMetrics(metrics);

      expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({
        severity: 'critical',
        message: expect.stringContaining('Chain Ethereum (1)')
      }));
    });

    it('should trigger alert for high RPC latency', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const metrics: ChainHealthMetrics = {
        chainId: 137,
        chainName: 'Polygon',
        blockHeight: 1000000,
        gasPrice: '20',
        isHealthy: true,
        lastBlockTime: new Date(),
        rpcLatency: 6000, // Above 5000ms threshold
        transactionCount: 100,
        failedTransactions: 5
      };

      alertingSystem.checkChainMetrics(metrics);

      expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({
        severity: 'medium',
        value: 6000,
        threshold: 5000
      }));
    });
  });

  describe('Error Metrics Checking', () => {
    it('should trigger alert for critical errors', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const error: ErrorMetrics = {
        errorId: 'error123',
        timestamp: new Date(),
        errorType: 'SecurityError',
        errorMessage: 'Critical security breach',
        stackTrace: 'stack trace',
        severity: 'critical',
        resolved: false,
        count: 1
      };

      alertingSystem.checkErrorMetrics(error);

      expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({
        severity: 'critical',
        message: expect.stringContaining('Critical security breach')
      }));
    });

    it('should not trigger alert for non-critical errors', () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const error: ErrorMetrics = {
        errorId: 'error123',
        timestamp: new Date(),
        errorType: 'ValidationError',
        errorMessage: 'Invalid input',
        stackTrace: 'stack trace',
        severity: 'low',
        resolved: false,
        count: 1
      };

      alertingSystem.checkErrorMetrics(error);

      expect(alertSpy).not.toHaveBeenCalled();
    });
  });

  describe('Alert Management', () => {
    it('should track active alerts', () => {
      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      const activeAlerts = alertingSystem.getActiveAlerts();
      expect(activeAlerts).toHaveLength(1);
      expect(activeAlerts[0]).toMatchObject({
        severity: 'high',
        resolved: false
      });
    });

    it('should resolve alerts', () => {
      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      const activeAlerts = alertingSystem.getActiveAlerts();
      const alertId = activeAlerts[0].id;

      alertingSystem.resolveAlert(alertId, 'admin');

      const updatedActiveAlerts = alertingSystem.getActiveAlerts();
      expect(updatedActiveAlerts).toHaveLength(0);

      const history = alertingSystem.getAlertHistory();
      const resolvedAlert = history.find(alert => alert.id === alertId);
      expect(resolvedAlert?.resolved).toBe(true);
      expect(resolvedAlert?.acknowledgedBy).toBe('admin');
    });

    it('should acknowledge alerts', () => {
      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      const activeAlerts = alertingSystem.getActiveAlerts();
      const alertId = activeAlerts[0].id;

      alertingSystem.acknowledgeAlert(alertId, 'admin');

      const acknowledgedAlert = alertingSystem.getActiveAlerts().find(alert => alert.id === alertId);
      expect(acknowledgedAlert?.acknowledgedBy).toBe('admin');
    });

    it('should maintain alert history', () => {
      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 90,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      const history = alertingSystem.getAlertHistory();
      expect(history).toHaveLength(2); // CPU and memory alerts
    });

    it('should filter alerts by rule', () => {
      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 90,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      const cpuAlerts = alertingSystem.getAlertsByRule('high-cpu-usage');
      const memoryAlerts = alertingSystem.getAlertsByRule('high-memory-usage');

      expect(cpuAlerts).toHaveLength(1);
      expect(memoryAlerts).toHaveLength(1);
      expect(cpuAlerts[0].ruleId).toBe('high-cpu-usage');
      expect(memoryAlerts[0].ruleId).toBe('high-memory-usage');
    });

    it('should filter alerts by severity', () => {
      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85, // high severity
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 15, // critical severity
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      const highAlerts = alertingSystem.getAlertsBySeverity('high');
      const criticalAlerts = alertingSystem.getAlertsBySeverity('critical');

      expect(highAlerts).toHaveLength(1);
      expect(criticalAlerts).toHaveLength(1);
      expect(highAlerts[0].severity).toBe('high');
      expect(criticalAlerts[0].severity).toBe('critical');
    });
  });

  describe('Cooldown and Rate Limiting', () => {
    it('should respect cooldown period', async () => {
      const alertSpy = jest.fn();
      alertingSystem.on('alert', alertSpy);

      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 50,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      // First alert should trigger
      alertingSystem.checkSystemMetrics(metrics);
      expect(alertSpy).toHaveBeenCalledTimes(1);

      // Second alert within cooldown should not trigger
      alertingSystem.checkSystemMetrics(metrics);
      expect(alertSpy).toHaveBeenCalledTimes(1);
    });

    it('should enforce rate limiting', () => {
      const limitedConfig: AlertingConfig = {
        ...config,
        maxAlertsPerHour: 2
      };
      const limitedAlertingSystem = new AlertingSystem(limitedConfig);
      const alertSpy = jest.fn();
      limitedAlertingSystem.on('alert', alertSpy);

      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 90,
        diskUsage: 95,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      // Should trigger alerts for CPU and memory (2 alerts)
      limitedAlertingSystem.checkSystemMetrics(metrics);
      expect(alertSpy).toHaveBeenCalledTimes(2);

      // Additional metrics that would normally trigger alerts should be rate limited
      const additionalMetrics: SystemHealthMetrics = {
        ...metrics,
        cpuUsage: 95 // Even higher CPU
      };

      limitedAlertingSystem.checkSystemMetrics(additionalMetrics);
      // Should still be 2 due to rate limiting
      expect(alertSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('Alert Statistics', () => {
    it('should provide alert statistics', () => {
      const metrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 85,
        memoryUsage: 90,
        diskUsage: 30,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 15,
        responseTime: 500
      };

      alertingSystem.checkSystemMetrics(metrics);

      const stats = alertingSystem.getAlertStatistics();

      expect(stats).toMatchObject({
        totalAlerts: expect.any(Number),
        activeAlerts: expect.any(Number),
        alertsBySeverity: {
          low: expect.any(Number),
          medium: expect.any(Number),
          high: expect.any(Number),
          critical: expect.any(Number)
        },
        alertsByRule: expect.any(Object),
        averageResolutionTime: expect.any(Number)
      });

      expect(stats.totalAlerts).toBeGreaterThan(0);
      expect(stats.activeAlerts).toBeGreaterThan(0);
      expect(stats.alertsBySeverity.high).toBeGreaterThan(0);
      expect(stats.alertsBySeverity.critical).toBeGreaterThan(0);
    });
  });
});