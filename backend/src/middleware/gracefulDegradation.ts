import { Request, Response, NextFunction } from 'express';
import { ErrorHandlingService } from '../services/ErrorHandlingService';
import { SystemHealthService } from '../services/SystemHealthService';
import { Logger } from '../utils/Logger';
import { ChainId } from '../types/errorHandling';

interface DegradationConfig {
  enableFallbacks: boolean;
  maxRetries: number;
  retryDelay: number;
  circuitBreakerThreshold: number;
  healthCheckInterval: number;
}

export class GracefulDegradationMiddleware {
  private errorService: ErrorHandlingService;
  private healthService: SystemHealthService;
  private logger: Logger;
  private config: DegradationConfig;
  private circuitBreakers: Map<string, CircuitBreaker> = new Map();

  constructor(config: DegradationConfig) {
    this.config = config;
    this.logger = new Logger('GracefulDegradationMiddleware');
    
    this.errorService = new ErrorHandlingService({
      maxRetries: config.maxRetries,
      retryDelayMs: config.retryDelay,
      backoffMultiplier: 2,
      healthCheckIntervalMs: config.healthCheckInterval,
      circuitBreakerThreshold: config.circuitBreakerThreshold,
      circuitBreakerTimeoutMs: 60000
    });

    this.healthService = new SystemHealthService({
      checkIntervalMs: config.healthCheckInterval,
      timeoutMs: 10000,
      retryAttempts: config.maxRetries,
      uptimeWindowHours: 24
    });

    this.setupEventListeners();
  }

  // Middleware for handling chain-specific operations
  chainOperation = (chainId: ChainId) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      const circuitBreaker = this.getOrCreateCircuitBreaker(`chain-${chainId}`);
      
      if (!circuitBreaker.canExecute()) {
        return this.handleChainUnavailable(req, res, chainId);
      }

