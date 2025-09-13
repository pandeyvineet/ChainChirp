import { ethers } from 'hardhat';
import { expect } from 'chai';

// Global test setup
beforeEach(async function() {
  // Reset blockchain state for each test
  if (this.currentTest?.title.includes('blockchain') || this.currentTest?.title.includes('contract')) {
    await ethers.provider.send('hardhat_reset', []);
  }
});

// Global test configuration
export const TEST_CONFIG = {
  // Network configuration
  networks: {
    hardhat: {
      chainId: 31337,
      accounts: {
        count: 20,
        accountsBalance: '10000000000000000000000' // 10,000 ETH
      }
    }
  },
  
  // Contract deployment configuration
  contracts: {
    gasLimit: 8000000,
    gasPrice: ethers.utils.parseUnits('20', 'gwei')
  },
  
  // Test timeouts
  timeouts: {
    contract: 30000,
    integration: 60000,
    e2e: 120000
  },
  
  // Performance targets
  performance: {
    maxGasUsage: {
      postCreation: 500000,
      engagement: 100000,
      tokenTransfer: 65000,
      nftMinting: 300000,
      staking: 200000
    },
    maxResponseTime: {
      apiCall: 1000,
      contractCall: 5000,
      pageLoad: 3000
    }
  }
};

// Custom matchers
expect.extend({
  toBeWithinGasLimit(received: number, gasLimit: number) {
    const pass = received <= gasLimit;
    return {
      message: () => `Expected gas usage ${received} to be within limit ${gasLimit}`,
      pass
    };
  },
  
  toBeWithinTimeLimit(received: number, timeLimit: number) {
    const pass = received <= timeLimit;
    return {
      message: () => `Expected execution time ${received}ms to be within limit ${timeLimit}ms`,
      pass
    };
  }
});

// Global error handler
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Test utilities
export class TestUtils {
  static async deployContract(contractName: string, ...args: any[]) {
    const ContractFactory = await ethers.getContractFactory(contractName);
    const contract = await ContractFactory.deploy(...args);
    await contract.deployed();
    return contract;
  }
  
  static async getTestAccounts(count: number = 10) {
    const signers = await ethers.getSigners();
    return signers.slice(0, count);
  }
  
  static async mineBlocks(count: number) {
    for (let i = 0; i < count; i++) {
      await ethers.provider.send('evm_mine', []);
    }
  }
  
  static async increaseTime(seconds: number) {
    await ethers.provider.send('evm_increaseTime', [seconds]);
    await ethers.provider.send('evm_mine', []);
  }
  
  static async measureGasUsage(transaction: any) {
    const receipt = await transaction.wait();
    return receipt.gasUsed.toNumber();
  }
  
  static async measureExecutionTime(fn: () => Promise<any>) {
    const start = Date.now();
    const result = await fn();
    const end = Date.now();
    return { result, executionTime: end - start };
  }
  
  static generateRandomAddress() {
    return ethers.Wallet.createRandom().address;
  }
  
  static generateRandomBytes32() {
    return ethers.utils.hexlify(ethers.utils.randomBytes(32));
  }
}

// Mock data generators
export class MockDataGenerator {
  static generateUser() {
    return {
      address: TestUtils.generateRandomAddress(),
      username: `user_${Math.random().toString(36).substr(2, 9)}`,
      displayName: `Test User ${Math.floor(Math.random() * 1000)}`,
      bio: 'Test user bio',
      joinDate: new Date()
    };
  }
  
  static generatePost() {
    return {
      id: Math.floor(Math.random() * 1000000),
      content: `Test post content ${Math.random().toString(36).substr(2, 9)}`,
      contentHash: `ipfs://test-${TestUtils.generateRandomBytes32()}`,
      author: TestUtils.generateRandomAddress(),
      timestamp: Date.now(),
      postType: Math.floor(Math.random() * 4) // 0-3 for different post types
    };
  }
  
  static generateNFTMetadata() {
    return {
      name: `Test NFT ${Math.floor(Math.random() * 1000)}`,
      description: 'Test NFT description',
      image: `ipfs://test-image-${TestUtils.generateRandomBytes32()}`,
      attributes: [
        { trait_type: 'Rarity', value: 'Common' },
        { trait_type: 'Type', value: 'Social Post' }
      ]
    };
  }
}

// Performance monitoring
export class PerformanceMonitor {
  private static metrics: Map<string, number[]> = new Map();
  
  static recordMetric(name: string, value: number) {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    this.metrics.get(name)!.push(value);
  }
  
  static getAverageMetric(name: string): number {
    const values = this.metrics.get(name) || [];
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }
  
  static getMetricSummary(name: string) {
    const values = this.metrics.get(name) || [];
    if (values.length === 0) return null;
    
    return {
      count: values.length,
      average: this.getAverageMetric(name),
      min: Math.min(...values),
      max: Math.max(...values),
      median: values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
    };
  }
  
  static clearMetrics() {
    this.metrics.clear();
  }
  
  static getAllMetrics() {
    const summary: { [key: string]: any } = {};
    for (const [name] of this.metrics) {
      summary[name] = this.getMetricSummary(name);
    }
    return summary;
  }
}

// Export for global use
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeWithinGasLimit(gasLimit: number): R;
      toBeWithinTimeLimit(timeLimit: number): R;
    }
  }
}

export { TEST_CONFIG, TestUtils, MockDataGenerator, PerformanceMonitor };