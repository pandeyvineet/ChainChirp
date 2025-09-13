import React, { useState, useEffect } from 'react';
import { OnboardingStep, OnboardingStepType, UserGuidance } from '../../types/onboarding';
import { TutorialModule } from './TutorialModule';
import { WalletSetupStep } from './WalletSetupStep';
import { ProfileCreationStep } from './ProfileCreationStep';
import { FirstPostStep } from './FirstPostStep';
import { EngagementStep } from './EngagementStep';
import { StakingIntroStep } from './StakingIntroStep';
import { MarketplaceIntroStep } from './MarketplaceIntroStep';
import { CrossChainIntroStep } from './CrossChainIntroStep';
import { ContextualHelp } from './ContextualHelp';

interface StepContentProps {
  step: OnboardingStep;
  guidance?: UserGuidance | null;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

export const StepContent: React.FC<StepContentProps> = ({
  step,
  guidance,
  onValidationDataChange,
  validationData
}) => {
  const [showHelp, setShowHelp] = useState(false);

  // Update validation data when step changes
  useEffect(() => {
    onValidationDataChange({});
  }, [step.id, onValidationDataChange]);

  const renderStepContent = () => {
    switch (step.type) {
      case OnboardingStepType.TUTORIAL:
        return (
          <TutorialModule
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      case OnboardingStepType.WALLET_SETUP:
        return (
          <WalletSetupStep
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      case OnboardingStepType.PROFILE_CREATION:
        return (
          <ProfileCreationStep
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      case OnboardingStepType.FIRST_POST:
        return (
          <FirstPostStep
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      case OnboardingStepType.ENGAGEMENT:
        return (
          <EngagementStep
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      case OnboardingStepType.STAKING_INTRO:
        return (
          <StakingIntroStep
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      case OnboardingStepType.MARKETPLACE_INTRO:
        return (
          <MarketplaceIntroStep
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      case OnboardingStepType.CROSS_CHAIN_INTRO:
        return (
          <CrossChainIntroStep
            step={step}
            onValidationDataChange={onValidationDataChange}
            validationData={validationData}
          />
        );

      default:
        return (
          <div className="text-center py-8">
            <h3 className="text-xl font-semibold mb-4">{step.title}</h3>
            <p className="text-gray-600 mb-6">{step.description}</p>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800">
                This step type is not yet implemented. Please contact support.
              </p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="relative">
      {/* Step Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{step.title}</h2>
          <p className="text-gray-600">{step.description}</p>
          {step.estimatedTime > 0 && (
            <div className="flex items-center mt-2 text-sm text-gray-500">
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Estimated time: {step.estimatedTime} minutes
            </div>
          )}
        </div>

        {/* Help Button */}
        <button
          onClick={() => setShowHelp(!showHelp)}
          className="flex items-center px-3 py-2 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Need Help?
        </button>
      </div>

      {/* Required Step Indicator */}
      {step.isRequired && (
        <div className="mb-4">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
            Required Step
          </span>
        </div>
      )}

      {/* Step Content */}
      <div className="mb-6">
        {renderStepContent()}
      </div>

      {/* Guidance Section */}
      {guidance && guidance.suggestedActions.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <h4 className="font-medium text-blue-900 mb-2">Suggested Actions</h4>
          <ul className="space-y-2">
            {guidance.suggestedActions.map((action, index) => (
              <li key={action.id} className="flex items-start">
                <span className="flex-shrink-0 w-5 h-5 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">
                  {index + 1}
                </span>
                <div>
                  <p className="font-medium text-blue-900">{action.title}</p>
                  <p className="text-sm text-blue-700">{action.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Contextual Help */}
      {showHelp && (
        <ContextualHelp
          stepId={step.id}
          onClose={() => setShowHelp(false)}
        />
      )}

      {/* Progress Insights */}
      {guidance && guidance.progressInsights.length > 0 && (
        <div className="mt-6">
          {guidance.progressInsights.map((insight, index) => (
            <div
              key={index}
              className={`p-3 rounded-lg mb-2 ${
                insight.type === 'milestone' ? 'bg-green-50 border border-green-200' :
                insight.type === 'suggestion' ? 'bg-blue-50 border border-blue-200' :
                insight.type === 'encouragement' ? 'bg-purple-50 border border-purple-200' :
                'bg-yellow-50 border border-yellow-200'
              }`}
            >
              <div className="flex items-start">
                <div className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center mr-3 mt-0.5 ${
                  insight.type === 'milestone' ? 'bg-green-500' :
                  insight.type === 'suggestion' ? 'bg-blue-500' :
                  insight.type === 'encouragement' ? 'bg-purple-500' :
                  'bg-yellow-500'
                }`}>
                  {insight.type === 'milestone' && (
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                  {insight.type === 'suggestion' && (
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  )}
                  {insight.type === 'encouragement' && (
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                  )}
                  {insight.type === 'warning' && (
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  )}
                </div>
                <p className={`text-sm ${
                  insight.type === 'milestone' ? 'text-green-800' :
                  insight.type === 'suggestion' ? 'text-blue-800' :
                  insight.type === 'encouragement' ? 'text-purple-800' :
                  'text-yellow-800'
                }`}>
                  {insight.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};