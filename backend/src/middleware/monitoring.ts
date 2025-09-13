import { Request, Response, NextFunction } from 'express';
import { MonitoringSystem } from '../../../monitoring/src';

export interface MonitoringMiddlewareConfig {
  monitoringSystem: MonitoringSystem;
  enablePerformanceTracking: boolean;
  enableErrorTracking: boolean;
  enableUserTracking: boolean;
  excludePaths?: string[];
}

export class MonitoringMiddleware {
  constructor(private config: MonitoringMiddlewareConfig) {}

  public performanceTracking() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!this.config.enablePerformanceTracking || this.shouldExclude(req.path)) {
        return next();
      }

      const startTime = Date.now();
      const originalSend = res.send;

      res.send = function(data) {
        const responseTime = Date.now() - startTime;
        
        // Record performance metrics
        const dashboard = this.config.monitoringSystem.getDashboard();
        dashboard.recordPerformance({
          endpoint: req.path,
          method: req.method,
          responseTime,
          statusCode: res.statusCode,
          userAgent: req.get('User-Agent'),
          chainId: this.extractChainId(req),
          gasUsed: this.extractGasUsed(req),
          transactionHash: this.extractTransactionHash(req)
        });

        return originalSend.call(this, data);
      }.bind(this);

      next();
    };
  }

  public errorTracking() {
    return (error: Error, req: Request, res: Response, next: NextFunction) => {
      if (!this.config.enableErrorTracking) {
        return next(error);
      }

      const dashboard = this.config.monitoringSystem.getDashboard();
      dashboard.recordError({
        errorType: error.constructor.name,
        errorMessage: error.message,
        stackTrace: error.stack || '',
        severity: this.determineSeverity(error, res.statusCode),
        resolved: false,
        userId: this.extractUserId(req),
        chainId: this.extractChainId(req)
      });

      next(error);
    };
  }

  public userEngagementTracking() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!this.config.enableUserTracking || this.shouldExclude(req.path)) {
        return next();
      }

      const userId = this.extractUserId(req);
      if (!userId) {
        return next();
      }

      // Track user engagement based on endpoint
      const engagement = this.mapEndpointToEngagement(req.path, req.method);
      if (engagement) {
        const dashboard = this.config.monitoringSystem.getDashboard();
        dashboard.recordUserEngagement(userId, engagement);
      }

      next();
    };
  }

  public healthCheck() {
    return async (req: Request, res: Response) => {
      try {
        const healthCheck = await this.config.monitoringSystem.generateHealthCheck();
        res.status(healthCheck.status === 'healthy' ? 200 : 
                  healthCheck.status === 'degraded' ? 200 : 503)
           .json(healthCheck);
      } catch (error) {
        res.status(500).json({
          timestamp: new Date(),
          status: 'unhealthy',
          error: 'Health check failed'
        });
      }
    };
  }

  public metricsEndpoint() {
    return async (req: Request, res: Response) => {
      try {
        const format = req.query.format as string || 'json';
        const timeRange = this.parseTimeRange(req.query);

        const metrics = await this.config.monitoringSystem.exportMetrics(
          format as 'json' | 'csv' | 'prometheus',
          timeRange
        );

        const contentType = this.getContentType(format);
        res.setHeader('Content-Type', contentType);
        res.send(metrics);
      } catch (error) {
        res.status(500).json({
          error: 'Failed to export metrics',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    };
  }

  public dashboardData() {
    return (req: Request, res: Response) => {
      try {
        const dashboard = this.config.monitoringSystem.getDashboard();
        const dashboardData = dashboard.getDashboardData();
        
        // Convert Map objects to plain objects for JSON serialization
        const serializedData = {
          ...dashboardData,
          chainHealth: {
            chains: Object.fromEntries(dashboardData.chainHealth.chains)
          }
        };

        res.json(serializedData);
      } catch (error) {
        res.status(500).json({
          error: 'Failed to get dashboard data',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    };
  }

  private shouldExclude(path: string): boolean {
    if (!this.config.excludePaths) return false;
    return this.config.excludePaths.some(excludePath => 
      path.startsWith(excludePath)
    );
  }

  private extractUserId(req: Request): string | undefined {
    // Extract user ID from JWT token, session, or headers
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        // This would decode the JWT token to extract user ID
        // For now, return a mock user ID
        return req.headers['x-user-id'] as string || 'anonymous';
      } catch {
        return undefined;
      }
    }
    return req.headers['x-user-id'] as string;
  }

  private extractChainId(req: Request): number | undefined {
    const chainId = req.headers['x-chain-id'] || req.body?.chainId || req.query.chainId;
    return chainId ? parseInt(chainId as string) : undefined;
  }

  private extractGasUsed(req: Request): string | undefined {
    return req.headers['x-gas-used'] as string || req.body?.gasUsed;
  }

  private extractTransactionHash(req: Request): string | undefined {
    return req.headers['x-transaction-hash'] as string || req.body?.transactionHash;
  }

  private determineSeverity(error: Error, statusCode?: number): 'low' | 'medium' | 'high' | 'critical' {
    if (statusCode && statusCode >= 500) return 'critical';
    if (statusCode && statusCode >= 400) return 'high';
    if (error.name === 'ValidationError') return 'medium';
    if (error.name === 'SecurityError') return 'critical';
    return 'low';
  }

  private mapEndpointToEngagement(path: string, method: string): any {
    const engagementMap: Record<string, any> = {
      'POST /api/posts': { postsCreated: 1 },
      'POST /api/posts/:id/like': { engagements: 1 },
      'POST /api/posts/:id/share': { engagements: 1 },
      'POST /api/posts/:id/comment': { engagements: 1 },
      'POST /api/nft/mint': { nftsMinted: 1 },
      'POST /api/staking/stake': { stakingActivity: 1 },
      'POST /api/bridge/transfer': { bridgeTransactions: 1 },
      'POST /api/marketplace/purchase': { marketplaceActivity: 1 },
      'POST /api/marketplace/list': { marketplaceActivity: 1 }
    };

    const key = `${method} ${path}`;
    return engagementMap[key] || null;
  }

  private parseTimeRange(query: any): { start: Date; end: Date } | undefined {
    if (!query.start || !query.end) return undefined;

    try {
      return {
        start: new Date(query.start),
        end: new Date(query.end)
      };
    } catch {
      return undefined;
    }
  }

  private getContentType(format: string): string {
    switch (format) {
      case 'json': return 'application/json';
      case 'csv': return 'text/csv';
      case 'prometheus': return 'text/plain';
      default: return 'application/json';
    }
  }
}

// Express middleware factory
export function createMonitoringMiddleware(config: MonitoringMiddlewareConfig) {
  const middleware = new MonitoringMiddleware(config);

  return {
    performance: middleware.performanceTracking(),
    error: middleware.errorTracking(),
    userEngagement: middleware.userEngagementTracking(),
    healthCheck: middleware.healthCheck(),
    metrics: middleware.metricsEndpoint(),
    dashboard: middleware.dashboardData()
  };
}