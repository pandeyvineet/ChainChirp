import {
  OnboardingAnalytics,
  OnboardingFeedback,
  ConversionMetrics
} from '../types/onboarding';

interface StepCompletionEvent {
  userId: string;
  stepId: string;
  timestamp: Date;
  completionTime?: number;
}

export class OnboardingAnalyticsService {
  private completionEvents: StepCompletionEvent[] = [];
  private userStartTimes = new Map<string, Date>();
  private stepStartTimes = new Map<string, Map<string, Date>>();

  async trackStepCompletion(userId: string, stepId: string, timestamp?: Date): Promise<void> {
    const completionTime = timestamp || new Date();
    
    // Calculate step completion time
    let stepDuration: number | undefined;
    if (this.stepStartTimes.has(userId)) {
      const userStepTimes = this.stepStartTimes.get(userId)!;
      const stepStartTime = userStepTimes.get(stepId);
      if (stepStartTime) {
        stepDuration = completionTime.getTime() - stepStartTime.getTime();
      }
    }

    // Record completion event
    this.completionEvents.push({
      userId,
      stepId,
      timestamp: completionTime,
      completionTime: stepDuration
    });

    // Track user start time if first step
    if (!this.userStartTimes.has(userId)) {
      this.userStartTimes.set(userId, completionTime);
    }
  }

  async trackStepStart(userId: string, stepId: string): Promise<void> {
    if (!this.stepStartTimes.has(userId)) {
      this.stepStartTimes.set(userId, new Map());
    }
    
    this.stepStartTimes.get(userId)!.set(stepId, new Date());
  }

  async getOnboardingAnalytics(): Promise<OnboardingAnalytics> {
    const stepCompletionRates = this.calculateStepCompletionRates();
    const averageCompletionTime = this.calculateAverageCompletionTimes();
    const dropOffPoints = this.identifyDropOffPoints();
    const conversionMetrics = this.calculateConversionMetrics();

    return {
      stepCompletionRates,
      averageCompletionTime,
      dropOffPoints,
      userFeedback: [], // Would be populated from feedback storage
      conversionMetrics
    };
  }

  async getStepAnalytics(stepId: string): Promise<{
    completionRate: number;
    averageTime: number;
    dropOffRate: number;
    userFeedback: OnboardingFeedback[];
  }> {
    const stepEvents = this.completionEvents.filter(event => event.stepId === stepId);
    const totalUsers = new Set(this.completionEvents.map(e => e.userId)).size;
    const completedUsers = new Set(stepEvents.map(e => e.userId)).size;
    
    const completionRate = totalUsers > 0 ? (completedUsers / totalUsers) * 100 : 0;
    
    const completionTimes = stepEvents
      .map(e => e.completionTime)
      .filter(time => time !== undefined) as number[];
    
    const averageTime = completionTimes.length > 0 
      ? completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length
      : 0;

    const dropOffRate = 100 - completionRate;

    return {
      completionRate,
      averageTime: averageTime / 1000, // Convert to seconds
      dropOffRate,
      userFeedback: [] // Would fetch from feedback storage
    };
  }

  async getUserJourneyAnalytics(userId: string): Promise<{
    totalTime: number;
    stepsCompleted: number;
    currentStep: string | null;
    completionRate: number;
    timePerStep: Record<string, number>;
  }> {
    const userEvents = this.completionEvents.filter(event => event.userId === userId);
    const startTime = this.userStartTimes.get(userId);
    
    if (!startTime || userEvents.length === 0) {
      return {
        totalTime: 0,
        stepsCompleted: 0,
        currentStep: null,
        completionRate: 0,
        timePerStep: {}
      };
    }

    const lastEvent = userEvents[userEvents.length - 1];
    const totalTime = lastEvent.timestamp.getTime() - startTime.getTime();
    
    const timePerStep: Record<string, number> = {};
    userEvents.forEach(event => {
      if (event.completionTime) {
        timePerStep[event.stepId] = event.completionTime / 1000; // Convert to seconds
      }
    });

    // Assuming 8 total steps for completion rate calculation
    const totalSteps = 8;
    const completionRate = (userEvents.length / totalSteps) * 100;

    return {
      totalTime: totalTime / 1000, // Convert to seconds
      stepsCompleted: userEvents.length,
      currentStep: this.getCurrentStep(userId),
      completionRate,
      timePerStep
    };
  }

