import { EventEmitter } from 'events';
import { Logger } from '../utils/Logger';
import { ChainId, ChainStatus, SystemHealth } from '../types/errorHandling';

export interface ErrorHandlingConfig {
  maxRetries: number;
  retryDelayMs: number;
  backoffMultiplier: number;
  healthCheckIntervalMs: number;
  circuitBreakerThreshold: number;
  circuitBreakerTimeoutMs: number;
}

export interface SystemError {
  id: string;
  type: ErrorType;
  severity: ErrorSeverity;
  message: string;
  timestamp: Date;
  context?: any;
  chainId?: ChainId;
  retryCount?: number;
}

export enum ErrorType {
  CHAIN_UNAVAILABLE = 'CHAIN_UNAVAILABLE',
  BRIDGE_FAILURE = 'BRIDGE_FAILURE',
  CONTENT_AGGREGATION_FAILURE = 'CONTENT_AGGREGATION_FAILURE',
  NETWORK_TIMEOUT = 'NETWORK_TIMEOUT',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
  SMART_CONTRACT_ERROR = 'SMART_CONTRACT_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR'
}

export enum ErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export class ErrorHandlingService extends EventEmitter {
  private config: ErrorHandlingConfig;
  private logger: Logger;
  private chainStatuses: Map<ChainId, ChainStatus> = new Map();
  private circuitBreakers: Map<string, CircuitBreaker> = new Map();
  private retryQueues: Map<string, RetryQueue> = new Map();
  private systemHealth: SystemHealth = {
    overall: 'healthy',
    chains: new Map(),
    services: new Map(),
    lastUpdated: new Date()
  };

  constructor(config: ErrorHandlingConfig) {
    super();
    this.config = config;
    this.logger = new Logger('ErrorHandlingService');
    this.initializeHealthMonitoring();
  }

  async handleError(error: SystemError): Promise<void> {
    this.logger.error('System error occurred', error);
    
    // Update system health
    await this.updateSystemHealth(error);
    
    // Emit error event for monitoring
    this.emit('error', error);
    
    // Handle based on error type and severity
    switch (error.severity) {
      case ErrorSeverity.CRITICAL:
        await this.handleCriticalError(error);
        break;
      case ErrorSeverity.HIGH:
        await this.handleHighSeverityError(error);
        break;
      case ErrorSeverity.MEDIUM:
        await this.handleMediumSeverityError(error);
        break;
      case ErrorSeverity.LOW:
        await this.handleLowSeverityError(error);
        break;
    }
  }

  async handleChainUnavailability(chainId: ChainId, error: any): Promise<void> {
    const systemError: SystemError = {
      id: `chain-${chainId}-${Date.now()}`,
      type: ErrorType.CHAIN_UNAVAILABLE,
      severity: ErrorSeverity.HIGH,
      message: `Chain ${chainId} is unavailable`,
      timestamp: new Date(),
      chainId,
      context: error
    };

    // Mark chain as unavailable
    this.chainStatuses.set(chainId, {
      chainId,
      status: 'unavailable',
      lastChecked: new Date(),
      errorCount: (this.chainStatuses.get(chainId)?.errorCount || 0) + 1,
      lastError: error
    });

    // Activate circuit breaker
    const circuitBreaker = this.getOrCreateCircuitBreaker(`chain-${chainId}`);
    circuitBreaker.recordFailure();

    await this.handleError(systemError);
    
    // Schedule retry
    this.scheduleChainRetry(chainId);
  }

  async implementGracefulDegradation(failedServices: string[]): Promise<void> {
    this.logger.info('Implementing graceful degradation', { failedServices });
    
    const availableChains = Array.from(this.chainStatuses.entries())
      .filter(([_, status]) => status.status === 'healthy')
      .map(([chainId, _]) => chainId);

    if (availableChains.length === 0) {
      // Complete system degradation - activate offline mode
      await this.activateOfflineMode();
    } else {
      // Partial degradation - continue with available services
      await this.activatePartialDegradation(availableChains, failedServices);
    }

    this.emit('degradation', {
      type: availableChains.length === 0 ? 'complete' : 'partial',
      availableChains,
      failedServices,
      timestamp: new Date()
    });
  }

