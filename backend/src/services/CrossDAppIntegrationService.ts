import { ethers, Contract } from 'ethers';
const { BigNumber } = ethers;
import { ICrossDAppIntegration } from '../interfaces/ICrossDAppIntegration';
import {
  DAppInfo,
  DAppCategory,
  TokenUtility,
  VoteChoice,
  CrossDAppTransaction,
  NFTMintRequest,
  NFTMintResult,
  GameTokenTransfer,
  MarketplacePurchase,
  CompatibilityCheck,
  DAppMetrics,
  EcosystemStats,
  CrossDAppError,
  RetryConfig,
  MintParameters
} from '../types/crossDApp';

export class CrossDAppIntegrationService implements ICrossDAppIntegration {
  private provider: ethers.providers.Provider;
  private crossDAppContract: Contract;
  private platformTokenContract: Contract;
  private signer?: ethers.Signer;
  private retryConfig: RetryConfig;

  // Cache for DApp information
  private dappCache = new Map<string, DAppInfo>();
  private cacheExpiry = new Map<string, number>();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  constructor(
    provider: ethers.providers.Provider,
    crossDAppContractAddress: string,
    platformTokenAddress: string,
    crossDAppABI: any[],
    platformTokenABI: any[],
    signer?: ethers.Signer
  ) {
    this.provider = provider;
    this.signer = signer;
    
    this.crossDAppContract = new Contract(
      crossDAppContractAddress,
      crossDAppABI,
      signer || provider
    );
    
    this.platformTokenContract = new Contract(
      platformTokenAddress,
      platformTokenABI,
      signer || provider
    );

    this.retryConfig = {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2
    };
  }

  // DAO Voting Integration
  async getVotingPower(userAddress: string, dappAddress: string): Promise<BigNumber> {
    try {
      await this.validateDAppCompatibility(dappAddress, TokenUtility.VOTING);
      
      const votingPower = await this.crossDAppContract.getVotingPower(userAddress, dappAddress);
      return BigNumber.from(votingPower);
    } catch (error) {
      throw new CrossDAppError(`Failed to get voting power: ${error.message}`, {
        code: 'VOTING_POWER_ERROR',
        dappAddress,
        details: { userAddress }
      });
    }
  }

  async castVote(proposalId: string, vote: number, dappAddress: string): Promise<string> {
    if (!this.signer) {
      throw new CrossDAppError('Signer required for voting', { code: 'NO_SIGNER' });
    }

    try {
      await this.validateDAppCompatibility(dappAddress, TokenUtility.VOTING);
      
      if (vote < 0 || vote > 2) {
        throw new Error('Invalid vote option');
      }

      const tx = await this.crossDAppContract.castVote(dappAddress, proposalId, vote);
      await tx.wait();

      return tx.hash;
    } catch (error) {
      throw new CrossDAppError(`Failed to cast vote: ${error.message}`, {
        code: 'VOTE_CAST_ERROR',
        dappAddress,
        details: { proposalId, vote }
      });
    }
  }

  // NFT Minting Integration
  async mintWithPlatformTokens(
    nftContract: string,
    tokenAmount: BigNumber,
    mintParams: MintParameters
  ): Promise<string> {
    if (!this.signer) {
      throw new CrossDAppError('Signer required for minting', { code: 'NO_SIGNER' });
    }

    try {
      // Check if user has enough tokens
      const userAddress = await this.signer.getAddress();
      const balance = await this.platformTokenContract.balanceOf(userAddress);
      
      if (balance.lt(tokenAmount)) {
        throw new Error('Insufficient platform token balance');
      }

      // Approve tokens if needed
      const allowance = await this.platformTokenContract.allowance(
        userAddress,
        this.crossDAppContract.address
      );
      
      if (allowance.lt(tokenAmount)) {
        const approveTx = await this.platformTokenContract.approve(
          this.crossDAppContract.address,
          tokenAmount
        );
        await approveTx.wait();
      }

      // Mint NFT
      const mintData = ethers.utils.defaultAbiCoder.encode(
        ['address', 'string'],
        [mintParams.to, mintParams.tokenURI || '']
      );

      const tx = await this.crossDAppContract.mintWithPlatformTokens(
        nftContract,
        mintParams.to,
        mintData
      );
      
      await tx.wait();
      return tx.hash;
    } catch (error) {
      throw new CrossDAppError(`Failed to mint NFT: ${error.message}`, {
        code: 'NFT_MINT_ERROR',
        details: { nftContract, tokenAmount: tokenAmount.toString() }
      });
    }
  }