  async getConversionFunnel(): Promise<{
    stepId: string;
    stepName: string;
    usersStarted: number;
    usersCompleted: number;
    conversionRate: number;
    dropOffRate: number;
  }[]> {
    const steps = [
      { id: 'web3-basics', name: 'Web3 Basics' },
      { id: 'wallet-setup', name: 'Wallet Setup' },
      { id: 'profile-creation', name: 'Profile Creation' },
      { id: 'first-post', name: 'First Post' },
      { id: 'engagement', name: 'Engagement' },
      { id: 'staking-intro', name: 'Staking Intro' },
      { id: 'marketplace-intro', name: 'Marketplace Intro' },
      { id: 'cross-chain-intro', name: 'Cross-Chain Intro' }
    ];

    const totalUsers = new Set(this.completionEvents.map(e => e.userId)).size;
    
    return steps.map((step, index) => {
      const stepEvents = this.completionEvents.filter(e => e.stepId === step.id);
      const usersCompleted = new Set(stepEvents.map(e => e.userId)).size;
      
      // Users who started this step (completed previous step or is first step)
      let usersStarted = totalUsers;
      if (index > 0) {
        const previousStepEvents = this.completionEvents.filter(e => e.stepId === steps[index - 1].id);
        usersStarted = new Set(previousStepEvents.map(e => e.userId)).size;
      }

      const conversionRate = usersStarted > 0 ? (usersCompleted / usersStarted) * 100 : 0;
      const dropOffRate = 100 - conversionRate;

      return {
        stepId: step.id,
        stepName: step.name,
        usersStarted,
        usersCompleted,
        conversionRate,
        dropOffRate
      };
    });
  }

  private calculateStepCompletionRates(): Record<string, number> {
    const stepCounts = new Map<string, Set<string>>();
    const totalUsers = new Set<string>();

    this.completionEvents.forEach(event => {
      totalUsers.add(event.userId);
      
      if (!stepCounts.has(event.stepId)) {
        stepCounts.set(event.stepId, new Set());
      }
      stepCounts.get(event.stepId)!.add(event.userId);
    });

    const rates: Record<string, number> = {};
    stepCounts.forEach((users, stepId) => {
      rates[stepId] = totalUsers.size > 0 ? (users.size / totalUsers.size) * 100 : 0;
    });

    return rates;
  }

  private calculateAverageCompletionTimes(): Record<string, number> {
    const stepTimes = new Map<string, number[]>();

    this.completionEvents.forEach(event => {
      if (event.completionTime) {
        if (!stepTimes.has(event.stepId)) {
          stepTimes.set(event.stepId, []);
        }
        stepTimes.get(event.stepId)!.push(event.completionTime);
      }
    });

    const averages: Record<string, number> = {};
    stepTimes.forEach((times, stepId) => {
      if (times.length > 0) {
        const average = times.reduce((sum, time) => sum + time, 0) / times.length;
        averages[stepId] = average / 1000; // Convert to seconds
      }
    });

    return averages;
  }

  private identifyDropOffPoints(): string[] {
    const stepCompletionRates = this.calculateStepCompletionRates();
    const dropOffThreshold = 50; // 50% completion rate threshold
    
    return Object.entries(stepCompletionRates)
      .filter(([_, rate]) => rate < dropOffThreshold)
      .map(([stepId, _]) => stepId)
      .sort((a, b) => stepCompletionRates[a] - stepCompletionRates[b]);
  }

  private calculateConversionMetrics(): ConversionMetrics {
    const totalUsers = new Set(this.completionEvents.map(e => e.userId)).size;
    
    // Count users who completed all required steps
    const requiredSteps = ['web3-basics', 'wallet-setup', 'profile-creation', 'first-post', 'engagement'];
    const completedUsers = new Set<string>();
    
    const userCompletions = new Map<string, Set<string>>();
    this.completionEvents.forEach(event => {
      if (!userCompletions.has(event.userId)) {
        userCompletions.set(event.userId, new Set());
      }
      userCompletions.get(event.userId)!.add(event.stepId);
    });

    userCompletions.forEach((completedSteps, userId) => {
      const hasAllRequired = requiredSteps.every(step => completedSteps.has(step));
      if (hasAllRequired) {
        completedUsers.add(userId);
      }
    });

    const completionRate = totalUsers > 0 ? (completedUsers.size / totalUsers) * 100 : 0;

    // Calculate average completion time
    const completionTimes: number[] = [];
    completedUsers.forEach(userId => {
      const userEvents = this.completionEvents.filter(e => e.userId === userId);
      const startTime = this.userStartTimes.get(userId);
      if (startTime && userEvents.length > 0) {
        const lastEvent = userEvents[userEvents.length - 1];
        const totalTime = lastEvent.timestamp.getTime() - startTime.getTime();
        completionTimes.push(totalTime);
      }
    });

    const averageTimeToComplete = completionTimes.length > 0
      ? completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length / 1000
      : 0;

    return {
      totalStarted: totalUsers,
      totalCompleted: completedUsers.size,
      completionRate,
      averageTimeToComplete,
      retentionAfter7Days: 0, // Would need additional tracking
      retentionAfter30Days: 0 // Would need additional tracking
    };
  }

  private getCurrentStep(userId: string): string | null {
    const userEvents = this.completionEvents.filter(event => event.userId === userId);
    if (userEvents.length === 0) {
      return 'web3-basics'; // First step
    }

    const steps = ['web3-basics', 'wallet-setup', 'profile-creation', 'first-post', 'engagement', 'staking-intro', 'marketplace-intro', 'cross-chain-intro'];
    const completedSteps = new Set(userEvents.map(e => e.stepId));
    
    for (const step of steps) {
      if (!completedSteps.has(step)) {
        return step;
      }
    }

    return null; // All steps completed
  }
}