      try {
        // Check if chain is healthy
        const chainStatus = this.healthService.getChainStatus(chainId);
        if (chainStatus?.status !== 'operational') {
          return this.handleChainDegraded(req, res, chainId);
        }

        // Add chain context to request
        req.chainContext = {
          chainId,
          isHealthy: true,
          lastChecked: new Date()
        };

        next();
      } catch (error) {
        circuitBreaker.recordFailure();
        this.logger.error(`Chain ${chainId} operation failed`, error);
        return this.handleChainError(req, res, chainId, error);
      }
    };
  };

  // Middleware for handling service operations with fallbacks
  serviceOperation = (serviceName: string, fallbackHandler?: Function) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      const circuitBreaker = this.getOrCreateCircuitBreaker(`service-${serviceName}`);
      
      if (!circuitBreaker.canExecute()) {
        if (fallbackHandler) {
          return fallbackHandler(req, res, next);
        }
        return this.handleServiceUnavailable(req, res, serviceName);
      }

      try {
        // Check service health
        const serviceStatus = this.healthService.getServiceStatus(serviceName);
        if (serviceStatus?.status !== 'operational') {
          if (fallbackHandler) {
            return fallbackHandler(req, res, next);
          }
          return this.handleServiceDegraded(req, res, serviceName);
        }

        // Add service context to request
        req.serviceContext = {
          serviceName,
          isHealthy: true,
          lastChecked: new Date()
        };

        next();
      } catch (error) {
        circuitBreaker.recordFailure();
        this.logger.error(`Service ${serviceName} operation failed`, error);
        
        if (fallbackHandler) {
          return fallbackHandler(req, res, next);
        }
        
        return this.handleServiceError(req, res, serviceName, error);
      }
    };
  };

  // Middleware for automatic retry with exponential backoff
  withRetry = (maxRetries: number = this.config.maxRetries) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      let attempt = 0;
      
      const executeWithRetry = async (): Promise<void> => {
        try {
          await new Promise<void>((resolve, reject) => {
            const originalSend = res.send;
            const originalJson = res.json;
            let responseSent = false;

            // Override response methods to detect completion
            res.send = function(body) {
              responseSent = true;
              resolve();
              return originalSend.call(this, body);
            };

            res.json = function(body) {
              responseSent = true;
              resolve();
              return originalJson.call(this, body);
            };

            // Call next middleware
            next();

            // Set timeout for response
            setTimeout(() => {
              if (!responseSent) {
                reject(new Error('Response timeout'));
              }
            }, 30000);
          });
        } catch (error) {
          attempt++;
          
          if (attempt >= maxRetries) {
            this.logger.error(`Operation failed after ${maxRetries} attempts`, error);
            return res.status(500).json({
              success: false,
              message: 'Operation failed after multiple attempts',
              error: error instanceof Error ? error.message : 'Unknown error',
              attempts: attempt
            });
          }

          // Calculate retry delay with exponential backoff
          const delay = this.config.retryDelay * Math.pow(2, attempt - 1);
          this.logger.warn(`Retrying operation in ${delay}ms (attempt ${attempt}/${maxRetries})`);
          
          await new Promise(resolve => setTimeout(resolve, delay));
          return executeWithRetry();
        }
      };

      return executeWithRetry();
    };
  };

  // Middleware for handling cross-chain operations with fallbacks
  crossChainOperation = (preferredChains: ChainId[]) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      const availableChains = preferredChains.filter(chainId => {
        const chainStatus = this.healthService.getChainStatus(chainId);
        return chainStatus?.status === 'operational';
      });

      if (availableChains.length === 0) {
        return this.handleAllChainsUnavailable(req, res, preferredChains);
      }

      // Use the first available chain
      const selectedChain = availableChains[0];
      req.chainContext = {
        chainId: selectedChain,
        isHealthy: true,
        lastChecked: new Date(),
        alternatives: availableChains.slice(1)
      };

      next();
    };
  };

  private setupEventListeners(): void {
    this.errorService.on('chain-recovered', (chainId: ChainId) => {
      const circuitBreaker = this.circuitBreakers.get(`chain-${chainId}`);
      if (circuitBreaker) {
        circuitBreaker.recordSuccess();
      }
    });

    this.healthService.on('service-status-changed', (event: any) => {
      if (event.currentStatus === 'operational') {
        const circuitBreaker = this.circuitBreakers.get(`service-${event.serviceName}`);
        if (circuitBreaker) {
          circuitBreaker.recordSuccess();
        }
      }
    });
  }

  private getOrCreateCircuitBreaker(key: string): CircuitBreaker {
    if (!this.circuitBreakers.has(key)) {
      this.circuitBreakers.set(key, new CircuitBreaker(
        this.config.circuitBreakerThreshold,
        60000 // 1 minute timeout
      ));
    }
    return this.circuitBreakers.get(key)!;
  }

  private handleChainUnavailable(req: Request, res: Response, chainId: ChainId): void {
    const systemStatus = this.healthService.getSystemStatus();
    
    systemStatus.then(status => {
      const availableChains = status.chains
        .filter(chain => chain.status === 'operational')
        .map(chain => chain.chainId);

      res.status(503).json({
        success: false,
        error: 'CHAIN_UNAVAILABLE',
        message: `Chain ${chainId} is currently unavailable`,
        chainId,
        fallbackOptions: {
          availableChains,
          canRetry: true,
          retryDelay: 30000
        }
      });
    });
  }

  private handleChainDegraded(req: Request, res: Response, chainId: ChainId): void {
    res.status(503).json({
      success: false,
      error: 'CHAIN_DEGRADED',
      message: `Chain ${chainId} is experiencing performance issues`,
      chainId,
      fallbackOptions: {
        canRetry: true,
        retryDelay: 15000,
        expectedDelay: true
      }
    });
  }

  private handleChainError(req: Request, res: Response, chainId: ChainId, error: any): void {
    res.status(500).json({
      success: false,
      error: 'CHAIN_ERROR',
      message: `Chain ${chainId} operation failed`,
      chainId,
      details: error instanceof Error ? error.message : 'Unknown error',
      fallbackOptions: {
        canRetry: true,
        retryDelay: 5000
      }
    });
  }

  private handleServiceUnavailable(req: Request, res: Response, serviceName: string): void {
    res.status(503).json({
      success: false,
      error: 'SERVICE_UNAVAILABLE',
      message: `Service ${serviceName} is currently unavailable`,
      serviceName,
      fallbackOptions: {
        canRetry: true,
        retryDelay: 60000
      }
    });
  }

  private handleServiceDegraded(req: Request, res: Response, serviceName: string): void {
    res.status(503).json({
      success: false,
      error: 'SERVICE_DEGRADED',
      message: `Service ${serviceName} is experiencing performance issues`,
      serviceName,
      fallbackOptions: {
        canRetry: true,
        retryDelay: 30000,
        expectedDelay: true
      }
    });
  }

  private handleServiceError(req: Request, res: Response, serviceName: string, error: any): void {
    res.status(500).json({
      success: false,
      error: 'SERVICE_ERROR',
      message: `Service ${serviceName} operation failed`,
      serviceName,
      details: error instanceof Error ? error.message : 'Unknown error',
      fallbackOptions: {
        canRetry: true,
        retryDelay: 10000
      }
    });
  }

  private handleAllChainsUnavailable(req: Request, res: Response, preferredChains: ChainId[]): void {
    res.status(503).json({
      success: false,
      error: 'ALL_CHAINS_UNAVAILABLE',
      message: 'All preferred blockchain networks are currently unavailable',
      preferredChains,
      fallbackOptions: {
        canRetry: true,
        retryDelay: 60000,
        offlineMode: true
      }
    });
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

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      chainContext?: {
        chainId: ChainId;
        isHealthy: boolean;
        lastChecked: Date;
        alternatives?: ChainId[];
      };
      serviceContext?: {
        serviceName: string;
        isHealthy: boolean;
        lastChecked: Date;
      };
    }
  }
}

export { DegradationConfig };