  // Gaming Integration
  async getGameCurrency(gameContract: string, userAddress: string): Promise<BigNumber> {
    try {
      // This would typically call the game contract to get user's game token balance
      // For now, we'll return a placeholder implementation
      const gameContractInstance = new Contract(
        gameContract,
        ['function balanceOf(address) view returns (uint256)'],
        this.provider
      );
      
      const balance = await gameContractInstance.balanceOf(userAddress);
      return BigNumber.from(balance);
    } catch (error) {
      throw new CrossDAppError(`Failed to get game currency: ${error.message}`, {
        code: 'GAME_CURRENCY_ERROR',
        details: { gameContract, userAddress }
      });
    }
  }

  async transferToGame(gameContract: string, amount: BigNumber): Promise<string> {
    if (!this.signer) {
      throw new CrossDAppError('Signer required for game transfer', { code: 'NO_SIGNER' });
    }

    try {
      await this.validateDAppCompatibility(gameContract, TokenUtility.PAYMENT);

      const userAddress = await this.signer.getAddress();
      const balance = await this.platformTokenContract.balanceOf(userAddress);
      
      if (balance.lt(amount)) {
        throw new Error('Insufficient platform token balance');
      }

      // Approve tokens
      const allowance = await this.platformTokenContract.allowance(
        userAddress,
        this.crossDAppContract.address
      );
      
      if (allowance.lt(amount)) {
        const approveTx = await this.platformTokenContract.approve(
          this.crossDAppContract.address,
          amount
        );
        await approveTx.wait();
      }

      const tx = await this.crossDAppContract.transferToGame(gameContract, amount);
      await tx.wait();

      return tx.hash;
    } catch (error) {
      throw new CrossDAppError(`Failed to transfer to game: ${error.message}`, {
        code: 'GAME_TRANSFER_ERROR',
        details: { gameContract, amount: amount.toString() }
      });
    }
  }

  // Marketplace Integration
  async purchaseWithPlatformTokens(
    marketplaceContract: string,
    itemId: string,
    amount: BigNumber
  ): Promise<string> {
    if (!this.signer) {
      throw new CrossDAppError('Signer required for marketplace purchase', { code: 'NO_SIGNER' });
    }

    try {
      await this.validateDAppCompatibility(marketplaceContract, TokenUtility.PAYMENT);

      const userAddress = await this.signer.getAddress();
      const balance = await this.platformTokenContract.balanceOf(userAddress);
      
      if (balance.lt(amount)) {
        throw new Error('Insufficient platform token balance');
      }

      // Approve tokens
      const allowance = await this.platformTokenContract.allowance(
        userAddress,
        this.crossDAppContract.address
      );
      
      if (allowance.lt(amount)) {
        const approveTx = await this.platformTokenContract.approve(
          this.crossDAppContract.address,
          amount
        );
        await approveTx.wait();
      }

      const purchaseData = ethers.utils.defaultAbiCoder.encode(['uint256'], [itemId]);
      
      const tx = await this.crossDAppContract.purchaseWithPlatformTokens(
        marketplaceContract,
        itemId,
        amount,
        purchaseData
      );
      
      await tx.wait();
      return tx.hash;
    } catch (error) {
      throw new CrossDAppError(`Failed to purchase from marketplace: ${error.message}`, {
        code: 'MARKETPLACE_PURCHASE_ERROR',
        details: { marketplaceContract, itemId, amount: amount.toString() }
      });
    }
  }

  // Cross-application compatibility
  async registerDApp(dappInfo: DAppInfo): Promise<void> {
    if (!this.signer) {
      throw new CrossDAppError('Signer required for DApp registration', { code: 'NO_SIGNER' });
    }

    try {
      const utilities = Object.values(TokenUtility).filter(utility => 
        dappInfo.tokenUtilities.includes(utility)
      ).map(utility => Object.values(TokenUtility).indexOf(utility));

      const tx = await this.crossDAppContract.registerDApp(
        dappInfo.contractAddress,
        dappInfo.name,
        Object.values(DAppCategory).indexOf(dappInfo.category),
        utilities,
        dappInfo.integrationVersion
      );
      
      await tx.wait();

      // Update cache
      this.dappCache.set(dappInfo.contractAddress, dappInfo);
      this.cacheExpiry.set(dappInfo.contractAddress, Date.now() + this.CACHE_DURATION);
    } catch (error) {
      throw new CrossDAppError(`Failed to register DApp: ${error.message}`, {
        code: 'DAPP_REGISTRATION_ERROR',
        details: { contractAddress: dappInfo.contractAddress }
      });
    }
  }

  async getCompatibleDApps(): Promise<DAppInfo[]> {
    try {
      const dappAddresses = await this.crossDAppContract.getCompatibleDApps();
      const dapps: DAppInfo[] = [];

      for (const address of dappAddresses) {
        const dappInfo = await this.getDAppInfo(address);
        if (dappInfo) {
          dapps.push(dappInfo);
        }
      }

      return dapps;
    } catch (error) {
      throw new CrossDAppError(`Failed to get compatible DApps: ${error.message}`, {
        code: 'GET_DAPPS_ERROR'
      });
    }
  }

