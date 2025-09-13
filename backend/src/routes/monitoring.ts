import { Router } from 'express';
import { MonitoringSystem } from '../../../monitoring/src';
import { createMonitoringMiddleware } from '../middleware/monitoring';

export function createMonitoringRoutes(monitoringSystem: MonitoringSystem): Router {
  const router = Router();
  
  const middleware = createMonitoringMiddleware({
    monitoringSystem,
    enablePerformanceTracking: true,
    enableErrorTracking: true,
    enableUserTracking: true,
    excludePaths: ['/health', '/metrics', '/monitoring']
  });

  // Health check endpoint
  router.get('/health', middleware.healthCheck);

  // Metrics export endpoint
  router.get('/metrics', middleware.metrics);

  // Dashboard data endpoint
  router.get('/dashboard', middleware.dashboard);

  // System status endpoint
  router.get('/status', async (req, res) => {
    try {
      const status = await monitoringSystem.getSystemStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get system status',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Analytics query endpoint
  router.post('/analytics/query', async (req, res) => {
    try {
      const dashboard = monitoringSystem.getDashboard();
      const result = await dashboard.executeAnalyticsQuery(req.body);
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to execute analytics query',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Generate report endpoint
  router.post('/reports/generate', async (req, res) => {
    try {
      const { type, timeRange, config } = req.body;
      const reportGenerator = monitoringSystem.getReportGenerator();
      const report = await reportGenerator.generateReport(type, timeRange, config);
      res.json(report);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to generate report',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Schedule report endpoint
  router.post('/reports/schedule', async (req, res) => {
    try {
      const { type, config } = req.body;
      const reportGenerator = monitoringSystem.getReportGenerator();
      const scheduleId = reportGenerator.scheduleReport(type, config);
      res.json({ scheduleId });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to schedule report',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Cancel scheduled report endpoint
  router.delete('/reports/schedule/:scheduleId', async (req, res) => {
    try {
      const { scheduleId } = req.params;
      const reportGenerator = monitoringSystem.getReportGenerator();
      reportGenerator.cancelScheduledReport(scheduleId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to cancel scheduled report',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Get alerts endpoint
  router.get('/alerts', (req, res) => {
    try {
      const dashboard = monitoringSystem.getDashboard();
      const { severity, active } = req.query;
      
      const filter: any = {};
      if (severity) filter.severity = severity;
      if (active !== undefined) filter.active = active === 'true';
      
      const alerts = dashboard.getAlerts(filter);
      res.json(alerts);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get alerts',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Acknowledge alert endpoint
  router.post('/alerts/:alertId/acknowledge', (req, res) => {
    try {
      const { alertId } = req.params;
      const { acknowledgedBy } = req.body;
      
      const dashboard = monitoringSystem.getDashboard();
      dashboard.acknowledgeAlert(alertId, acknowledgedBy);
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to acknowledge alert',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Resolve alert endpoint
  router.post('/alerts/:alertId/resolve', (req, res) => {
    try {
      const { alertId } = req.params;
      const { resolvedBy } = req.body;
      
      const dashboard = monitoringSystem.getDashboard();
      dashboard.resolveAlert(alertId, resolvedBy);
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to resolve alert',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Alert rules management
  router.get('/alerts/rules', (req, res) => {
    try {
      const dashboard = monitoringSystem.getDashboard();
      const rules = dashboard.getAlertRules();
      res.json(rules);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get alert rules',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  router.post('/alerts/rules', (req, res) => {
    try {
      const dashboard = monitoringSystem.getDashboard();
      dashboard.addAlertRule(req.body);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to add alert rule',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  router.put('/alerts/rules/:ruleId', (req, res) => {
    try {
      const { ruleId } = req.params;
      const dashboard = monitoringSystem.getDashboard();
      dashboard.updateAlertRule(ruleId, req.body);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to update alert rule',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  router.delete('/alerts/rules/:ruleId', (req, res) => {
    try {
      const { ruleId } = req.params;
      const dashboard = monitoringSystem.getDashboard();
      dashboard.removeAlertRule(ruleId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to remove alert rule',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // User insights endpoint
  router.get('/analytics/users/:userId/insights', async (req, res) => {
    try {
      const { userId } = req.params;
      const dashboard = monitoringSystem.getDashboard();
      const insights = await dashboard.getUserInsights(userId);
      res.json(insights);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get user insights',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Platform insights endpoint
  router.get('/analytics/insights', (req, res) => {
    try {
      const dashboard = monitoringSystem.getDashboard();
      const insights = dashboard.getInsights();
      res.json(insights);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get platform insights',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  return router;
}