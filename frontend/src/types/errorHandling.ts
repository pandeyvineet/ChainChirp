export enum ChainId {
  ETHEREUM = 1,
  BSC = 56,
  POLYGON = 137,
  ARBITRUM = 42161,
  SOLANA = 101
}

export interface ChainStatus {
  chainId: ChainId;
  status: 'healthy' | 'degraded' | 'unavailable';
  lastChecked: Date;
  errorCount: number;
  lastError?: any;
  responseTime?: number;
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'critical';
  chains: Map<ChainId, 'healthy' | 'degraded' | 'unavailable'>;
  services: Map<string, 'healthy' | 'degraded' | 'unavailable'>;
  lastUpdated: Date;
}

export interface ErrorRecoveryOptions {
  canRetry: boolean;
  retryDelay?: number;
  alternativeActions?: AlternativeAction[];
  userMessage: string;
  technicalDetails?: string;
}

export interface AlternativeAction {
  id: string;
  label: string;
  description: string;
  action: () => Promise<void>;
}

export interface UserFriendlyError {
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  recoveryOptions: ErrorRecoveryOptions;
  supportContact?: {
    email: string;
    discord?: string;
    documentation?: string;
  };
}

export interface SystemStatus {
  timestamp: Date;
  overall: 'operational' | 'degraded' | 'major_outage';
  chains: ChainStatusSummary[];
  services: ServiceStatus[];
  incidents: Incident[];
}

export interface ChainStatusSummary {
  chainId: ChainId;
  name: string;
  status: 'operational' | 'degraded' | 'outage';
  responseTime: number;
  uptime: number;
  lastIncident?: Date;
}

export interface ServiceStatus {
  name: string;
  status: 'operational' | 'degraded' | 'outage';
  uptime: number;
  lastChecked: Date;
  dependencies: string[];
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  severity: 'minor' | 'major' | 'critical';
  status: 'investigating' | 'identified' | 'monitoring' | 'resolved';
  affectedServices: string[];
  startTime: Date;
  resolvedTime?: Date;
  updates: IncidentUpdate[];
}

export interface IncidentUpdate {
  timestamp: Date;
  status: string;
  message: string;
}

export interface RetryConfiguration {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitter: boolean;
}

export interface FallbackConfiguration {
  enableFallback: boolean;
  fallbackChains: ChainId[];
  fallbackTimeout: number;
  gracefulDegradation: boolean;
}

export interface ErrorContext {
  operationId?: string;
  userId?: string;
  chainId?: ChainId;
  transactionHash?: string;
  contractAddress?: string;
  functionName?: string;
  parameters?: any;
  timestamp: Date;
}

export interface SystemMetrics {
  uptime: number;
  totalRequests: number;
  errorRate: number;
  averageResponseTime: number;
  activeUsers: number;
  chainMetrics: Map<ChainId, ChainMetrics>;
}

export interface ChainMetrics {
  chainId: ChainId;
  blockHeight: number;
  gasPrice: string;
  transactionCount: number;
  successRate: number;
  averageConfirmationTime: number;
}