  async validateTokenCompatibility(dappAddress: string): Promise<CompatibilityCheck> {
    try {
      const isCompatible = await this.crossDAppContract.validateTokenCompatibility(dappAddress);
      const dappInfo = await this.getDAppInfo(dappAddress);
      
      return {
        dappAddress,
        isCompatible,
        supportedUtilities: dappInfo?.tokenUtilities || [],
        integrationVersion: dappInfo?.integrationVersion || '',
        lastValidated: new Date(),
        issues: isCompatible ? [] : ['DApp not registered or inactive'],
        recommendations: isCompatible ? [] : ['Register DApp with valid utilities']
      };
    } catch (error) {
      return {
        dappAddress,
        isCompatible: false,
        supportedUtilities: [],
        integrationVersion: '',
        lastValidated: new Date(),
        issues: [`Validation failed: ${error.message}`],
        recommendations: ['Check DApp address and network connectivity']
      };
    }
  }

  // Transaction tracking
  async getTransactionHistory(userAddress: string): Promise<CrossDAppTransaction[]> {
    try {
      // This would typically query events from the contract
      // For now, return empty array as placeholder
      return [];
    } catch (error) {
      throw new CrossDAppError(`Failed to get transaction history: ${error.message}`, {
        code: 'TRANSACTION_HISTORY_ERROR',
        details: { userAddress }
      });
    }
  }

  async getTransactionStatus(transactionHash: string): Promise<string> {
    try {
      const receipt = await this.provider.getTransactionReceipt(transactionHash);
      
      if (!receipt) {
        return 'pending';
      }
      
      return receipt.status === 1 ? 'confirmed' : 'failed';
    } catch (error) {
      throw new CrossDAppError(`Failed to get transaction status: ${error.message}`, {
        code: 'TRANSACTION_STATUS_ERROR',
        details: { transactionHash }
      });
    }
  }

  // Helper methods
  private async getDAppInfo(dappAddress: string): Promise<DAppInfo | null> {
    // Check cache first
    const cached = this.dappCache.get(dappAddress);
    const expiry = this.cacheExpiry.get(dappAddress);
    
    if (cached && expiry && Date.now() < expiry) {
      return cached;
    }

    try {
      const dappInfo = await this.crossDAppContract.getDAppInfo(dappAddress);
      
      if (!dappInfo.isActive) {
        return null;
      }

      const result: DAppInfo = {
        contractAddress: dappInfo.contractAddress,
        name: dappInfo.name,
        category: Object.values(DAppCategory)[dappInfo.category] as DAppCategory,
        tokenUtilities: dappInfo.utilities.map((u: number) => 
          Object.values(TokenUtility)[u] as TokenUtility
        ),
        integrationVersion: dappInfo.integrationVersion,
        isActive: dappInfo.isActive,
        registrationTime: new Date(dappInfo.registrationTime * 1000),
        registrant: dappInfo.registrant
      };

      // Update cache
      this.dappCache.set(dappAddress, result);
      this.cacheExpiry.set(dappAddress, Date.now() + this.CACHE_DURATION);

      return result;
    } catch (error) {
      console.error(`Failed to get DApp info for ${dappAddress}:`, error);
      return null;
    }
  }

  private async validateDAppCompatibility(dappAddress: string, utility: TokenUtility): Promise<void> {
    const isValid = await this.crossDAppContract.validateIntegration(
      dappAddress,
      Object.values(TokenUtility).indexOf(utility)
    );
    
    if (!isValid) {
      throw new Error(`DApp ${dappAddress} does not support ${utility} utility`);
    }
  }

  private async retryOperation<T>(
    operation: () => Promise<T>,
    context: string
  ): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        if (attempt === this.retryConfig.maxRetries) {
          break;
        }

        const delay = Math.min(
          this.retryConfig.baseDelay * Math.pow(this.retryConfig.backoffMultiplier, attempt),
          this.retryConfig.maxDelay
        );
        
        console.warn(`${context} failed (attempt ${attempt + 1}), retrying in ${delay}ms:`, error.message);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw new CrossDAppError(`${context} failed after ${this.retryConfig.maxRetries + 1} attempts: ${lastError.message}`, {
      code: 'RETRY_EXHAUSTED',
      details: { attempts: this.retryConfig.maxRetries + 1 }
    });
  }

  // Cleanup method
  clearCache(): void {
    this.dappCache.clear();
    this.cacheExpiry.clear();
  }
}