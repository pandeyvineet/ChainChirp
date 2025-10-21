import { AnalyticsEngine } from '../services/AnalyticsEngine';
import { MonitoringDashboard } from '../dashboard/MonitoringDashboard';
import { PlatformInsight } from '../types/monitoring';
import EventEmitter from 'events';
export interface ReportConfig {
    reportTypes: ReportType[];
    schedule: 'daily' | 'weekly' | 'monthly';
    recipients: string[];
    format: 'html' | 'pdf' | 'json';
    includeCharts: boolean;
    customMetrics?: string[];
}
export type ReportType = 'platform-overview' | 'user-engagement' | 'growth-analysis' | 'performance-summary' | 'security-report' | 'revenue-analysis' | 'cross-chain-activity';
export interface Report {
    id: string;
    type: ReportType;
    title: string;
    generatedAt: Date;
    timeRange: {
        start: Date;
        end: Date;
    };
    summary: ReportSummary;
    sections: ReportSection[];
    insights: PlatformInsight[];
    recommendations: string[];
    metadata: {
        dataPoints: number;
        accuracy: number;
        completeness: number;
    };
}
export interface ReportSummary {
    keyMetrics: Array<{
        name: string;
        value: string | number;
        change: number;
        trend: 'up' | 'down' | 'stable';
    }>;
    highlights: string[];
    concerns: string[];
}
export interface ReportSection {
    title: string;
    description: string;
    data: any;
    charts?: ChartData[];
    tables?: TableData[];
}
export interface ChartData {
    type: 'line' | 'bar' | 'pie' | 'area';
    title: string;
    data: Array<{
        label: string;
        value: number;
        timestamp?: Date;
    }>;
    options?: any;
}
export interface TableData {
    title: string;
    headers: string[];
    rows: string[][];
}
export declare class ReportGenerator extends EventEmitter {
    private analyticsEngine;
    private dashboard;
    private scheduledReports;
    constructor(analyticsEngine: AnalyticsEngine, dashboard: MonitoringDashboard);
    generateReport(type: ReportType, timeRange: {
        start: Date;
        end: Date;
    }, config?: Partial<ReportConfig>): Promise<Report>;
    private generatePlatformOverviewReport;
    private generateUserEngagementReport;
    private generateGrowthAnalysisReport;
    private generatePerformanceSummaryReport;
    private generateSecurityReport;
    private generateRevenueAnalysisReport;
    private generateCrossChainActivityReport;
    scheduleReport(type: ReportType, config: ReportConfig): string;
    cancelScheduledReport(scheduleId: string): void;
    getScheduledReports(): string[];
    private deliverReport;
    private generateRecommendations;
    private generateReportId;
    private generateScheduleId;
    private getScheduleInterval;
    private getTimeRangeForSchedule;
    destroy(): void;
}
//# sourceMappingURL=ReportGenerator.d.ts.map