import { Logger } from '../utils/Logger';
import { 
  UserFriendlyError, 
  ErrorRecoveryOptions, 
  AlternativeAction,
  ChainId 
} from '../types/errorHandling';
import { ErrorType, ErrorSeverity, SystemError } from './ErrorHandlingService';

export class UserErrorService {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('UserErrorService');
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

  private getBaseErrorInfo(errorType: ErrorType): { title: string; message: string } {
    switch (errorType) {
      case ErrorType.CHAIN_UNAVAILABLE:
        return {
          title: 'Network Connection Issue',
          message: 'We\'re having trouble connecting to the blockchain network. This might be temporary.'
        };
      
      case ErrorType.BRIDGE_FAILURE:
        return {
          title: 'Cross-Chain Transfer Failed',
          message: 'Your cross-chain transfer couldn\'t be completed. Your funds are safe.'
        };
      
      case ErrorType.CONTENT_AGGREGATION_FAILURE:
        return {
          title: 'Content Loading Issue',
          message: 'Some content from other networks couldn\'t be loaded right now.'
        };
      
      case ErrorType.NETWORK_TIMEOUT:
        return {
          title: 'Connection Timeout',
          message: 'The network is taking longer than usual to respond. Please try again.'
        };
      
      case ErrorType.RATE_LIMIT_EXCEEDED:
        return {
          title: 'Too Many Requests',
          message: 'You\'re making requests too quickly. Please wait a moment before trying again.'
        };
      
      case ErrorType.INSUFFICIENT_FUNDS:
        return {
          title: 'Insufficient Balance',
          message: 'You don\'t have enough tokens to complete this transaction.'
        };
      
      case ErrorType.SMART_CONTRACT_ERROR:
        return {
          title: 'Transaction Failed',
          message: 'The blockchain transaction couldn\'t be processed.'
        };
      
      case ErrorType.AUTHENTICATION_ERROR:
        return {
          title: 'Authentication Required',
          message: 'Please connect your wallet or sign in to continue.'
        };
      
      case ErrorType.VALIDATION_ERROR:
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
    
    // Add context-specific details
    if (systemError.context) {
      switch (systemError.type) {
        case ErrorType.BRIDGE_FAILURE:
          if (systemError.context.fromChain && systemError.context.toChain) {
            const fromChain = this.getChainName(systemError.context.fromChain);
            const toChain = this.getChainName(systemError.context.toChain);
            message += ` The transfer was from ${fromChain} to ${toChain}.`;
          }
          break;
        
        case ErrorType.INSUFFICIENT_FUNDS:
          if (systemError.context.required && systemError.context.available) {
            message += ` You need ${systemError.context.required} tokens but only have ${systemError.context.available}.`;
          }
          break;
      }
    }
    
    return message;
  }

  private generateRecoveryOptions(systemError: SystemError): ErrorRecoveryOptions {
    const baseOptions: ErrorRecoveryOptions = {
      canRetry: false,
      userMessage: 'Please try again later.',
      alternativeActions: []
    };

    switch (systemError.type) {
      case ErrorType.CHAIN_UNAVAILABLE:
        return {
          canRetry: true,
          retryDelay: 30000, // 30 seconds
          userMessage: 'You can retry the operation or switch to an available network.',
          alternativeActions: [
            {
              id: 'switch-chain',
              label: 'Switch Network',
              description: 'Switch to an available blockchain network',
              action: async () => this.suggestChainSwitch(systemError.chainId!)
            },
            {
              id: 'view-status',
              label: 'Check Status',
              description: 'View current network status and incidents',
              action: async () => this.openStatusPage()
            }
          ]
        };
      
      case ErrorType.BRIDGE_FAILURE:
        return {
          canRetry: true,
          retryDelay: 60000, // 1 minute
          userMessage: 'You can retry the bridge operation or try an alternative bridge.',
          alternativeActions: [
            {
              id: 'alternative-bridge',
              label: 'Try Different Bridge',
              description: 'Use an alternative cross-chain bridge',
              action: async () => this.suggestAlternativeBridge(systemError.context)
            },
            {
              id: 'check-transaction',
              label: 'Check Transaction',
              description: 'View transaction status on blockchain explorer',
              action: async () => this.openTransactionExplorer(systemError.context?.transactionHash)
            }
          ]
        };
      
      case ErrorType.CONTENT_AGGREGATION_FAILURE:
        return {
          canRetry: true,
          retryDelay: 15000, // 15 seconds
          userMessage: 'Content from some networks is unavailable. You can still view content from working networks.',
          alternativeActions: [
            {
              id: 'filter-available',
              label: 'Show Available Content',
              description: 'Filter to show only content from working networks',
              action: async () => this.filterToAvailableChains()
            },
            {
              id: 'refresh-feed',
              label: 'Refresh Feed',
              description: 'Try loading the content feed again',
              action: async () => this.refreshContentFeed()
            }
          ]
        };
      
      case ErrorType.NETWORK_TIMEOUT:
        return {
          canRetry: true,
          retryDelay: 10000, // 10 seconds
          userMessage: 'The network is slow. You can wait and retry or try again later.',
          alternativeActions: [
            {
              id: 'retry-now',
              label: 'Retry Now',
              description: 'Try the operation again immediately',
              action: async () => this.retryOperation(systemError.id)
            }
          ]
        };
      
      case ErrorType.RATE_LIMIT_EXCEEDED:
        return {
          canRetry: true,
          retryDelay: systemError.context?.retryAfter || 60000,
          userMessage: `Please wait ${Math.ceil((systemError.context?.retryAfter || 60000) / 1000)} seconds before trying again.`,
          alternativeActions: []
        };
      
      case ErrorType.INSUFFICIENT_FUNDS:
        return {
          canRetry: false,
          userMessage: 'You need more tokens to complete this transaction.',
          alternativeActions: [
            {
              id: 'add-funds',
              label: 'Add Funds',
              description: 'Get more tokens to complete the transaction',
              action: async () => this.openFundingOptions()
            },
            {
              id: 'reduce-amount',
              label: 'Reduce Amount',
              description: 'Try with a smaller amount',
              action: async () => this.suggestReducedAmount(systemError.context)
            }
          ]
        };
      
      case ErrorType.AUTHENTICATION_ERROR:
        return {
          canRetry: true,
          userMessage: 'Please connect your wallet or sign in to continue.',
          alternativeActions: [
            {
              id: 'connect-wallet',
              label: 'Connect Wallet',
              description: 'Connect your Web3 wallet',
              action: async () => this.openWalletConnection()
            },
            {
              id: 'social-login',
              label: 'Social Login',
              description: 'Sign in with Google, Twitter, or Discord',
              action: async () => this.openSocialLogin()
            }
          ]
        };
      
      default:
        return baseOptions;
    }
  }

  private mapSeverityToUserLevel(severity: ErrorSeverity): 'info' | 'warning' | 'error' | 'critical' {
    switch (severity) {
      case ErrorSeverity.LOW:
        return 'info';
      case ErrorSeverity.MEDIUM:
        return 'warning';
      case ErrorSeverity.HIGH:
        return 'error';
      case ErrorSeverity.CRITICAL:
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

  // Recovery action implementations (these would integrate with frontend)
  private async suggestChainSwitch(chainId: ChainId): Promise<void> {
    this.logger.info('Suggesting chain switch', { chainId });
    // Implementation would trigger frontend chain switch
  }

  private async openStatusPage(): Promise<void> {
    this.logger.info('Opening status page');
    // Implementation would open status page
  }

  private async suggestAlternativeBridge(context: any): Promise<void> {
    this.logger.info('Suggesting alternative bridge', { context });
    // Implementation would suggest alternative bridge options
  }

  private async openTransactionExplorer(transactionHash?: string): Promise<void> {
    this.logger.info('Opening transaction explorer', { transactionHash });
    // Implementation would open blockchain explorer
  }

  private async filterToAvailableChains(): Promise<void> {
    this.logger.info('Filtering to available chains');
    // Implementation would filter content to available chains
  }

  private async refreshContentFeed(): Promise<void> {
    this.logger.info('Refreshing content feed');
    // Implementation would refresh the content feed
  }

  private async retryOperation(operationId: string): Promise<void> {
    this.logger.info('Retrying operation', { operationId });
    // Implementation would retry the failed operation
  }

  private async openFundingOptions(): Promise<void> {
    this.logger.info('Opening funding options');
    // Implementation would show funding/purchase options
  }

  private async suggestReducedAmount(context: any): Promise<void> {
    this.logger.info('Suggesting reduced amount', { context });
    // Implementation would suggest a reduced transaction amount
  }

  private async openWalletConnection(): Promise<void> {
    this.logger.info('Opening wallet connection');
    // Implementation would trigger wallet connection flow
  }

  private async openSocialLogin(): Promise<void> {
    this.logger.info('Opening social login');
    // Implementation would open social login options
  }
}