  private async handleCriticalError(error: SystemError): Promise<void> {
    // Activate emergency procedures
    this.emit('critical-error', error);
    
    if (error.type === ErrorType.CHAIN_UNAVAILABLE && error.chainId) {
      await this.implementGracefulDegradation([`chain-${error.chainId}`]);
    }
    
    // Notify administrators
    await this.notifyAdministrators(error);
  }

  private async handleHighSeverityError(error: SystemError): Promise<void> {
    // Implement automatic recovery
    const retryQueue = this.getOrCreateRetryQueue(error.type);
    retryQueue.addError(error);
    
    if (error.chainId) {
      await this.handleChainUnavailability(error.chainId, error.context);
    }
  }

  private async handleMediumSeverityError(error: SystemError): Promise<void> {
    // Schedule retry with backoff
    const retryQueue = this.getOrCreateRetryQueue(error.type);
    retryQueue.addError(error);
  }

  private async handleLowSeverityError(error: SystemError): Promise<void> {
    // Log and monitor
    this.logger.warn('Low severity error', error);
  }

  private initializeHealthMonitoring(): void {
    setInterval(async () => {
      await this.performHealthCheck();
    }, this.config.healthCheckIntervalMs);
  }

  private async performHealthCheck(): Promise<void> {
    const healthStatus: SystemHealth = {
      overall: 'healthy',
      chains: new Map(),
      services: new Map(),
      lastUpdated: new Date()
    };

    // Check chain health
    for (const [chainId, status] of this.chainStatuses) {
      try {
        const isHealthy = await this.checkChainHealth(chainId);
        healthStatus.chains.set(chainId, isHealthy ? 'healthy' : 'degraded');
        
        if (isHealthy && status.status !== 'healthy') {
          // Chain recovered
          this.chainStatuses.set(chainId, {
            ...status,
            status: 'healthy',
            lastChecked: new Date(),
            errorCount: 0
          });
          this.emit('chain-recovered', chainId);
        }
      } catch (error) {
        healthStatus.chains.set(chainId, 'unavailable');
      }
    }

    // Update overall health
    const unhealthyChains = Array.from(healthStatus.chains.values())
      .filter(status => status !== 'healthy').length;
    
    if (unhealthyChains === 0) {
      healthStatus.overall = 'healthy';
    } else if (unhealthyChains < healthStatus.chains.size / 2) {
      healthStatus.overall = 'degraded';
    } else {
      healthStatus.overall = 'critical';
    }

    this.systemHealth = healthStatus;
    this.emit('health-update', healthStatus);
  }

  private async checkChainHealth(chainId: ChainId): Promise<boolean> {
    // Implementation would check actual chain connectivity
    // This is a placeholder that would be implemented with actual RPC calls
    return true;
  }

  private scheduleChainRetry(chainId: ChainId): void {
    const retryDelay = this.calculateRetryDelay(
      this.chainStatuses.get(chainId)?.errorCount || 0
    );
    
    setTimeout(async () => {
      try {
        const isHealthy = await this.checkChainHealth(chainId);
        if (isHealthy) {
          this.chainStatuses.set(chainId, {
            chainId,
            status: 'healthy',
            lastChecked: new Date(),
            errorCount: 0
          });
          this.emit('chain-recovered', chainId);
        } else {
          this.scheduleChainRetry(chainId);
        }
      } catch (error) {
        this.scheduleChainRetry(chainId);
      }
    }, retryDelay);
  }

  private calculateRetryDelay(retryCount: number): number {
    return Math.min(
      this.config.retryDelayMs * Math.pow(this.config.backoffMultiplier, retryCount),
      300000 // Max 5 minutes
    );
  }

