// Test setup file for monitoring system tests

// Mock crypto module for Node.js environments that don't have it
if (typeof global !== 'undefined' && !global.crypto) {
  const crypto = require('crypto');
  (global as any).crypto = {
    createHash: crypto.createHash.bind(crypto)
  };
}

// Suppress console logs during tests unless explicitly needed
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

beforeEach(() => {
  // Only suppress logs if not in verbose mode
  if (!process.env['VERBOSE_TESTS']) {
    console.log = jest.fn();
    console.error = jest.fn();
    console.warn = jest.fn();
  }
});

afterEach(() => {
  // Restore console methods
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
});

// Export test utilities for use in tests
export const testUtils = {
  createMockSystemMetrics: () => ({
    timestamp: new Date(),
    cpuUsage: Math.random() * 100,
    memoryUsage: Math.random() * 100,
    diskUsage: Math.random() * 100,
    networkLatency: Math.random() * 1000,
    activeConnections: Math.floor(Math.random() * 1000),
    errorRate: Math.random() * 10,
    responseTime: Math.random() * 2000
  }),

  createMockChainMetrics: (chainId: number) => ({
    chainId,
    chainName: `Chain ${chainId}`,
    blockHeight: Math.floor(Math.random() * 1000000),
    gasPrice: (Math.random() * 100).toFixed(2),
    isHealthy: Math.random() > 0.1,
    lastBlockTime: new Date(Date.now() - Math.random() * 60000),
    rpcLatency: Math.random() * 5000,
    transactionCount: Math.floor(Math.random() * 10000),
    failedTransactions: Math.floor(Math.random() * 100)
  }),

  createMockPlatformMetrics: () => ({
    timestamp: new Date(),
    dailyActiveUsers: Math.floor(Math.random() * 10000),
    monthlyActiveUsers: Math.floor(Math.random() * 50000),
    totalPosts: Math.floor(Math.random() * 1000000),
    totalEngagements: Math.floor(Math.random() * 5000000),
    totalTokensDistributed: (Math.random() * 1000000).toFixed(2),
    totalNFTsMinted: Math.floor(Math.random() * 100000),
    totalStaked: (Math.random() * 500000).toFixed(2),
    bridgeVolume: (Math.random() * 100000).toFixed(2),
    marketplaceVolume: (Math.random() * 50000).toFixed(2)
  }),

  createMockUserEngagement: (userId: string) => ({
    userId,
    sessionDuration: Math.floor(Math.random() * 3600),
    postsCreated: Math.floor(Math.random() * 10),
    engagements: Math.floor(Math.random() * 50),
    tokensEarned: (Math.random() * 1000).toFixed(2),
    nftsMinted: Math.floor(Math.random() * 5),
    stakingActivity: Math.floor(Math.random() * 10),
    bridgeTransactions: Math.floor(Math.random() * 5),
    marketplaceActivity: Math.floor(Math.random() * 3)
  }),

  createMockError: () => ({
    errorType: 'TestError',
    errorMessage: 'Test error message',
    stackTrace: 'Error stack trace',
    severity: ['low', 'medium', 'high', 'critical'][Math.floor(Math.random() * 4)] as any,
    resolved: Math.random() > 0.5,
    userId: Math.random() > 0.5 ? `user${Math.floor(Math.random() * 1000)}` : undefined,
    chainId: Math.random() > 0.5 ? Math.floor(Math.random() * 1000) : undefined
  }),

  createMockPerformance: () => ({
    endpoint: `/api/test${Math.floor(Math.random() * 10)}`,
    method: ['GET', 'POST', 'PUT', 'DELETE'][Math.floor(Math.random() * 4)],
    responseTime: Math.random() * 2000,
    statusCode: [200, 201, 400, 404, 500][Math.floor(Math.random() * 5)],
    userAgent: 'test-agent',
    chainId: Math.random() > 0.5 ? Math.floor(Math.random() * 1000) : undefined,
    gasUsed: Math.random() > 0.5 ? (Math.random() * 100000).toFixed(0) : undefined,
    transactionHash: Math.random() > 0.5 ? `0x${Math.random().toString(16).substr(2, 64)}` : undefined
  }),

  wait: (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
};