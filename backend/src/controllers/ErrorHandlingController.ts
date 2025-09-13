import { Request, Response } from 'express';
import { ErrorHandlingService, SystemError, ErrorType, ErrorSeverity } from '../services/ErrorHandlingService';
import { UserErrorService } from '../services/UserErrorService';
import { Logger } from '../utils/Logger';

export class ErrorHandlingController {
  private errorService: ErrorHandlingService;
  private userErrorService: UserErrorService;
  private logger: Logger;

  constructor() {
    this.errorService = new ErrorHandlingService({
      maxRetries: 3,
      retryDelayMs: 1000,
      backoffMultiplier: 2,
      healthCheckIntervalMs: 30000,
      circuitBreakerThreshold: 5,
      circuitBreakerTimeoutMs: 60000
    });
    this.userErrorService = new UserErrorService();
    this.logger = new Logger('ErrorHandlingController');
  }

  reportError = async (req: Request, res: Response): Promise<void> => {
    try {
      const { type, severity, message, context, chainId } = req.body;

      const systemError: SystemError = {
        id: `error-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type: type as ErrorType,
        severity: severity as ErrorSeverity,
        message,
        timestamp: new Date(),
        context,
        chainId
      };

      await this.errorService.handleError(systemError);

      // Convert to user-friendly error for response
      const userFriendlyError = this.userErrorService.convertToUserFriendlyError(systemError);

      res.status(200).json({
        success: true,
        errorId: systemError.id,
        userFriendlyError
      });
    } catch (error) {
      this.logger.error('Failed to report error', error);
      res.status(500).json({
        success: false,
        message: 'Failed to report error'
      });
    }
  };

  getErrorHistory = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const severity = req.query.severity as ErrorSeverity;
      const type = req.query.type as ErrorType;

      // In a real implementation, this would query a database
      const mockErrors: SystemError[] = [
        {
          id: 'error-1',
          type: ErrorType.CHAIN_UNAVAILABLE,
          severity: ErrorSeverity.HIGH,
          message: 'Ethereum network unavailable',
          timestamp: new Date(Date.now() - 3600000), // 1 hour ago
          chainId: 1
        },
        {
          id: 'error-2',
          type: ErrorType.BRIDGE_FAILURE,
          severity: ErrorSeverity.MEDIUM,
          message: 'Bridge operation timeout',
          timestamp: new Date(Date.now() - 1800000), // 30 minutes ago
          context: { fromChain: 1, toChain: 137 }
        }
      ];

      let filteredErrors = mockErrors;

      if (severity) {
        filteredErrors = filteredErrors.filter(error => error.severity === severity);
      }

      if (type) {
        filteredErrors = filteredErrors.filter(error => error.type === type);
      }

      const paginatedErrors = filteredErrors.slice(offset, offset + limit);

      res.json({
        success: true,
        errors: paginatedErrors,
        total: filteredErrors.length,
        limit,
        offset
      });
    } catch (error) {
      this.logger.error('Failed to get error history', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get error history'
      });
    }
  };

  getErrorDetails = async (req: Request, res: Response): Promise<void> => {
    try {
      const { errorId } = req.params;

      // In a real implementation, this would query a database
      const mockError: SystemError = {
        id: errorId,
        type: ErrorType.CHAIN_UNAVAILABLE,
        severity: ErrorSeverity.HIGH,
        message: 'Ethereum network unavailable',
        timestamp: new Date(),
        chainId: 1,
        context: {
          rpcUrl: 'https://mainnet.infura.io/v3/...',
          lastSuccessfulCall: new Date(Date.now() - 300000),
          errorDetails: 'Connection timeout after 30 seconds'
        }
      };

      const userFriendlyError = this.userErrorService.convertToUserFriendlyError(mockError);

      res.json({
        success: true,
        error: mockError,
        userFriendlyError
      });
    } catch (error) {
      this.logger.error('Failed to get error details', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get error details'
      });
    }
  };

  retryOperation = async (req: Request, res: Response): Promise<void> => {
    try {
      const { operationId } = req.params;
      const { context } = req.body;

      this.logger.info('Retrying operation', { operationId, context });

      // In a real implementation, this would:
      // 1. Look up the failed operation
      // 2. Retry the operation with the same parameters
      // 3. Return the result

      // Simulate retry logic
      const success = Math.random() > 0.3; // 70% success rate

      if (success) {
        res.json({
          success: true,
          message: 'Operation retried successfully',
          operationId
        });
      } else {
        res.status(400).json({
          success: false,
          message: 'Retry failed',
          operationId,
          canRetryAgain: true,
          retryDelay: 5000
        });
      }
    } catch (error) {
      this.logger.error('Failed to retry operation', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retry operation'
      });
    }
  };

  activateFallback = async (req: Request, res: Response): Promise<void> => {
    try {
      const { failedServices, fallbackOptions } = req.body;

      this.logger.info('Activating fallback', { failedServices, fallbackOptions });

      await this.errorService.implementGracefulDegradation(failedServices);

      res.json({
        success: true,
        message: 'Fallback activated successfully',
        fallbackServices: fallbackOptions.availableServices || []
      });
    } catch (error) {
      this.logger.error('Failed to activate fallback', error);
      res.status(500).json({
        success: false,
        message: 'Failed to activate fallback'
      });
    }
  };
}