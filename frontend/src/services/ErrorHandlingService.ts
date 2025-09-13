import { EventEmitter } from 'events';
import { UserFriendlyError, ChainId } from '../types/errorHandling';

export interface SystemError {
  id: string;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  message: string;
  timestamp: Date;
  context?: any;
  chainId?: ChainId;
}

export class ErrorHandlingService extends EventEmitter {
  private baseUrl: string;

  constructor(baseUrl: string = '/api') {
    super();
    this.baseUrl = baseUrl;
  }

  convertToUserFriendlyError(systemError: SystemError): UserFriendlyError {
    const baseError = this.getBaseErrorInfo(systemError.type);
    const recoveryOptions = this.generateRecoveryOptions(systemError);
    
    return {
      title: baseError.title,
      message: this.personalizeErrorMessage(baseError.message, systemError),
      severity: this.mapSeverityToUserLevel(systemError.severity),
      recoveryOptions,
      supportContact: {
        email: 'support@decentralsocial.com',
        discord: 'https://discord.gg/decentralsocial',
        documentation: 'https://docs.decentralsocial.com/troubleshooting'
      }
    };
  }

  async reportError(error: SystemError): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/errors`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(error),
      });
    } catch (reportError) {
      console.error('Failed to report error:', reportError);
    }
  }

  async getErrorHistory(limit: number = 50): Promise<SystemError[]> {
    const response = await fetch(`${this.baseUrl}/errors?limit=${limit}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch error history: ${response.statusText}`);
    }
    return response.json();
  }

  private getBaseErrorInfo(errorType: string): { title: string; message: string } {
    switch (errorType) {
      case 'CHAIN_UNAVAILABLE':
        return {
          title: 'Network Connection Issue',
          message: 'We\'re having trouble connecting to the blockchain network. This might be temporary.'
        };
      
      case 'BRIDGE_FAILURE':
        return {
          title: 'Cross-Chain Transfer Failed',
          message: 'Your cross-chain transfer couldn\'t be completed. Your funds are safe.'
        };
      
      case 'CONTENT_AGGREGATION_FAILURE':
        return {
          title: 'Content Loading Issue',
          message: 'Some content from other networks couldn\'t be loaded right now.'
        };
      
      case 'NETWORK_TIMEOUT':
        return {
          title: 'Connection Timeout',
          message: 'The network is taking longer than usual to respond. Please try again.'
        };
      
      case 'RATE_LIMIT_EXCEEDED':
        return {
          title: 'Too Many Requests',
          message: 'You\'re making requests too quickly. Please wait a moment before trying again.'
        };
      
      case 'INSUFFICIENT_FUNDS':
        return {
          title: 'Insufficient Balance',
          message: 'You don\'t have enough tokens to complete this transaction.'
        };
      
      case 'SMART_CONTRACT_ERROR':
        return {
          title: 'Transaction Failed',
          message: 'The blockchain transaction couldn\'t be processed.'
        };
      
      case 'AUTHENTICATION_ERROR':
        return {
          title: 'Authentication Required',
          message: 'Please connect your wallet or sign in to continue.'
        };
      
      case 'VALIDATION_ERROR':
        return {
          title: 'Invalid Input',
          message: 'Please check your input and try again.'
        };
      
      default:
        return {
          title: 'Something Went Wrong',
          message: 'An unexpected error occurred. Our team has been notified.'
        };
    }
  }

  private personalizeErrorMessage(baseMessage: string, systemError: SystemError): string {
    let message = baseMessage;
    
    // Add chain-specific information
    if (systemError.chainId) {
      const chainName = this.getChainName(systemError.chainId);
      message += ` The issue is specifically with the ${chainName} network.`;
    }
    
    return message;
  }

  private generateRecoveryOptions(systemError: SystemError): any {
    const baseOptions = {
      canRetry: false,
      userMessage: 'Please try again later.',
      alternativeActions: []
    };

    switch (systemError.type) {
      case 'CHAIN_UNAVAILABLE':
        return {
          canRetry: true,
          retryDelay: 30000,
          userMessage: 'You can retry the operation or switch to an available network.',
          alternativeActions: [
            {
              id: 'switch-chain',
              label: 'Switch Network',
              description: 'Switch to an available blockchain network',
              action: async () => this.suggestChainSwitch(systemError.chainId!)
            }
          ]
        };
      
      case 'BRIDGE_FAILURE':
        return {
          canRetry: true,
          retryDelay: 60000,
          userMessage: 'You can retry the bridge operation or try an alternative bridge.',
          alternativeActions: [
            {
              id: 'alternative-bridge',
              label: 'Try Different Bridge',
              description: 'Use an alternative cross-chain bridge',
              action: async () => this.suggestAlternativeBridge(systemError.context)
            }
          ]
        };
      
      case 'CONTENT_AGGREGATION_FAILURE':
        return {
          canRetry: true,
          retryDelay: 15000,
          userMessage: 'Content from some networks is unavailable. You can still view content from working networks.',
          alternativeActions: [
            {
              id: 'filter-available',
              label: 'Show Available Content',
              description: 'Filter to show only content from working networks',
              action: async () => this.filterToAvailableChains()
            }
          ]
        };
      
      default:
        return baseOptions;
    }
  }

  private mapSeverityToUserLevel(severity: string): 'info' | 'warning' | 'error' | 'critical' {
    switch (severity) {
      case 'LOW':
        return 'info';
      case 'MEDIUM':
        return 'warning';
      case 'HIGH':
        return 'error';
      case 'CRITICAL':
        return 'critical';
      default:
        return 'error';
    }
  }

  private getChainName(chainId: ChainId): string {
    switch (chainId) {
      case ChainId.ETHEREUM:
        return 'Ethereum';
      case ChainId.BSC:
        return 'Binance Smart Chain';
      case ChainId.POLYGON:
        return 'Polygon';
      case ChainId.ARBITRUM:
        return 'Arbitrum';
      case ChainId.SOLANA:
        return 'Solana';
      default:
        return 'Unknown Network';
    }
  }

  private async suggestChainSwitch(chainId: ChainId): Promise<void> {
    this.emit('suggest-chain-switch', { chainId });
  }

  private async suggestAlternativeBridge(context: any): Promise<void> {
    this.emit('suggest-alternative-bridge', { context });
  }

  private async filterToAvailableChains(): Promise<void> {
    this.emit('filter-available-chains');
  }
}