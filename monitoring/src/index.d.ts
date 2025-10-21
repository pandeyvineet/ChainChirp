export * from './types/monitoring';
export * from './services/MetricsCollector';
export * from './services/AlertingSystem';
export * from './services/AnalyticsEngine';
export * from './dashboard/MonitoringDashboard';
export * from './reporting/ReportGenerator';
import { MonitoringDashboard, DashboardConfig } from './dashboard/MonitoringDashboard';
import { ReportGenerator, ReportConfig, ReportType } from './reporting/ReportGenerator';
export interface MonitoringSystemConfig {
    dashboard: DashboardConfig;
    reporting?: {
        enabled: boolean;
        defaultReports: Array<{
            type: ReportType;
            config: ReportConfig;
        }>;
    };
    storage?: {
        type: 'memory' | 'redis' | 'database';
        connectionString?: string;
    };
}
export declare class MonitoringSystem {
    private config;
    private dashboard;
    private reportGenerator;
    private isInitialized;
    constructor(config: MonitoringSystemConfig);
    initialize(): Promise<void>;
    getDashboard(): MonitoringDashboard;
    getReportGenerator(): ReportGenerator;
    getSystemStatus(): Promise<{
        status: 'healthy' | 'warning' | 'critical';
        uptime: number;
        version: string;
        components: {
            dashboard: boolean;
            alerting: boolean;
            analytics: boolean;
            reporting: boolean;
        };
    }>;
    generateHealthCheck(): Promise<{
        timestamp: Date;
        status: 'healthy' | 'degraded' | 'unhealthy';
        checks: Array<{
            name: string;
            status: 'pass' | 'fail' | 'warn';
            message: string;
            duration: number;
        }>;
    }>;
    exportMetrics(format: 'json' | 'csv' | 'prometheus', timeRange?: {
        start: Date;
        end: Date;
    }): Promise<string>;
    private exportPrometheusMetrics;
    destroy(): void;
}
export declare function createDefaultConfig(): MonitoringSystemConfig;
//# sourceMappingURL=index.d.ts.map