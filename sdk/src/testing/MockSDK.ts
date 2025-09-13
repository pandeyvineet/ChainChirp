import { DecentralSocialSDK } from '../DecentralSocialSDK';
import { SDKConfig } from '../types/common';
import { MockAuthModule } from './mocks/MockAuthModule';
import { MockPostsModule } from './mocks/MockPostsModule';
import { MockBridgeModule } from './mocks/MockBridgeModule';
import { MockStakingModule } from './mocks/MockStakingModule';
import { MockMarketplaceModule } from './mocks/MockMarketplaceModule';
import { MockRewardsModule } from './mocks/MockRewardsModule';

/**
 * Mock SDK for testing and development
 * Provides predictable responses without requiring blockchain connections
 */
export class MockSDK extends DecentralSocialSDK {
  public readonly auth: MockAuthModule;
  public readonly posts: MockPostsModule;
  public readonly bridge: MockBridgeModule;
  public readonly staking: MockStakingModule;
  public readonly marketplace: MockMarketplaceModule;
  public readonly rewards: MockRewardsModule;

  private mockData: MockDataStore;

  constructor(config?: Partial<SDKConfig>) {
    const mockConfig: SDKConfig = {
      chainId: 31337, // Hardhat local network
      rpcUrl: 'http://localhost:8545',
      apiUrl: 'http://localhost:3001',
      ...config
    };

    super(mockConfig);

    this.mockData = new MockDataStore();

    // Initialize mock modules
    this.auth = new MockAuthModule(this, this.mockData);
    this.posts = new MockPostsModule(this, this.mockData);
    this.bridge = new MockBridgeModule(this, this.mockData);
    this.staking = new MockStakingModule(this, this.mockData);
    this.marketplace = new MockMarketplaceModule(this, this.mockData);
    this.rewards = new MockRewardsModule(this, this.mockData);
  }

  /**
   * Reset all mock data to initial state
   */
  resetMockData(): void {
    this.mockData.reset();
  }

  /**
   * Set mock data for testing specific scenarios
   */
  setMockData(data: Partial<MockDataState>): void {
    this.mockData.setState(data);
  }

  /**
   * Get current mock data state
   */
  getMockData(): MockDataState {
    return this.mockData.getState();
  }

  /**
   * Simulate network delays
   */
  setNetworkDelay(delay: number): void {
    this.mockData.setNetworkDelay(delay);
  }

  /**
   * Simulate network errors
   */
  setNetworkError(error: Error | null): void {
    this.mockData.setNetworkError(error);
  }
}

export interface MockDataState {
  users: MockUser[];
  posts: MockPost[];
  bridgeOperations: MockBridgeOperation[];
  stakingPools: MockStakingPool[];
  stakingPositions: MockStakingPosition[];
  marketplaceListings: MockMarketplaceListing[];
  rewards: MockReward[];
  currentUser: MockUser | null;
  networkDelay: number;
  networkError: Error | null;
}

export interface MockUser {
  address: string;
  username: string;
  email?: string;
  tokenBalance: string;
  nftCount: number;
  onboardingComplete: boolean;
}

export interface MockPost {
  postId: string;
  tokenId: string;
  author: MockUser;
  content: string;
  type: 'text' | 'image' | 'video' | 'audio';
  timestamp: string;
  engagement: {
    likes: number;
    shares: number;
    comments: number;
  };
  chainId: number;
}

export interface MockBridgeOperation {
  bridgeId: string;
  fromChain: number;
  toChain: number;
  amount: string;
  status: 'initiated' | 'confirmed_source' | 'bridging' | 'completed' | 'failed';
  estimatedTime: number;
  actualTime?: number;
}

export interface MockStakingPool {
  poolId: string;
  stakingToken: string;
  rewardRate: string;
  lockPeriod: number;
  totalStaked: string;
  active: boolean;
}

export interface MockStakingPosition {
  poolId: string;
  userAddress: string;
  stakedAmount: string;
  startTime: string;
  pendingRewards: string;
}

export interface MockMarketplaceListing {
  listingId: string;
  tokenId: string;
  seller: MockUser;
  price: string;
  licenseType: string;
  duration: number;
  active: boolean;
}

export interface MockReward {
  id: string;
  userAddress: string;
  amount: string;
  type: 'engagement' | 'staking' | 'creation';
  timestamp: string;
  transactionHash: string;
}

class MockDataStore {
  private state: MockDataState;

  constructor() {
    this.state = this.getInitialState();
  }

  getState(): MockDataState {
    return { ...this.state };
  }

  setState(newState: Partial<MockDataState>): void {
    this.state = { ...this.state, ...newState };
  }

  reset(): void {
    this.state = this.getInitialState();
  }

  setNetworkDelay(delay: number): void {
    this.state.networkDelay = delay;
  }

  setNetworkError(error: Error | null): void {
    this.state.networkError = error;
  }

  async simulateNetworkCall<T>(operation: () => T): Promise<T> {
    if (this.state.networkError) {
      throw this.state.networkError;
    }

    if (this.state.networkDelay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.state.networkDelay));
    }

    return operation();
  }

  private getInitialState(): MockDataState {
    return {
      users: [
        {
          address: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
          username: 'crypto_creator',
          email: 'creator@example.com',
          tokenBalance: '1000.0',
          nftCount: 5,
          onboardingComplete: true
        },
        {
          address: '0x123456789abcdef123456789abcdef1234567890',
          username: 'web3_enthusiast',
          tokenBalance: '500.0',
          nftCount: 2,
          onboardingComplete: true
        }
      ],
      posts: [
        {
          postId: 'post_1',
          tokenId: '1',
          author: {
            address: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
            username: 'crypto_creator',
            tokenBalance: '1000.0',
            nftCount: 5,
            onboardingComplete: true
          },
          content: 'Welcome to the decentralized social future! 🚀',
          type: 'text',
          timestamp: new Date().toISOString(),
          engagement: { likes: 42, shares: 15, comments: 8 },
          chainId: 137
        }
      ],
      bridgeOperations: [],
      stakingPools: [
        {
          poolId: 'pool_1',
          stakingToken: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
          rewardRate: '10.0',
          lockPeriod: 30 * 24 * 60 * 60, // 30 days
          totalStaked: '10000.0',
          active: true
        }
      ],
      stakingPositions: [],
      marketplaceListings: [],
      rewards: [],
      currentUser: null,
      networkDelay: 0,
      networkError: null
    };
  }
}