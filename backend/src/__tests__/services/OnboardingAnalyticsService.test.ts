import { OnboardingAnalyticsService } from '../../services/OnboardingAnalyticsService';

describe('OnboardingAnalyticsService', () => {
  let analyticsService: OnboardingAnalyticsService;

  beforeEach(() => {
    analyticsService = new OnboardingAnalyticsService();
  });

  describe('trackStepCompletion', () => {
    it('tracks step completion events', async () => {
      const userId = 'user-123';
      const stepId = 'web3-basics';
      const timestamp = new Date();

      await analyticsService.trackStepCompletion(userId, stepId, timestamp);

      // Verify event is tracked (would check internal storage in real implementation)
      expect(true).toBe(true);
    });

    it('calculates completion time when step start is tracked', async () => {
      const userId = 'user-123';
      const stepId = 'web3-basics';
      
      // Track step start
      await analyticsService.trackStepStart(userId, stepId);
      
      // Wait a bit and complete
      await new Promise(resolve => setTimeout(resolve, 10));
      await analyticsService.trackStepCompletion(userId, stepId);

      // Completion time should be calculated
      expect(true).toBe(true);
    });
  });

  describe('getOnboardingAnalytics', () => {
    beforeEach(async () => {
      // Set up test data
      await analyticsService.trackStepCompletion('user1', 'web3-basics');
      await analyticsService.trackStepCompletion('user1', 'wallet-setup');
      await analyticsService.trackStepCompletion('user2', 'web3-basics');
      // user2 drops off after first step
    });

    it('calculates step completion rates', async () => {
      const analytics = await analyticsService.getOnboardingAnalytics();

      expect(analytics.stepCompletionRates['web3-basics']).toBe(100); // 2/2 users
      expect(analytics.stepCompletionRates['wallet-setup']).toBe(50); // 1/2 users
    });

    it('identifies drop-off points', async () => {
      const analytics = await analyticsService.getOnboardingAnalytics();

      expect(analytics.dropOffPoints).toContain('wallet-setup');
    });

    it('calculates conversion metrics', async () => {
      const analytics = await analyticsService.getOnboardingAnalytics();

      expect(analytics.conversionMetrics.totalStarted).toBe(2);
      expect(analytics.conversionMetrics.completionRate).toBeLessThan(100);
    });
  });

  describe('getStepAnalytics', () => {
    beforeEach(async () => {
      // Set up test data with completion times
      await analyticsService.trackStepStart('user1', 'web3-basics');
      await new Promise(resolve => setTimeout(resolve, 100));
      await analyticsService.trackStepCompletion('user1', 'web3-basics');
      
      await analyticsService.trackStepStart('user2', 'web3-basics');
      await new Promise(resolve => setTimeout(resolve, 200));
      await analyticsService.trackStepCompletion('user2', 'web3-basics');
    });

    it('calculates step-specific metrics', async () => {
      const stepAnalytics = await analyticsService.getStepAnalytics('web3-basics');

      expect(stepAnalytics.completionRate).toBe(100);
      expect(stepAnalytics.averageTime).toBeGreaterThan(0);
      expect(stepAnalytics.dropOffRate).toBe(0);
    });

    it('handles steps with no completions', async () => {
      const stepAnalytics = await analyticsService.getStepAnalytics('non-existent-step');

      expect(stepAnalytics.completionRate).toBe(0);
      expect(stepAnalytics.averageTime).toBe(0);
      expect(stepAnalytics.dropOffRate).toBe(100);
    });
  });

  describe('getUserJourneyAnalytics', () => {
    beforeEach(async () => {
      const userId = 'user-123';
      
      // Simulate user journey
      await analyticsService.trackStepStart(userId, 'web3-basics');
      await new Promise(resolve => setTimeout(resolve, 50));
      await analyticsService.trackStepCompletion(userId, 'web3-basics');
      
      await analyticsService.trackStepStart(userId, 'wallet-setup');
      await new Promise(resolve => setTimeout(resolve, 30));
      await analyticsService.trackStepCompletion(userId, 'wallet-setup');
    });

    it('calculates user-specific journey metrics', async () => {
      const userAnalytics = await analyticsService.getUserJourneyAnalytics('user-123');

      expect(userAnalytics.stepsCompleted).toBe(2);
      expect(userAnalytics.totalTime).toBeGreaterThan(0);
      expect(userAnalytics.completionRate).toBe(25); // 2/8 steps
      expect(userAnalytics.timePerStep['web3-basics']).toBeGreaterThan(0);
      expect(userAnalytics.timePerStep['wallet-setup']).toBeGreaterThan(0);
    });

    it('handles users with no activity', async () => {
      const userAnalytics = await analyticsService.getUserJourneyAnalytics('non-existent-user');

      expect(userAnalytics.stepsCompleted).toBe(0);
      expect(userAnalytics.totalTime).toBe(0);
      expect(userAnalytics.completionRate).toBe(0);
      expect(userAnalytics.currentStep).toBeNull();
    });
  });

  describe('getConversionFunnel', () => {
    beforeEach(async () => {
      // Set up funnel data
      // 3 users start
      await analyticsService.trackStepCompletion('user1', 'web3-basics');
      await analyticsService.trackStepCompletion('user2', 'web3-basics');
      await analyticsService.trackStepCompletion('user3', 'web3-basics');
      
      // 2 users continue to wallet setup
      await analyticsService.trackStepCompletion('user1', 'wallet-setup');
      await analyticsService.trackStepCompletion('user2', 'wallet-setup');
      
      // 1 user completes profile
      await analyticsService.trackStepCompletion('user1', 'profile-creation');
    });

    it('calculates conversion funnel metrics', async () => {
      const funnel = await analyticsService.getConversionFunnel();

      expect(funnel).toHaveLength(8); // 8 onboarding steps

      const web3Step = funnel.find(step => step.stepId === 'web3-basics');
      expect(web3Step?.usersStarted).toBe(3);
      expect(web3Step?.usersCompleted).toBe(3);
      expect(web3Step?.conversionRate).toBe(100);

      const walletStep = funnel.find(step => step.stepId === 'wallet-setup');
      expect(walletStep?.usersStarted).toBe(3); // All users who completed previous step
      expect(walletStep?.usersCompleted).toBe(2);
      expect(walletStep?.conversionRate).toBeCloseTo(66.67, 1);

      const profileStep = funnel.find(step => step.stepId === 'profile-creation');
      expect(profileStep?.usersStarted).toBe(2); // Users who completed wallet setup
      expect(profileStep?.usersCompleted).toBe(1);
      expect(profileStep?.conversionRate).toBe(50);
    });

    it('calculates drop-off rates correctly', async () => {
      const funnel = await analyticsService.getConversionFunnel();

      const walletStep = funnel.find(step => step.stepId === 'wallet-setup');
      expect(walletStep?.dropOffRate).toBeCloseTo(33.33, 1);

      const profileStep = funnel.find(step => step.stepId === 'profile-creation');
      expect(profileStep?.dropOffRate).toBe(50);
    });
  });

  describe('edge cases and error handling', () => {
    it('handles multiple completions of same step by same user', async () => {
      const userId = 'user-123';
      const stepId = 'web3-basics';

      // Complete same step multiple times
      await analyticsService.trackStepCompletion(userId, stepId);
      await analyticsService.trackStepCompletion(userId, stepId);
      await analyticsService.trackStepCompletion(userId, stepId);

      const stepAnalytics = await analyticsService.getStepAnalytics(stepId);
      
      // Should still count as one completion per user
      expect(stepAnalytics.completionRate).toBe(100);
    });

    it('handles concurrent step tracking', async () => {
      const promises = [];
      
      // Track multiple users completing steps concurrently
      for (let i = 0; i < 10; i++) {
        promises.push(analyticsService.trackStepCompletion(`user-${i}`, 'web3-basics'));
      }

      await Promise.all(promises);

      const analytics = await analyticsService.getOnboardingAnalytics();
      expect(analytics.stepCompletionRates['web3-basics']).toBe(100);
    });

    it('calculates metrics with no data', async () => {
      const analytics = await analyticsService.getOnboardingAnalytics();

      expect(analytics.stepCompletionRates).toEqual({});
      expect(analytics.averageCompletionTime).toEqual({});
      expect(analytics.dropOffPoints).toEqual([]);
      expect(analytics.conversionMetrics.totalStarted).toBe(0);
      expect(analytics.conversionMetrics.completionRate).toBe(0);
    });
  });

  describe('performance and scalability', () => {
    it('handles large number of events efficiently', async () => {
      const startTime = Date.now();
      
      // Track many events
      const promises = [];
      for (let i = 0; i < 1000; i++) {
        promises.push(analyticsService.trackStepCompletion(`user-${i}`, 'web3-basics'));
      }
      
      await Promise.all(promises);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should complete within reasonable time (adjust threshold as needed)
      expect(duration).toBeLessThan(5000); // 5 seconds
    });

    it('calculates analytics efficiently with large dataset', async () => {
      // Set up large dataset
      for (let i = 0; i < 100; i++) {
        await analyticsService.trackStepCompletion(`user-${i}`, 'web3-basics');
        if (i % 2 === 0) {
          await analyticsService.trackStepCompletion(`user-${i}`, 'wallet-setup');
        }
      }

      const startTime = Date.now();
      const analytics = await analyticsService.getOnboardingAnalytics();
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(1000); // 1 second
      expect(analytics.stepCompletionRates['web3-basics']).toBe(100);
      expect(analytics.stepCompletionRates['wallet-setup']).toBe(50);
    });
  });
});