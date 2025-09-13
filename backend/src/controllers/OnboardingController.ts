import { Request, Response } from 'express';
import { OnboardingService } from '../services/OnboardingService';
import { OnboardingAnalyticsService } from '../services/OnboardingAnalyticsService';

export class OnboardingController {
  private onboardingService: OnboardingService;
  private analyticsService: OnboardingAnalyticsService;

  constructor() {
    this.onboardingService = new OnboardingService();
    this.analyticsService = new OnboardingAnalyticsService();
  }

  initializeOnboarding = async (req: Request, res: Response) => {
    try {
      const { userId } = req.body;
      
      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      const progress = await this.onboardingService.initializeOnboarding(userId);
      res.json(progress);
    } catch (error) {
      console.error('Error initializing onboarding:', error);
      res.status(500).json({ error: 'Failed to initialize onboarding' });
    }
  };

  getProgress = async (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      
      const progress = await this.onboardingService.getProgress(userId);
      if (!progress) {
        return res.status(404).json({ error: 'Onboarding progress not found' });
      }

      res.json(progress);
    } catch (error) {
      console.error('Error getting onboarding progress:', error);
      res.status(500).json({ error: 'Failed to get onboarding progress' });
    }
  };

  getOnboardingSteps = async (req: Request, res: Response) => {
    try {
      const steps = await this.onboardingService.getOnboardingSteps();
      res.json(steps);
    } catch (error) {
      console.error('Error getting onboarding steps:', error);
      res.status(500).json({ error: 'Failed to get onboarding steps' });
    }
  };

  completeStep = async (req: Request, res: Response) => {
    try {
      const { userId, stepId, validationData } = req.body;
      
      if (!userId || !stepId) {
        return res.status(400).json({ error: 'User ID and step ID are required' });
      }

      const progress = await this.onboardingService.completeStep(userId, stepId, validationData);
      
      // Track analytics
      await this.analyticsService.trackStepCompletion(userId, stepId);
      
      res.json(progress);
    } catch (error) {
      console.error('Error completing onboarding step:', error);
      res.status(500).json({ error: 'Failed to complete onboarding step' });
    }
  };

  getContextualHelp = async (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      const { context } = req.query;
      
      const help = await this.onboardingService.getContextualHelp(userId, context as string);
      res.json(help);
    } catch (error) {
      console.error('Error getting contextual help:', error);
      res.status(500).json({ error: 'Failed to get contextual help' });
    }
  };

  getUserGuidance = async (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      
      const guidance = await this.onboardingService.getUserGuidance(userId);
      res.json(guidance);
    } catch (error) {
      console.error('Error getting user guidance:', error);
      res.status(500).json({ error: 'Failed to get user guidance' });
    }
  };

  completeTutorialModule = async (req: Request, res: Response) => {
    try {
      const { userId, moduleId, score } = req.body;
      
      if (!userId || !moduleId) {
        return res.status(400).json({ error: 'User ID and module ID are required' });
      }

      await this.onboardingService.completeTutorialModule(userId, moduleId, score);
      res.json({ success: true });
    } catch (error) {
      console.error('Error completing tutorial module:', error);
      res.status(500).json({ error: 'Failed to complete tutorial module' });
    }
  };

  submitQuiz = async (req: Request, res: Response) => {
    try {
      const { userId, quizId, answers } = req.body;
      
      if (!userId || !quizId || !answers) {
        return res.status(400).json({ error: 'User ID, quiz ID, and answers are required' });
      }

      const result = await this.onboardingService.submitQuiz(userId, quizId, answers);
      res.json(result);
    } catch (error) {
      console.error('Error submitting quiz:', error);
      res.status(500).json({ error: 'Failed to submit quiz' });
    }
  };

  submitFeedback = async (req: Request, res: Response) => {
    try {
      const { userId, stepId, rating, comment, difficulty } = req.body;
      
      if (!userId || !stepId || rating === undefined) {
        return res.status(400).json({ error: 'User ID, step ID, and rating are required' });
      }

      await this.onboardingService.submitFeedback(userId, {
        stepId,
        rating,
        comment,
        difficulty,
        submittedAt: new Date()
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error submitting feedback:', error);
      res.status(500).json({ error: 'Failed to submit feedback' });
    }
  };

  getAnalytics = async (req: Request, res: Response) => {
    try {
      // TODO: Add admin role check
      const analytics = await this.analyticsService.getOnboardingAnalytics();
      res.json(analytics);
    } catch (error) {
      console.error('Error getting onboarding analytics:', error);
      res.status(500).json({ error: 'Failed to get onboarding analytics' });
    }
  };

  trackStepCompletion = async (req: Request, res: Response) => {
    try {
      const { stepId, userId, timestamp } = req.body;
      
      if (!stepId || !userId) {
        return res.status(400).json({ error: 'Step ID and user ID are required' });
      }

      await this.analyticsService.trackStepCompletion(userId, stepId, timestamp ? new Date(timestamp) : new Date());
      res.json({ success: true });
    } catch (error) {
      console.error('Error tracking step completion:', error);
      res.status(500).json({ error: 'Failed to track step completion' });
    }
  };
}