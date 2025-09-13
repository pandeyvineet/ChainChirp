import React, { useState, useEffect } from 'react';
import { useOnboarding } from '../../hooks/useOnboarding';
import { OnboardingStep, OnboardingStepType } from '../../types/onboarding';
import { ProgressBar } from './ProgressBar';
import { StepContent } from './StepContent';
import { NavigationButtons } from './NavigationButtons';
import { AchievementNotification } from './AchievementNotification';
import { FeedbackModal } from './FeedbackModal';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { ErrorMessage } from '../UI/ErrorMessage';

interface OnboardingWizardProps {
  userId: string;
  onComplete?: () => void;
  onSkip?: () => void;
  className?: string;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  userId,
  onComplete,
  onSkip,
  className = ''
}) => {
  const {
    progress,
    steps,
    currentStep,
    guidance,
    isLoading,
    error,
    completeStep,
    skipStep,
    submitFeedback,
    refreshProgress
  } = useOnboarding(userId);

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [completedStepId, setCompletedStepId] = useState<string | null>(null);
  const [validationData, setValidationData] = useState<any>(null);

  // Handle step completion
  const handleStepComplete = async (stepId: string, data?: any) => {
    try {
      await completeStep(stepId, data);
      setCompletedStepId(stepId);
      
      // Show feedback modal for important steps
      if (shouldShowFeedback(stepId)) {
        setShowFeedbackModal(true);
      }
      
      // Check if onboarding is complete
      if (progress && progress.completionPercentage >= 100) {
        onComplete?.();
      }
    } catch (err) {
      console.error('Error completing step:', err);
    }
  };

  // Handle step skip
  const handleStepSkip = async (stepId: string) => {
    try {
      await skipStep(stepId);
    } catch (err) {
      console.error('Error skipping step:', err);
    }
  };

  // Handle feedback submission
  const handleFeedbackSubmit = async (rating: number, comment?: string, difficulty?: string) => {
    if (!completedStepId) return;

    try {
      await submitFeedback({
        stepId: completedStepId,
        rating,
        comment,
        difficulty: difficulty as any
      });
      setShowFeedbackModal(false);
      setCompletedStepId(null);
    } catch (err) {
      console.error('Error submitting feedback:', err);
    }
  };

  // Determine if feedback should be shown for this step
  const shouldShowFeedback = (stepId: string): boolean => {
    const step = steps.find(s => s.id === stepId);
    return step?.type === OnboardingStepType.TUTORIAL || 
           step?.type === OnboardingStepType.WALLET_SETUP ||
           step?.isRequired === true;
  };

  // Handle validation data updates
  const handleValidationDataChange = (data: any) => {
    setValidationData(data);
  };

  if (isLoading && !progress) {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <LoadingSpinner size="lg" />
        <span className="ml-3 text-lg">Loading your onboarding journey...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`p-6 ${className}`}>
        <ErrorMessage 
          message={error} 
          onRetry={refreshProgress}
          className="mb-4"
        />
      </div>
    );
  }

  if (!progress || !currentStep) {
    return (
      <div className={`text-center p-8 ${className}`}>
        <h2 className="text-2xl font-bold mb-4">Welcome to the Platform!</h2>
        <p className="text-gray-600 mb-6">
          Let's get you started with a quick onboarding process.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
        >
          Start Onboarding
        </button>
      </div>
    );
  }

  return (
    <div className={`max-w-4xl mx-auto p-6 ${className}`}>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Welcome to Web3 Social
        </h1>
        <p className="text-gray-600">
          Let's get you set up in just a few simple steps
        </p>
      </div>

      {/* Progress Bar */}
      <ProgressBar
        current={progress.completedSteps.length}
        total={progress.totalSteps}
        percentage={progress.completionPercentage}
        estimatedTimeRemaining={progress.estimatedTimeRemaining}
        className="mb-8"
      />

      {/* Current Step Content */}
      <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
        <StepContent
          step={currentStep}
          guidance={guidance}
          onValidationDataChange={handleValidationDataChange}
          validationData={validationData}
        />
      </div>

      {/* Navigation */}
      <NavigationButtons
        currentStep={currentStep}
        canProceed={isValidationComplete(currentStep, validationData)}
        isLoading={isLoading}
        onNext={() => handleStepComplete(currentStep.id, validationData)}
        onSkip={currentStep.isRequired ? undefined : () => handleStepSkip(currentStep.id)}
        onBack={() => {/* Implement back navigation if needed */}}
        className="mb-6"
      />

      {/* Achievements */}
      {progress.achievements.length > 0 && (
        <AchievementNotification
          achievements={progress.achievements}
          className="mb-6"
        />
      )}

      {/* Skip Onboarding Option */}
      <div className="text-center">
        <button
          onClick={onSkip}
          className="text-gray-500 hover:text-gray-700 text-sm underline"
        >
          Skip onboarding for now
        </button>
      </div>

      {/* Feedback Modal */}
      {showFeedbackModal && (
        <FeedbackModal
          stepTitle={steps.find(s => s.id === completedStepId)?.title || ''}
          onSubmit={handleFeedbackSubmit}
          onClose={() => setShowFeedbackModal(false)}
        />
      )}
    </div>
  );
};

// Helper function to check if validation is complete
const isValidationComplete = (step: OnboardingStep, validationData: any): boolean => {
  if (!step.validationCriteria) return true;

  switch (step.validationCriteria.type) {
    case 'wallet_connected':
      return validationData?.walletConnected === true;
    case 'profile_complete':
      return validationData?.profileComplete === true;
    case 'post_created':
      return validationData?.postCreated === true;
    case 'engagement_made':
      return validationData?.engagementMade === true;
    case 'quiz_passed':
      return validationData?.quizPassed === true;
    default:
      return true;
  }
};