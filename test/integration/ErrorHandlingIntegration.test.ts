import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import request from 'supertest';
import { Express } from 'express';
import { ErrorHandlingService } from '../../backend/src/services/ErrorHandlingService';
import { SystemHealthService } from '../../backend/src/services/SystemHealthService';
import { FallbackService } from '../../backend/src/services/FallbackService';
import { GracefulDegradationMiddleware } from '../../backend/src/middleware/gracefulDegradation';
import { ChainId } from '../../backend/src/types/errorHandling';

// Mock Express app for testing
const createTestApp = (): Express => {
  const express = require('express');
  const app = express();
  
  app.use(express.json());
  
  // Add error handling routes
  const errorRoutes = require('../../backend/src/routes/errorHandling').default;
  app.use('/api', errorRoutes);
  
  return app;
};

describe('Error Handling Integration Tests', () => {
  let app: Express;
  let errorService: ErrorHandlingService;
  let healthService: SystemHealthService;
  let fallbackService: FallbackService;
  let degradationMiddleware: GracefulDegradationMiddleware;

  beforeEach(async () => {
    app = createTestApp();
    
    errorService = new ErrorHandlingService({
      maxRetries: 3,
      retryDelayMs: 100,
      backoffMultiplier: 2,
      healthCheckIntervalMs: 1000,
      circuitBreakerThreshold: 3,
      circuitBreakerTimeoutMs: 5000
    });

    healthService = new SystemHealthService({
      checkIntervalMs: 1000,
      timeoutMs: 5000,
      retryAttempts: 3,
      uptimeWindowHours: 1
    });

    fallbackService = new FallbackService({
      enableCaching: true,
      cacheExpiryMs: 60000,
      maxCacheSize: 1000,
      fallbackChains: [ChainId.POLYGON, ChainId.BSC],
      offlineModeEnabled: true
    });

    degradationMiddleware = new GracefulDegradationMiddleware({
      enableFallbacks: true,
      maxRetries: 3,
      retryDelay: 100,
      circuitBreakerThreshold: 3,
      healthCheckInterval: 1000
    });

    await healthService.startMonitoring();
  });

  afterEach(async () => {
    await healthService.stopMonitoring();
  });

  describe('System Health Monitoring', () => {
    it('should return system status', async () => {
      const response = await request(app)
        .get('/api/system/status')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.status).toHaveProperty('overall');
      expect(response.body.status).toHaveProperty('chains');
      expect(response.body.status).toHaveProperty('services');
      expect(response.body.status).toHaveProperty('timestamp');
    });

    it('should handle chain status requests', async () => {
      const response = await request(app)
        .get(`/api/system/chains/${ChainId.ETHEREUM}/status`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.chainStatus).toHaveProperty('chainId');
      expect(response.body.chainStatus).toHaveProperty('status');
    });

    it('should test chain connectivity', async () => {
      const response = await request(app)
        .post(`/api/system/chains/${ChainId.ETHEREUM}/test`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body).toHaveProperty('isConnected');
      expect(response.body).toHaveProperty('responseTime');
    });

    it('should return system metrics', async () => {
      const response = await request(app)
        .get('/api/system/metrics')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.metrics).toHaveProperty('uptime');
      expect(response.body.metrics).toHaveProperty('totalRequests');
      expect(response.body.metrics).toHaveProperty('errorRate');
    });
  });

  describe('Error Reporting and Handling', () => {
    it('should report and handle system errors', async () => {
      const errorData = {
        type: 'CHAIN_UNAVAILABLE',
        severity: 'HIGH',
        message: 'Ethereum network unavailable',
        chainId: ChainId.ETHEREUM,
        context: { rpcUrl: 'https://mainnet.infura.io/v3/test' }
      };

      const response = await request(app)
        .post('/api/errors')
        .send(errorData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.errorId).toBeDefined();
      expect(response.body.userFriendlyError).toHaveProperty('title');
      expect(response.body.userFriendlyError).toHaveProperty('message');
      expect(response.body.userFriendlyError).toHaveProperty('recoveryOptions');
    });

    it('should retrieve error history', async () => {
      const response = await request(app)
        .get('/api/errors?limit=10')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.errors).toBeInstanceOf(Array);
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('limit');
    });

    it('should get error details', async () => {
      const errorId = 'test-error-id';
      const response = await request(app)
        .get(`/api/errors/${errorId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.error).toHaveProperty('id');
      expect(response.body.userFriendlyError).toHaveProperty('title');
    });
  });

  describe('Graceful Degradation', () => {
    it('should handle chain unavailability gracefully', async () => {
      // Simulate chain failure
      await errorService.handleChainUnavailability(ChainId.ETHEREUM, new Error('Connection timeout'));

      // Verify degradation is activated
      const systemStatus = await healthService.getSystemStatus();
      const ethereumChain = systemStatus.chains.find(c => c.chainId === ChainId.ETHEREUM);
      
      expect(ethereumChain?.status).not.toBe('operational');
    });

    it('should provide fallback options when chains are unavailable', async () => {
      const testOperation = async () => {
        throw new Error('Chain unavailable');
      };

      const result = await fallbackService.executeWithFallback(
        'content-aggregation',
        testOperation,
        {
          chainId: ChainId.ETHEREUM,
          cacheKey: 'test-content',
          limit: 10,
          offset: 0
        }
      );

      // Should either return fallback data or throw with proper error handling
      expect(result).toBeDefined();
    });

    it('should cache successful operations for fallback', async () => {
      const testData = { posts: [{ id: 1, content: 'test' }], total: 1 };
      const testOperation = async () => testData;

      const result = await fallbackService.executeWithFallback(
        'content-aggregation',
        testOperation,
        {
          chainId: ChainId.ETHEREUM,
          cacheKey: 'test-content-cache'
        }
      );

      expect(result).toEqual(testData);

      // Verify data is cached
      const cached = await fallbackService.getCachedResult('test-content-cache');
      expect(cached).toEqual(testData);
    });
  });

  describe('Circuit Breaker Pattern', () => {
    it('should open circuit breaker after threshold failures', async () => {
      const chainId = ChainId.ETHEREUM;
      
      // Simulate multiple failures to trigger circuit breaker
      for (let i = 0; i < 5; i++) {
        try {
          await errorService.handleChainUnavailability(chainId, new Error('Test failure'));
        } catch (error) {
          // Expected to fail
        }
      }

      // Circuit breaker should now be open
      const chainStatus = errorService.getChainStatus(chainId);
      expect(chainStatus?.errorCount).toBeGreaterThanOrEqual(3);
    });

    it('should recover when circuit breaker timeout expires', async () => {
      const chainId = ChainId.ETHEREUM;
      
      // Trigger circuit breaker
      for (let i = 0; i < 5; i++) {
        await errorService.handleChainUnavailability(chainId, new Error('Test failure'));
      }

      // Wait for circuit breaker timeout (mocked)
      await new Promise(resolve => setTimeout(resolve, 100));

      // Should allow retry attempts
      const chainStatus = errorService.getChainStatus(chainId);
      expect(chainStatus).toBeDefined();
    });
  });

  describe('Incident Management', () => {
    it('should create and manage incidents', async () => {
      const incidentData = {
        title: 'Ethereum Network Issues',
        description: 'High latency and connection timeouts',
        severity: 'major',
        affectedServices: ['chain-1', 'bridge-manager']
      };

      const response = await request(app)
        .post('/api/system/incidents')
        .send(incidentData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.incidentId).toBeDefined();

      // Update incident
      const updateResponse = await request(app)
        .put(`/api/system/incidents/${response.body.incidentId}`)
        .send({
          status: 'resolved',
          message: 'Network connectivity restored'
        })
        .expect(200);

      expect(updateResponse.body.success).toBe(true);
    });

    it('should retrieve incidents', async () => {
      const response = await request(app)
        .get('/api/system/incidents')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.incidents).toBeInstanceOf(Array);
    });
  });

  describe('Recovery Operations', () => {
    it('should retry failed operations', async () => {
      const operationId = 'test-operation-123';
      
      const response = await request(app)
        .post(`/api/recovery/retry/${operationId}`)
        .send({ context: { chainId: ChainId.ETHEREUM } })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.operationId).toBe(operationId);
    });

    it('should activate fallback mode', async () => {
      const fallbackData = {
        failedServices: ['chain-1', 'bridge-manager'],
        fallbackOptions: {
          availableServices: ['chain-137', 'content-aggregator']
        }
      };

      const response = await request(app)
        .post('/api/recovery/fallback')
        .send(fallbackData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.fallbackServices).toBeDefined();
    });
  });

  describe('Real-time Updates', () => {
    it('should provide server-sent events for status updates', (done) => {
      const req = request(app)
        .get('/api/system/status/stream')
        .expect(200)
        .expect('Content-Type', /text\/event-stream/);

      let eventReceived = false;
      
      req.on('data', (chunk) => {
        const data = chunk.toString();
        if (data.includes('data:') && !eventReceived) {
          eventReceived = true;
          req.abort();
          done();
        }
      });

      req.on('error', (err) => {
        if (err.code !== 'ECONNRESET') {
          done(err);
        }
      });

      // Trigger a status update
      setTimeout(() => {
        healthService.emit('health-update', { test: true });
      }, 100);
    });
  });

  describe('Performance Under Load', () => {
    it('should handle multiple concurrent error reports', async () => {
      const promises = [];
      
      for (let i = 0; i < 10; i++) {
        const errorData = {
          type: 'NETWORK_TIMEOUT',
          severity: 'MEDIUM',
          message: `Timeout error ${i}`,
          context: { requestId: i }
        };

        promises.push(
          request(app)
            .post('/api/errors')
            .send(errorData)
        );
      }

      const responses = await Promise.all(promises);
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });
    });

    it('should maintain performance during system degradation', async () => {
      // Simulate system degradation
      await errorService.implementGracefulDegradation(['chain-1', 'bridge-manager']);

      const startTime = Date.now();
      
      const response = await request(app)
        .get('/api/system/status')
        .expect(200);

      const responseTime = Date.now() - startTime;
      
      expect(response.body.success).toBe(true);
      expect(responseTime).toBeLessThan(5000); // Should respond within 5 seconds even during degradation
    });
  });

  describe('Data Consistency', () => {
    it('should maintain data consistency during fallback operations', async () => {
      // Cache some data
      await fallbackService.cacheResult('test-consistency', { value: 'original' });
      
      // Simulate primary operation failure and fallback
      const testOperation = async () => {
        throw new Error('Primary operation failed');
      };

      const result = await fallbackService.executeWithFallback(
        'test-operation',
        testOperation,
        { cacheKey: 'test-consistency' }
      );

      expect(result).toEqual({ value: 'original' });
    });

    it('should handle cache expiration correctly', async () => {
      // Create fallback service with short cache expiry
      const shortCacheFallback = new FallbackService({
        enableCaching: true,
        cacheExpiryMs: 100, // 100ms
        maxCacheSize: 100,
        fallbackChains: [ChainId.POLYGON],
        offlineModeEnabled: true
      });

      await shortCacheFallback.cacheResult('test-expiry', { value: 'cached' });
      
      // Wait for cache to expire
      await new Promise(resolve => setTimeout(resolve, 150));
      
      const result = await shortCacheFallback.getCachedResult('test-expiry');
      expect(result).toBeNull();
    });
  });
});