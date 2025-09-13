import React from 'react';

interface ProgressBarProps {
  current: number;
  total: number;
  percentage: number;
  estimatedTimeRemaining: number;
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  current,
  total,
  percentage,
  estimatedTimeRemaining,
  className = ''
}) => {
  const formatTime = (minutes: number): string => {
    if (minutes < 1) return 'Less than a minute';
    if (minutes < 60) return `${Math.round(minutes)} minutes`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    return `${hours}h ${remainingMinutes}m`;
  };

  return (
    <div className={`bg-gray-50 rounded-lg p-4 ${className}`}>
      {/* Progress Stats */}
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center space-x-4">
          <span className="text-sm font-medium text-gray-700">
            Step {current} of {total}
          </span>
          <span className="text-sm text-gray-500">
            {Math.round(percentage)}% complete
          </span>
        </div>
        <div className="text-sm text-gray-500">
          <span className="inline-flex items-center">
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {formatTime(estimatedTimeRemaining)} remaining
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative">
        <div className="flex mb-2">
          <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-600 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>

        {/* Step Indicators */}
        <div className="flex justify-between">
          {Array.from({ length: total }, (_, index) => {
            const stepNumber = index + 1;
            const isCompleted = stepNumber <= current;
            const isCurrent = stepNumber === current + 1;

            return (
              <div
                key={stepNumber}
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300 ${
                  isCompleted
                    ? 'bg-green-500 text-white'
                    : isCurrent
                    ? 'bg-blue-500 text-white ring-4 ring-blue-200'
                    : 'bg-gray-300 text-gray-600'
                }`}
              >
                {isCompleted ? (
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                ) : (
                  stepNumber
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Motivational Message */}
      {percentage > 0 && (
        <div className="mt-3 text-center">
          <p className="text-sm text-gray-600">
            {percentage < 25 && "Great start! You're on your way to mastering Web3."}
            {percentage >= 25 && percentage < 50 && "You're making excellent progress!"}
            {percentage >= 50 && percentage < 75 && "Halfway there! Keep up the great work."}
            {percentage >= 75 && percentage < 100 && "Almost done! You're doing amazing."}
            {percentage >= 100 && "Congratulations! You've completed the onboarding."}
          </p>
        </div>
      )}
    </div>
  );
};