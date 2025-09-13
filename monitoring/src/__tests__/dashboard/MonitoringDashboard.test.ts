import { MonitoringDashboard, DashboardConfig } from '../../dashboard/MonitoringDashboard';
import { SystemHealthMetrics, ChainHealthMetrics, PlatformUsageMetrics } from '../../types/monitoring';

describe('MonitoringDashboard', () => {
  let dashboard: MonitoringDashboard;
  let config: DashboardConfig;

  beforeEach(() => {
    config = {
      refreshIntervalMs: 1000,
      maxDataPoints: 100,
      enableRealTimeUpdates: false,
      alertingConfig: {
        enableEmailAlerts: false,
        enableSlackAlerts: false,
        enableWebhookAlerts: false,
        emailRecipients: [],
        maxAlertsPerHour: 10
      }
    };
    dashboard = new MonitoringDashboard(config);
  });

  afterEach(() => {
    dashboard.destroy();
  });

  describe('Dashboard Initialization', () => {
    it('should initialize with default dashboard data', () => {
      const dashboardData = dashboard.getDashboardData();

      expect(dashboardData).toMatchObject({
        systemHealth: {
          current: expect.any(Object),
          history: expect.any(Array),
          status: 'healthy'
        },
        chainHealth: {
          chains: expect.any(Map)
        },
        platformMetrics: {
          current: expect.any(Object),
          history: expect.any(Array),
          trends: expect.any(Object)
        },
        alerts: {
          active: expect.any(Array),
          recent: expect.any(Array),
          statistics: expect.any(Object)
        },
        insights: expect.any(Array),
        performance: expect.any(Object)
      });
    });

    it('should have empty initial state', () => {
      const dashboardData = dashboard.getDashboardData();

      expect(dashboardData.systemHealth.history).toHaveLength(0);
      expect(dashboardData.chainHealth.chains.size).toBe(0);
      expect(dashboardData.platformMetrics.history).toHaveLength(0);
      expect(dashboardData.alerts.active).toHaveLength(0);
      expect(dashboardData.insights).toHaveLength(0);
    });
  });

  describe('System Health Monitoring', () => {
    it('should update system health data', () => {
      const systemHealthSpy = jest.fn();
      dashboard.on('systemHealthUpdated', systemHealthSpy);

      const mockMetrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 75,
        memoryUsage: 60,
        diskUsage: 40,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 2,
        responseTime: 500
      };

      // Simulate metrics collection
      dashboard['updateSystemHealth'](mockMetrics);

      const dashboardData = dashboard.getDashboardData();
      expect(dashboardData.systemHealth.current).toEqual(mockMetrics);
      expect(dashboardData.systemHealth.history).toHaveLength(1);
      expect(dashboardData.systemHealth.status).toBe('warning'); // High CPU

      expect(systemHealthSpy).toHaveBeenCalledWith(dashboardData.systemHealth);
    });

    it('should determine correct health status', () => {
      // Test healthy status
      const healthyMetrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 50,
        memoryUsage: 50,
        diskUsage: 40,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 1,
        responseTime: 500
      };

      dashboard['updateSystemHealth'](healthyMetrics);
      expect(dashboard.getDashboardData().systemHealth.status).toBe('healthy');

      // Test warning status
      const warningMetrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 75, // Above 70%
        memoryUsage: 50,
        diskUsage: 40,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 1,
        responseTime: 500
      };

      dashboard['updateSystemHealth'](warningMetrics);
      expect(dashboard.getDashboardData().systemHealth.status).toBe('warning');

      // Test critical status
      const criticalMetrics: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 95, // Above 90%
        memoryUsage: 50,
        diskUsage: 40,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 1,
        responseTime: 500
      };

      dashboard['updateSystemHealth'](criticalMetrics);
      expect(dashboard.getDashboardData().systemHealth.status).toBe('critical');
    });

    it('should limit system health history', () => {
      const limitedDashboard = new MonitoringDashboard({
        ...config,
        maxDataPoints: 2
      });

      const metrics1: SystemHealthMetrics = {
        timestamp: new Date(),
        cpuUsage: 50,
        memoryUsage: 50,
        diskUsage: 40,
        networkLatency: 100,
        activeConnections: 50,
        errorRate: 1,
        responseTime: 500
      };

      const metrics2: SystemHealthMetrics = { ...metrics1, cpuUsage: 60 };
      const metrics3: SystemHealthMetrics = { ...metrics1, cpuUsage: 70 };

      limitedDashboard['updateSystemHealth'](metrics1);
      limitedDashboard['updateSystemHealth'](metrics2);
      limitedDashboard['updateSystemHealth'](metrics3);

      const history = limitedDashboard.getDashboardData().systemHealth.history;
      expect(history).toHaveLength(2);
      expect(history[0].cpuUsage).toBe(60); // First entry should be removed
      expect(history[1].cpuUsage).toBe(70);

      limitedDashboard.destroy();
    });
  });

  describe('Chain Health Monitoring', () => {
    it('should update chain health data', () => {
      const chainHealthSpy = jest.fn();
      dashboard.on('chainHealthUpdated', chainHealthSpy);

      const mockChainMetrics: ChainHealthMetrics = {
        chainId: 1,
        chainName: 'Ethereum',
        blockHeight: 1000000,
        gasPrice: '20',
        isHealthy: true,
        lastBlockTime: new Date(),
        rpcLatency: 500,
        transactionCount: 1000,
        failedTransactions: 10
      };

      dashboard['updateChainHealth'](mockChainMetrics);

      const dashboardData = dashboard.getDashboardData();
      const chainData = dashboardData.chainHealth.chains.get(1);

      expect(chainData).toBeDefined();
      expect(chainData?.current).toEqual(mockChainMetrics);
      expect(chainData?.history).toHaveLength(1);
      expect(chainData?.status).toBe('healthy');

      expect(chainHealthSpy).toHaveBeenCalledWith({
        chainId: 1,
        data: chainData
      });
    });

    it('should determine correct chain health status', () => {
      // Test healthy chain
      const healthyChain: ChainHealthMetrics = {
        chainId: 1,
        chainName: 'Ethereum',
        blockHeight: 1000000,
        gasPrice: '20',
        isHealthy: true,
        lastBlockTime: new Date(),
        rpcLatency: 1000,
        transactionCount: 1000,
        failedTransactions: 10
      };

      dashboard['updateChainHealth'](healthyChain);
      expect(dashboard.getDashboardData().chainHealth.chains.get(1)?.status).toBe('healthy');

      // Test warning chain
      const warningChain: ChainHealthMetrics = {
        ...healthyChain,
        rpcLatency: 6000 // Above 5000ms
      };

      dashboard['updateChainHealth'](warningChain);
      expect(dashboard.getDashboardData().chainHealth.chains.get(1)?.status).toBe('warning');

      // Test critical chain
      const criticalChain: ChainHealthMetrics = {
        ...healthyChain,
        isHealthy: false
      };

      dashboard['updateChainHealth'](criticalChain);
      expect(dashboard.getDashboardData().chainHealth.chains.get(1)?.status).toBe('critical');
    });

    it('should handle multiple chains', () => {
      const ethereumMetrics: ChainHealthMetrics = {
        chainId: 1,
        chainName: 'Ethereum',
        blockHeight: 1000000,
        gasPrice: '20',
        isHealthy: true,
        lastBlockTime: new Date(),
        rpcLatency: 500,
        transactionCount: 1000,
        failedTransactions: 10
      };

      const polygonMetrics: ChainHealthMetrics = {
        chainId: 137,
        chainName: 'Polygon',
        blockHeight: 2000000,
        gasPrice: '1',
        isHealthy: true,
        lastBlockTime: new Date(),
        rpcLatency: 300,
        transactionCount: 2000,
        failedTransactions: 5
      };

      dashboard['updateChainHealth'](ethereumMetrics);
      dashboard['updateChainHealth'](polygonMetrics);

      const dashboardData = dashboard.getDashboardData();
      expect(dashboardData.chainHealth.chains.size).toBe(2);
      expect(dashboardData.chainHealth.chains.has(1)).toBe(true);
      expect(dashboardData.chainHealth.chains.has(137)).toBe(true);
    });
  });

  describe('Platform Metrics Monitoring', () => {
    it('should update platform metrics data', () => {
      const platformMetricsSpy = jest.fn();
      dashboard.on('platformMetricsUpdated', platformMetricsSpy);

      const mockPlatformMetrics: PlatformUsageMetrics = {
        timestamp: new Date(),
        dailyActiveUsers: 1000,
        monthlyActiveUsers: 5000,
        totalPosts: 10000,
        totalEngagements: 50000,
        totalTokensDistributed: '100000',
        totalNFTsMinted: 2000,
        totalStaked: '50000',
        bridgeVolume: '10000',
        marketplaceVolume: '5000'
      };

      dashboard['updatePlatformMetrics'](mockPlatformMetrics);

      const dashboardData = dashboard.getDashboardData();
      expect(dashboardData.platformMetrics.current).toEqual(mockPlatformMetrics);
      expect(dashboardData.platformMetrics.history).toHaveLength(1);

      expect(platformMetricsSpy).toHaveBeenCalledWith(dashboardData.platformMetrics);
    });

    it('should calculate growth trends', () => {
      const metrics1: PlatformUsageMetrics = {
        timestamp: new Date(),
        dailyActiveUsers: 1000,
        monthlyActiveUsers: 5000,
        totalPosts: 10000,
        totalEngagements: 50000,
        totalTokensDistributed: '100000',
        totalNFTsMinted: 2000,
        totalStaked: '50000',
        bridgeVolume: '10000',
        marketplaceVolume: '5000'
      };

      const metrics2: PlatformUsageMetrics = {
        ...metrics1,
        timestamp: new Date(),
        dailyActiveUsers: 1100, // 10% increase
        totalEngagements: 55000, // 10% increase
        totalPosts: 10500 // 5% increase
      };

      dashboard['updatePlatformMetrics'](metrics1);
      dashboard['updatePlatformMetrics'](metrics2);

      const dashboardData = dashboard.getDashboardData();
      expect(dashboardData.platformMetrics.trends.userGrowth).toBe(10);
      expect(dashboardData.platformMetrics.trends.engagementGrowth).toBe(10);
      expect(dashboardData.platformMetrics.trends.contentGrowth).toBe(5);
    });
  });

  describe('Alert Management', () => {
    it('should add and track alerts', () => {
      const alertAddedSpy = jest.fn();
      dashboard.on('alertAdded', alertAddedSpy);

      const mockAlert = {
        id: 'alert123',
        ruleId: 'test-rule',
        timestamp: new Date(),
        severity: 'high' as const,
        message: 'Test alert',
        value: 85,
        threshold: 80,
        resolved: false
      };

      dashboard['addAlert'](mockAlert);

      const dashboardData = dashboard.getDashboardData();
      expect(dashboardData.alerts.active).toHaveLength(1);
      expect(dashboardData.alerts.recent).toHaveLength(1);
      expect(dashboardData.alerts.active[0]).toEqual(mockAlert);

      expect(alertAddedSpy).toHaveBeenCalledWith(mockAlert);
    });

    it('should resolve alerts', () => {
      const alertRemovedSpy = jest.fn();
      dashboard.on('alertRemoved', alertRemovedSpy);

      const mockAlert = {
        id: 'alert123',
        ruleId: 'test-rule',
        timestamp: new Date(),
        severity: 'high' as const,
        message: 'Test alert',
        value: 85,
        threshold: 80,
        resolved: false
      };

      dashboard['addAlert'](mockAlert);
      dashboard['resolveAlert']({ ...mockAlert, resolved: true });

      const dashboardData = dashboard.getDashboardData();
      expect(dashboardData.alerts.active).toHaveLength(0);
      expect(dashboardData.alerts.recent).toHaveLength(1); // Still in recent

      expect(alertRemovedSpy).toHaveBeenCalledWith(expect.objectContaining({
        id: 'alert123',
        resolved: true
      }));
    });

    it('should limit recent alerts history', () => {
      // Add more than 100 alerts
      for (let i = 0; i < 105; i++) {
        const mockAlert = {
          id: `alert${i}`,
          ruleId: 'test-rule',
          timestamp: new Date(),
          severity: 'low' as const,
          message: `Test alert ${i}`,
          value: 50,
          threshold: 40,
          resolved: false
        };
        dashboard['addAlert'](mockAlert);
      }

      const dashboardData = dashboard.getDashboardData();
      expect(dashboardData.alerts.recent).toHaveLength(100); // Limited to 100
      expect(dashboardData.alerts.active).toHaveLength(105); // All active
    });
  });

  describe('Public API Methods', () => {
    it('should provide system health data', () => {
      const systemHealth = dashboard.getSystemHealth();
      expect(systemHealth).toMatchObject({
        current: expect.any(Object),
        history: expect.any(Array),
        status: expect.any(String)
      });
    });

    it('should provide chain health data', () => {
      const mockChainMetrics: ChainHealthMetrics = {
        chainId: 1,
        chainName: 'Ethereum',
        blockHeight: 1000000,
        gasPrice: '20',
        isHealthy: true,
        lastBlockTime: new Date(),
        rpcLatency: 500,
        transactionCount: 1000,
        failedTransactions: 10
      };

      dashboard['updateChainHealth'](mockChainMetrics);

      const allChainHealth = dashboard.getChainHealth();
      const specificChainHealth = dashboard.getChainHealth(1);

      expect(allChainHealth).toHaveProperty('1');
      expect(specificChainHealth).toBeDefined();
      expect(specificChainHealth?.current.chainId).toBe(1);
    });

    it('should provide platform metrics', () => {
      const platformMetrics = dashboard.getPlatformMetrics();
      expect(platformMetrics).toMatchObject({
        current: expect.any(Object),
        history: expect.any(Array),
        trends: expect.any(Object)
      });
    });

    it('should provide insights', () => {
      const insights = dashboard.getInsights();
      expect(insights).toEqual([]);
    });

    it('should provide performance metrics', () => {
      const performance = dashboard.getPerformanceMetrics();
      expect(performance).toMatchObject({
        averageResponseTime: expect.any(Number),
        errorRate: expect.any(Number),
        throughput: expect.any(Number),
        uptime: expect.any(Number)
      });
    });

    it('should export data in JSON format', async () => {
      const jsonData = await dashboard.exportData('json');
      expect(() => JSON.parse(jsonData)).not.toThrow();
      
      const parsedData = JSON.parse(jsonData);
      expect(parsedData).toHaveProperty('systemHealth');
      expect(parsedData).toHaveProperty('chainHealth');
      expect(parsedData).toHaveProperty('platformMetrics');
      expect(parsedData).toHaveProperty('alerts');
      expect(parsedData).toHaveProperty('insights');
    });

    it('should export data in CSV format', async () => {
      const csvData = await dashboard.exportData('csv');
      expect(csvData).toContain('timestamp,metric,value');
      expect(typeof csvData).toBe('string');
    });
  });

  describe('Event Handling', () => {
    it('should emit dashboard updated events', () => {
      const dashboardUpdatedSpy = jest.fn();
      dashboard.on('dashboardUpdated', dashboardUpdatedSpy);

      // Enable real-time updates for this test
      const realtimeDashboard = new MonitoringDashboard({
        ...config,
        enableRealTimeUpdates: true,
        refreshIntervalMs: 100
      });

      realtimeDashboard.on('dashboardUpdated', dashboardUpdatedSpy);

      // Wait for at least one update cycle
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          expect(dashboardUpdatedSpy).toHaveBeenCalled();
          realtimeDashboard.destroy();
          resolve();
        }, 150);
      });
    });

    it('should handle dashboard errors', () => {
      const dashboardErrorSpy = jest.fn();
      dashboard.on('dashboardError', dashboardErrorSpy);

      // This would normally be triggered by actual errors in updateDashboard
      dashboard.emit('dashboardError', new Error('Test error'));

      expect(dashboardErrorSpy).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('Resource Management', () => {
    it('should clean up resources on destroy', () => {
      const realtimeDashboard = new MonitoringDashboard({
        ...config,
        enableRealTimeUpdates: true
      });

      // Add some listeners
      const listener = jest.fn();
      realtimeDashboard.on('dashboardUpdated', listener);

      realtimeDashboard.destroy();

      // Verify cleanup
      expect(realtimeDashboard.listenerCount('dashboardUpdated')).toBe(0);
    });
  });
});