import { ethers } from 'ethers';
import { AuthModule } from './modules/AuthModule';
import { PostsModule } from './modules/PostsModule';
import { BridgeModule } from './modules/BridgeModule';
import { StakingModule } from './modules/StakingModule';
import { MarketplaceModule } from './modules/MarketplaceModule';
import { RewardsModule } from './modules/RewardsModule';
import { SDKConfig, ChainConfig } from './types/common';

export class DecentralSocialSDK {
  public readonly auth: AuthModule;
  public readonly posts: PostsModule;
  public readonly bridge: BridgeModule;
  public readonly staking: StakingModule;
  public readonly marketplace: MarketplaceModule;
  public readonly rewards: RewardsModule;

  private provider: ethers.Provider;
  private signer?: ethers.Signer;
  private config: SDKConfig;

  constructor(config: SDKConfig) {
    this.config = config;
    this.provider = new ethers.JsonRpcProvider(config.rpcUrl);
    
    if (config.privateKey) {
      this.signer = new ethers.Wallet(config.privateKey, this.provider);
    }

    // Initialize modules
    this.auth = new AuthModule(this);
    this.posts = new PostsModule(this);
    this.bridge = new BridgeModule(this);
    this.staking = new StakingModule(this);
    this.marketplace = new MarketplaceModule(this);
    this.rewards = new RewardsModule(this);
  }

  /**
   * Connect an external signer (e.g., from MetaMask)
   */
  connectSigner(signer: ethers.Signer): void {
    this.signer = signer;
  }

  /**
   * Get the current provider
   */
  getProvider(): ethers.Provider {
    return this.provider;
  }

  /**
   * Get the current signer
   */
  getSigner(): ethers.Signer | undefined {
    return this.signer;
  }

  /**
   * Get SDK configuration
   */
  getConfig(): SDKConfig {
    return this.config;
  }

  /**
   * Switch to a different chain
   */
  async switchChain(chainConfig: ChainConfig): Promise<void> {
    this.config.chainId = chainConfig.chainId;
    this.config.rpcUrl = chainConfig.rpcUrl;
    this.provider = new ethers.JsonRpcProvider(chainConfig.rpcUrl);
    
    if (this.signer && 'provider' in this.signer) {
      this.signer = this.signer.connect(this.provider);
    }
  }

  /**
   * Get contract instance
   */
  getContract(address: string, abi: any): ethers.Contract {
    if (!this.signer) {
      throw new Error('No signer connected. Call connectSigner() first.');
    }
    return new ethers.Contract(address, abi, this.signer);
  }

  /**
   * Validate configuration
   */
  private validateConfig(config: SDKConfig): void {
    if (!config.chainId) {
      throw new Error('Chain ID is required');
    }
    if (!config.rpcUrl) {
      throw new Error('RPC URL is required');
    }
    if (!config.apiUrl) {
      throw new Error('API URL is required');
    }
  }
}