  private getOrCreateCircuitBreaker(key: string): CircuitBreaker {
    if (!this.circuitBreakers.has(key)) {
      this.circuitBreakers.set(key, new CircuitBreaker(
        this.config.circuitBreakerThreshold,
        this.config.circuitBreakerTimeoutMs
      ));
    }
    return this.circuitBreakers.get(key)!;
  }

  private getOrCreateRetryQueue(errorType: ErrorType): RetryQueue {
    const key = errorType.toString();
    if (!this.retryQueues.has(key)) {
      this.retryQueues.set(key, new RetryQueue(this.config));
    }
    return this.retryQueues.get(key)!;
  }

  private async activateOfflineMode(): Promise<void> {
    this.logger.warn('Activating offline mode - all chains unavailable');
    this.emit('offline-mode-activated');
  }

  private async activatePartialDegradation(
    availableChains: ChainId[],
    failedServices: string[]
  ): Promise<void> {
    this.logger.info('Activating partial degradation', {
      availableChains,
      failedServices
    });
    this.emit('partial-degradation-activated', {
      availableChains,
      failedServices
    });
  }

  private async notifyAdministrators(error: SystemError): Promise<void> {
    // Implementation would send notifications to administrators
    this.logger.error('Critical error - administrators notified', error);
  }

  private async updateSystemHealth(error: SystemError): Promise<void> {
    if (error.chainId) {
      this.systemHealth.chains.set(error.chainId, 'unavailable');
    }
    
    // Update overall health based on error severity
    if (error.severity === ErrorSeverity.CRITICAL) {
      this.systemHealth.overall = 'critical';
    } else if (error.severity === ErrorSeverity.HIGH && this.systemHealth.overall === 'healthy') {
      this.systemHealth.overall = 'degraded';
    }
    
    this.systemHealth.lastUpdated = new Date();
  }

  getSystemHealth(): SystemHealth {
    return { ...this.systemHealth };
  }

  getChainStatus(chainId: ChainId): ChainStatus | undefined {
    return this.chainStatuses.get(chainId);
  }

  getAllChainStatuses(): Map<ChainId, ChainStatus> {
    return new Map(this.chainStatuses);
  }
}

class CircuitBreaker {
  private failureCount = 0;
  private lastFailureTime?: Date;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private threshold: number,
    private timeoutMs: number
  ) {}

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = new Date();
    
    if (this.failureCount >= this.threshold) {
      this.state = 'open';
    }
  }

  recordSuccess(): void {
    this.failureCount = 0;
    this.state = 'closed';
  }

  canExecute(): boolean {
    if (this.state === 'closed') {
      return true;
    }
    
    if (this.state === 'open') {
      if (this.lastFailureTime && 
          Date.now() - this.lastFailureTime.getTime() > this.timeoutMs) {
        this.state = 'half-open';
        return true;
      }
      return false;
    }
    
    // half-open state
    return true;
  }
}

class RetryQueue {
  private queue: SystemError[] = [];
  private processing = false;

  constructor(private config: ErrorHandlingConfig) {}

  addError(error: SystemError): void {
    this.queue.push(error);
    if (!this.processing) {
      this.processQueue();
    }
  }

  private async processQueue(): Promise<void> {
    this.processing = true;
    
    while (this.queue.length > 0) {
      const error = this.queue.shift()!;
      await this.retryError(error);
    }
    
    this.processing = false;
  }

  private async retryError(error: SystemError): Promise<void> {
    const retryCount = (error.retryCount || 0) + 1;
    
    if (retryCount > this.config.maxRetries) {
      // Max retries exceeded
      return;
    }
    
    const delay = this.calculateDelay(retryCount);
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Retry logic would be implemented here
    // For now, we just update the retry count
    error.retryCount = retryCount;
  }

  private calculateDelay(retryCount: number): number {
    return this.config.retryDelayMs * Math.pow(this.config.backoffMultiplier, retryCount - 1);
  }
}