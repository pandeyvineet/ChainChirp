import { useState, useEffect, useCallback } from 'react';
import {
  OnboardingStep,
  OnboardingProgress,
  UserGuidance,
  ContextualHelp,
  OnboardingFeedback
} from '../types/onboarding';
import { onboardingService } from '../services/OnboardingService';

export interface UseOnboardingReturn {
  progress: OnboardingProgress | null;
  steps: OnboardingStep[];
  currentStep: OnboardingStep | null;
  guidance: UserGuidance | null;
  contextualHelp: ContextualHelp[];
  isLoading: boolean;
  error: string | null;
  
  // Actions
  initializeOnboarding: () => Promise<void>;
  completeStep: (stepId: string, validationData?: any) => Promise<void>;
  skipStep: (stepId: string) => Promise<void>;
  submitFeedback: (feedback: Omit<OnboardingFeedback, 'submittedAt'>) => Promise<void>;
  getHelp: (context: string) => Promise<void>;
  refreshProgress: () => Promise<void>;
}

export const useOnboarding = (userId?: string): UseOnboardingReturn => {
  const [progress, setProgress] = useState<OnboardingProgress | null>(null);
  const [steps, setSteps] = useState<OnboardingStep[]>([]);
  const [currentStep, setCurrentStep] = useState<OnboardingStep | null>(null);
  const [guidance, setGuidance] = useState<UserGuidance | null>(null);
  const [contextualHelp, setContextualHelp] = useState<ContextualHelp[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize onboarding for new user
  const initializeOnboarding = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    setError(null);

    try {
      const newProgress = await onboardingService.initializeOnboarding(userId);
      setProgress(newProgress);
      
      // Load steps and guidance
      await Promise.all([
        loadSteps(),
        loadGuidance()
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize onboarding');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  // Load onboarding steps
  const loadSteps = useCallback(async () => {
    try {
      const onboardingSteps = await onboardingService.getOnboardingSteps();
      setSteps(onboardingSteps);
    } catch (err) {
      console.error('Error loading onboarding steps:', err);
    }
  }, []);

  // Load user progress
  const loadProgress = useCallback(async () => {
    if (!userId) return;

    try {
      const userProgress = await onboardingService.getProgress(userId);
      setProgress(userProgress);
      
      // Find current step
      const current = steps.find(step => step.id === userProgress.currentStep);
      setCurrentStep(current || null);
    } catch (err) {
      console.error('Error loading progress:', err);
    }
  }, [userId, steps]);

  // Load user guidance
  const loadGuidance = useCallback(async () => {
    if (!userId) return;

    try {
      const userGuidance = await onboardingService.getUserGuidance(userId);
      setGuidance(userGuidance);
    } catch (err) {
      console.error('Error loading guidance:', err);
    }
  }, [userId]);

  // Complete a step
  const completeStep = useCallback(async (stepId: string, validationData?: any) => {
    if (!userId) return;

    setIsLoading(true);
    setError(null);

    try {
      const updatedProgress = await onboardingService.completeStep(stepId, userId, validationData);
      setProgress(updatedProgress);
      
      // Update current step
      const nextStep = steps.find(step => step.id === updatedProgress.currentStep);
      setCurrentStep(nextStep || null);
      
      // Refresh guidance
      await loadGuidance();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete step');
    } finally {
      setIsLoading(false);
    }
  }, [userId, steps, loadGuidance]);

  // Skip a step (if allowed)
  const skipStep = useCallback(async (stepId: string) => {
    if (!userId) return;

    setIsLoading(true);
    setError(null);

    try {
      // Mark step as skipped (implementation depends on backend)
      const updatedProgress = await onboardingService.completeStep(stepId, userId, { skipped: true });
      setProgress(updatedProgress);
      
      // Update current step
      const nextStep = steps.find(step => step.id === updatedProgress.currentStep);
      setCurrentStep(nextStep || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to skip step');
    } finally {
      setIsLoading(false);
    }
  }, [userId, steps]);

  // Submit feedback
  const submitFeedback = useCallback(async (feedback: Omit<OnboardingFeedback, 'submittedAt'>) => {
    if (!userId) return;

    try {
      await onboardingService.submitFeedback(userId, feedback);
    } catch (err) {
      console.error('Error submitting feedback:', err);
    }
  }, [userId]);

  // Get contextual help
  const getHelp = useCallback(async (context: string) => {
    if (!userId) return;

    try {
      const help = await onboardingService.getContextualHelp(userId, context);
      setContextualHelp(help);
    } catch (err) {
      console.error('Error getting contextual help:', err);
    }
  }, [userId]);

  // Refresh progress
  const refreshProgress = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    try {
      await Promise.all([
        loadProgress(),
        loadGuidance()
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh progress');
    } finally {
      setIsLoading(false);
    }
  }, [loadProgress, loadGuidance]);

  // Load initial data
  useEffect(() => {
    if (userId) {
      loadSteps();
      loadProgress();
      loadGuidance();
    }
  }, [userId, loadSteps, loadProgress, loadGuidance]);

  // Update current step when progress or steps change
  useEffect(() => {
    if (progress && steps.length > 0) {
      const current = steps.find(step => step.id === progress.currentStep);
      setCurrentStep(current || null);
    }
  }, [progress, steps]);

  return {
    progress,
    steps,
    currentStep,
    guidance,
    contextualHelp,
    isLoading,
    error,
    
    initializeOnboarding,
    completeStep,
    skipStep,
    submitFeedback,
    getHelp,
    refreshProgress
  };
};