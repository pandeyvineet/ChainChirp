import React from 'react';
import { OnboardingStep } from '../../types/onboarding';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface NavigationButtonsProps {
  currentStep: OnboardingStep;
  canProceed: boolean;
  isLoading: boolean;
  onNext: () => void;
  onSkip?: () => void;
  onBack?: () => void;
  className?: string;
}

export const NavigationButtons: React.FC<NavigationButtonsProps> = ({
  currentStep,
  canProceed,
  isLoading,
  onNext,
  onSkip,
  onBack,
  className = ''
}) => {
  return (
    <div className={`flex items-center justify-between ${className}`}>
      {/* Back Button */}
      <div>
        {onBack && (
          <Button
            variant="outline"
            onClick={onBack}
            disabled={isLoading}
            className="flex items-center"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </Button>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center space-x-3">
        {/* Skip Button */}
        {onSkip && !currentStep.isRequired && (
          <Button
            variant="ghost"
            onClick={onSkip}
            disabled={isLoading}
            className="text-gray-500 hover:text-gray-700"
          >
            Skip this step
          </Button>
        )}

        {/* Next/Complete Button */}
        <Button
          onClick={onNext}
          disabled={!canProceed || isLoading}
          className="flex items-center min-w-[120px] justify-center"
        >
          {isLoading ? (
            <LoadingSpinner size="sm" />
          ) : (
            <>
              <span>Continue</span>
              <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </>
          )}
        </Button>
      </div>
    </div>
  );
};