import { MockSDK, MockDataState } from './MockSDK';
import { ethers } from 'ethers';

/**
 * Utility functions for testing with the Decentral Social SDK
 */
export class TestUtils {
  /**
   * Create a mock SDK instance with predefined test data
   */
  static createMockSDK(customData?: Partial<MockDataState>): MockSDK {
    const sdk = new MockSDK();
    
    if (customData) {
      sdk.setMockData(customData);
    }
    
    return sdk;
  }

  /**
   * Create a test user with wallet
   */
  static createTestUser(overrides?: Partial<any>) {
    const wallet = ethers.Wallet.createRandom();
    
    return {
      address: wallet.address,
      privateKey: wallet.privateKey,
      username: `test_user_${Math.random().toString(36).substr(2, 9)}`,
      email: `test${Math.random().toString(36).substr(2, 5)}@example.com`,
      tokenBalance: '1000.0',
      nftCount: 0,
      onboardingComplete: false,
      ...overrides
    };
  }

  /**
   * Create test post data
   */
  static createTestPost(author?: any, overrides?: Partial<any>) {
    const postId = `post_${Math.random().toString(36).substr(2, 9)}`;
    const tokenId = Math.floor(Math.random() * 10000).toString();
    
    return {
      postId,
      tokenId,
      author: author || this.createTestUser(),
      content: `Test post content ${Math.random().toString(36).substr(2, 9)}`,
      type: 'text' as const,
      timestamp: new Date().toISOString(),
      engagement: {
        likes: Math.floor(Math.random() * 100),
        shares: Math.floor(Math.random() * 50),
        comments: Math.floor(Math.random() * 25)
      },
      chainId: 137,
      ...overrides
    };
  }

  /**
   * Create test staking pool
   */
  static createTestStakingPool(overrides?: Partial<any>) {
    return {
      poolId: `pool_${Math.random().toString(36).substr(2, 9)}`,
      stakingToken: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
      rewardRate: (Math.random() * 20 + 5).toFixed(2), // 5-25% APR
      lockPeriod: Math.floor(Math.random() * 365) * 24 * 60 * 60, // Random days in seconds
      totalStaked: (Math.random() * 100000).toFixed(2),
      active: true,
      ...overrides
    };
  }

  /**
   * Create test marketplace listing
   */
  static createTestListing(seller?: any, overrides?: Partial<any>) {
    return {
      listingId: `listing_${Math.random().toString(36).substr(2, 9)}`,
      tokenId: Math.floor(Math.random() * 10000).toString(),
      seller: seller || this.createTestUser(),
      price: (Math.random() * 200 + 10).toFixed(2), // 10-210 tokens
      licenseType: ['NON_EXCLUSIVE', 'EXCLUSIVE', 'COMMERCIAL'][Math.floor(Math.random() * 3)],
      duration: Math.floor(Math.random() * 365) * 24 * 60 * 60, // Random days
      active: true,
      ...overrides
    };
  }

  /**
   * Simulate time passage for testing time-dependent features
   */
  static async simulateTimePassage(sdk: MockSDK, seconds: number): Promise<void> {
    const mockData = sdk.getMockData();
    const currentTime = Date.now();
    const newTime = currentTime + (seconds * 1000);
    
    // Update timestamps in mock data
    const updatedPosts = mockData.posts.map(post => ({
      ...post,
      timestamp: new Date(new Date(post.timestamp).getTime() + (seconds * 1000)).toISOString()
    }));
    
    const updatedRewards = mockData.rewards.map(reward => ({
      ...reward,
      timestamp: new Date(new Date(reward.timestamp).getTime() + (seconds * 1000)).toISOString()
    }));
    
    sdk.setMockData({
      posts: updatedPosts,
      rewards: updatedRewards
    });
  }

