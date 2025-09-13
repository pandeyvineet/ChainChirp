import express from 'express';
import { OnboardingController } from '../controllers/OnboardingController';
import { authMiddleware } from '../middleware/auth';

const router = express.Router();
const onboardingController = new OnboardingController();

// Initialize onboarding for a new user
router.post('/initialize', authMiddleware, onboardingController.initializeOnboarding);

// Get user's onboarding progress
router.get('/progress/:userId', authMiddleware, onboardingController.getProgress);

// Get all onboarding steps
router.get('/steps', onboardingController.getOnboardingSteps);

// Complete a specific step
router.post('/complete-step', authMiddleware, onboardingController.completeStep);

// Get contextual help
router.get('/help/:userId', authMiddleware, onboardingController.getContextualHelp);

// Get user guidance
router.get('/guidance/:userId', authMiddleware, onboardingController.getUserGuidance);

// Complete tutorial module
router.post('/tutorial/complete', authMiddleware, onboardingController.completeTutorialModule);

// Submit quiz
router.post('/quiz/submit', authMiddleware, onboardingController.submitQuiz);

// Submit feedback
router.post('/feedback', authMiddleware, onboardingController.submitFeedback);

// Get analytics (admin only)
router.get('/analytics', authMiddleware, onboardingController.getAnalytics);

// Track step completion for analytics
router.post('/analytics/step-completion', authMiddleware, onboardingController.trackStepCompletion);

export { router as onboardingRouter };