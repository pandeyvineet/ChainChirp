import { check, sleep } from 'k6';
import http from 'k6/http';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const contentAggregationTime = new Trend('content_aggregation_time');
const bridgeOperationTime = new Trend('bridge_operation_time');

// Load testing configuration
export const options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 200 }, // Ramp up to 200 users
    { duration: '5m', target: 200 }, // Stay at 200 users
    { duration: '2m', target: 500 }, // Ramp up to 500 users
    { duration: '10m', target: 500 }, // Stay at 500 users
    { duration: '2m', target: 0 }, // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% of requests under 2s
    http_req_failed: ['rate<0.1'], // Error rate under 10%
    errors: ['rate<0.1'],
    response_time: ['p(95)<1500'],
    content_aggregation_time: ['p(95)<3000'],
    bridge_operation_time: ['p(95)<30000'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const API_URL = __ENV.API_URL || 'http://localhost:8000';

export default function () {
  // Test content aggregation under load
  testContentAggregation();
  
  // Test post creation under load
  testPostCreation();
  
  // Test engagement interactions
  testEngagementInteractions();
  
  // Test staking operations
  testStakingOperations();
  
  // Test marketplace operations
  testMarketplaceOperations();
  
  // Test bridge operations
  testBridgeOperations();
  
  sleep(1);
}

function testContentAggregation() {
  const startTime = Date.now();
  
  const response = http.get(`${API_URL}/api/content/aggregated`, {
    headers: {
      'Content-Type': 'application/json',
    },
  });
  
  const duration = Date.now() - startTime;
  contentAggregationTime.add(duration);
  
  const success = check(response, {
    'content aggregation status is 200': (r) => r.status === 200,
    'content aggregation response time < 3s': (r) => r.timings.duration < 3000,
    'content aggregation returns posts': (r) => {
      try {
        const data = JSON.parse(r.body as string);
        return Array.isArray(data.posts) && data.posts.length > 0;
      } catch {
        return false;
      }
    },
  });
  
  if (!success) {
    errorRate.add(1);
  }
}

function testPostCreation() {
  const postData = {
    content: `Load test post ${Math.random()}`,
    postType: 'TEXT',
    mintAsNFT: Math.random() > 0.5,
  };
  
  const response = http.post(`${API_URL}/api/posts`, JSON.stringify(postData), {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${generateMockToken()}`,
    },
  });
  
  const success = check(response, {
    'post creation status is 201': (r) => r.status === 201,
    'post creation response time < 2s': (r) => r.timings.duration < 2000,
    'post creation returns post ID': (r) => {
      try {
        const data = JSON.parse(r.body as string);
        return data.postId !== undefined;
      } catch {
        return false;
      }
    },
  });
  
  if (!success) {
    errorRate.add(1);
  }
}

function testEngagementInteractions() {
  const postId = Math.floor(Math.random() * 1000) + 1;
  const engagementType = ['like', 'share', 'comment'][Math.floor(Math.random() * 3)];
  
  const response = http.post(`${API_URL}/api/posts/${postId}/engage`, 
    JSON.stringify({ type: engagementType }), {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${generateMockToken()}`,
    },
  });
  
  check(response, {
    'engagement status is 200': (r) => r.status === 200,
    'engagement response time < 1s': (r) => r.timings.duration < 1000,
  });
}

function testStakingOperations() {
  const stakingData = {
    poolId: Math.floor(Math.random() * 5),
    amount: Math.floor(Math.random() * 1000) + 100,
  };
  
  const response = http.post(`${API_URL}/api/staking/stake`, 
    JSON.stringify(stakingData), {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${generateMockToken()}`,
    },
  });
  
  check(response, {
    'staking status is 200': (r) => r.status === 200,
    'staking response time < 2s': (r) => r.timings.duration < 2000,
  });
}

function testMarketplaceOperations() {
  // Test marketplace browsing
  const response = http.get(`${API_URL}/api/marketplace/listings?page=1&limit=20`);
  
  check(response, {
    'marketplace status is 200': (r) => r.status === 200,
    'marketplace response time < 1.5s': (r) => r.timings.duration < 1500,
    'marketplace returns listings': (r) => {
      try {
        const data = JSON.parse(r.body as string);
        return Array.isArray(data.listings);
      } catch {
        return false;
      }
    },
  });
}

function testBridgeOperations() {
  const startTime = Date.now();
  
  const bridgeData = {
    fromChain: 'polygon',
    toChain: 'ethereum',
    amount: '100',
    tokenAddress: '0x...',
  };
  
  const response = http.post(`${API_URL}/api/bridge/estimate`, 
    JSON.stringify(bridgeData), {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${generateMockToken()}`,
    },
  });
  
  const duration = Date.now() - startTime;
  bridgeOperationTime.add(duration);
  
  check(response, {
    'bridge estimate status is 200': (r) => r.status === 200,
    'bridge estimate response time < 5s': (r) => r.timings.duration < 5000,
  });
}

function generateMockToken(): string {
  return `mock-token-${Math.random().toString(36).substr(2, 9)}`;
}

// Spike testing configuration
export const spikeOptions = {
  stages: [
    { duration: '10s', target: 100 },
    { duration: '1m', target: 100 },
    { duration: '10s', target: 1400 }, // Spike to 1400 users
    { duration: '3m', target: 1400 },
    { duration: '10s', target: 100 },
    { duration: '3m', target: 100 },
    { duration: '10s', target: 0 },
  ],
};

// Stress testing configuration
export const stressOptions = {
  stages: [
    { duration: '2m', target: 100 },
    { duration: '5m', target: 100 },
    { duration: '2m', target: 200 },
    { duration: '5m', target: 200 },
    { duration: '2m', target: 300 },
    { duration: '5m', target: 300 },
    { duration: '2m', target: 400 },
    { duration: '5m', target: 400 },
    { duration: '10m', target: 0 },
  ],
};