  /**
   * Create test scenario with multiple users and interactions
   */
  static createTestScenario(): MockDataState {
    const users = [
      this.createTestUser({ username: 'alice', tokenBalance: '2000.0', nftCount: 10 }),
      this.createTestUser({ username: 'bob', tokenBalance: '1500.0', nftCount: 5 }),
      this.createTestUser({ username: 'charlie', tokenBalance: '800.0', nftCount: 3 })
    ];
    
    const posts = [
      this.createTestPost(users[0], { content: 'Alice\'s first post about DeFi', engagement: { likes: 50, shares: 20, comments: 15 } }),
      this.createTestPost(users[1], { content: 'Bob shares his NFT collection', type: 'image', engagement: { likes: 75, shares: 30, comments: 10 } }),
      this.createTestPost(users[2], { content: 'Charlie\'s thoughts on Web3 gaming', engagement: { likes: 25, shares: 8, comments: 5 } })
    ];
    
    const stakingPools = [
      this.createTestStakingPool({ poolId: 'high_yield', rewardRate: '25.0', lockPeriod: 90 * 24 * 60 * 60 }),
      this.createTestStakingPool({ poolId: 'flexible', rewardRate: '8.0', lockPeriod: 0 }),
      this.createTestStakingPool({ poolId: 'long_term', rewardRate: '15.0', lockPeriod: 365 * 24 * 60 * 60 })
    ];
    
    const marketplaceListings = [
      this.createTestListing(users[0], { price: '150.0', licenseType: 'EXCLUSIVE' }),
      this.createTestListing(users[1], { price: '75.0', licenseType: 'NON_EXCLUSIVE' }),
      this.createTestListing(users[2], { price: '50.0', licenseType: 'COMMERCIAL' })
    ];
    
    const rewards = users.flatMap(user => [
      {
        id: `reward_${Math.random().toString(36).substr(2, 9)}`,
        userAddress: user.address,
        amount: (Math.random() * 50 + 10).toFixed(2),
        type: 'engagement' as const,
        timestamp: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
        transactionHash: `0x${Math.random().toString(16).substr(2, 64)}`
      }
    ]);
    
    return {
      users,
      posts,
      bridgeOperations: [],
      stakingPools,
      stakingPositions: [],
      marketplaceListings,
      rewards,
      currentUser: users[0],
      networkDelay: 0,
      networkError: null
    };
  }

  /**
   * Assert that two objects are deeply equal (for testing)
   */
  static deepEqual(actual: any, expected: any, message?: string): void {
    const actualStr = JSON.stringify(actual, null, 2);
    const expectedStr = JSON.stringify(expected, null, 2);
    
    if (actualStr !== expectedStr) {
      throw new Error(
        `${message || 'Objects are not equal'}\n` +
        `Expected: ${expectedStr}\n` +
        `Actual: ${actualStr}`
      );
    }
  }

  /**
   * Wait for a condition to be true (useful for async testing)
   */
  static async waitFor(
    condition: () => boolean | Promise<boolean>,
    timeout = 5000,
    interval = 100
  ): Promise<void> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      if (await condition()) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, interval));
    }
    
    throw new Error(`Condition not met within ${timeout}ms`);
  }

  /**
   * Create a test environment with local blockchain
   */
  static async createTestEnvironment() {
    // This would set up a local Hardhat network for integration testing
    return {
      provider: new ethers.JsonRpcProvider('http://localhost:8545'),
      accounts: await ethers.getSigners(),
      contracts: {
        // Mock contract addresses for testing
        socialPlatform: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
        platformToken: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
        contentNFT: '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0',
        stakingManager: '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9',
        contentMarketplace: '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9',
        bridgeManager: '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707',
        governance: '0x0165878A594ca255338adfa4d48449f69242Eb8F',
        rewardDistributor: '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853'
      }
    };
  }
}

/**
 * Test data generators for specific scenarios
 */
export class TestDataGenerators {
  /**
   * Generate test data for high-engagement scenario
   */
  static highEngagementScenario(): Partial<MockDataState> {
    const users = Array.from({ length: 10 }, () => TestUtils.createTestUser());
    const posts = users.map(user => TestUtils.createTestPost(user, {
      engagement: {
        likes: Math.floor(Math.random() * 500) + 100,
        shares: Math.floor(Math.random() * 200) + 50,
        comments: Math.floor(Math.random() * 100) + 25
      }
    }));
    
    return { users, posts };
  }

  /**
   * Generate test data for cross-chain scenario
   */
  static crossChainScenario(): Partial<MockDataState> {
    const chains = [1, 137, 56, 42161]; // Ethereum, Polygon, BSC, Arbitrum
    const users = Array.from({ length: 5 }, () => TestUtils.createTestUser());
    
    const posts = users.flatMap(user => 
      chains.map(chainId => TestUtils.createTestPost(user, { chainId }))
    );
    
    const bridgeOperations = Array.from({ length: 10 }, () => ({
      bridgeId: `bridge_${Math.random().toString(36).substr(2, 9)}`,
      fromChain: chains[Math.floor(Math.random() * chains.length)],
      toChain: chains[Math.floor(Math.random() * chains.length)],
      amount: (Math.random() * 1000 + 100).toFixed(2),
      status: ['initiated', 'confirmed_source', 'bridging', 'completed'][Math.floor(Math.random() * 4)] as any,
      estimatedTime: Math.floor(Math.random() * 1800) + 300 // 5-35 minutes
    }));
    
    return { users, posts, bridgeOperations };
  }

  /**
   * Generate test data for marketplace scenario
   */
  static marketplaceScenario(): Partial<MockDataState> {
    const users = Array.from({ length: 8 }, () => TestUtils.createTestUser());
    const posts = users.map(user => TestUtils.createTestPost(user));
    
    const marketplaceListings = posts.map(post => TestUtils.createTestListing(post.author, {
      tokenId: post.tokenId
    }));
    
    return { users, posts, marketplaceListings };
  }
}