import React from 'react';
import { RewardCalculationChange } from '../../types/rewards';

interface RewardCalculationChangesProps {
  changes: RewardCalculationChange[];
}

export const RewardCalculationChanges: React.FC<RewardCalculationChangesProps> = ({
  changes
}) => {
  const getImpactColor = (impact: 'positive' | 'negative' | 'neutral') => {
    switch (impact) {
      case 'positive':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'negative':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'neutral':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const getChangeTypeIcon = (changeType: string) => {
    switch (changeType) {
      case 'rate_update':
        return (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
        );
      case 'formula_change':
        return (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        );
      case 'new_reward_type':
        return (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
        );
      default:
        return (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  const formatChangeType = (changeType: string) => {
    return changeType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  if (changes.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-500 dark:text-gray-400">
          <svg className="mx-auto h-12 w-12 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="text-lg font-medium mb-2">No Calculation Changes</h3>
          <p>All reward calculation changes will be transparently displayed here.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <div className="flex items-start">
          <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200">
              Transparent Reward Calculations
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              All changes to reward calculations are documented here to ensure complete transparency. 
              You'll be notified of any changes that affect your earnings.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {changes.map((change) => (
          <div
            key={change.id}
            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-3">
                <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                  change.impact === 'positive' ? 'bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400' :
                  change.impact === 'negative' ? 'bg-red-100 dark:bg-red-900 text-red-600 dark:text-red-400' :
                  'bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-400'
                }`}>
                  {getChangeTypeIcon(change.changeType)}
                </div>
                
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <h4 className="text-lg font-medium text-gray-900 dark:text-white">
                      {formatChangeType(change.changeType)}
                    </h4>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getImpactColor(change.impact)}`}>
                      {change.impact} impact
                    </span>
                  </div>
                  
                  <p className="text-gray-600 dark:text-gray-400 mb-3">
                    {change.description}
                  </p>
                  
                  {change.previousValue && (
                    <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-3 mb-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                            Previous Value
                          </p>
                          <p className="text-sm text-gray-900 dark:text-white font-mono">
                            {change.previousValue}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                            New Value
                          </p>
                          <p className="text-sm text-gray-900 dark:text-white font-mono">
                            {change.newValue}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                    <div className="flex items-center space-x-4">
                      <span>
                        Effective: {change.effectiveDate.toLocaleDateString()}
                      </span>
                      {change.notified && (
                        <div className="flex items-center text-green-600 dark:text-green-400">
                          <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="text-xs">Notified</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Summary Statistics */}
      <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
        <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
          Change Summary
        </h4>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-2xl font-semibold text-green-600 dark:text-green-400">
              {changes.filter(c => c.impact === 'positive').length}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Positive Changes</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-semibold text-red-600 dark:text-red-400">
              {changes.filter(c => c.impact === 'negative').length}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Negative Changes</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-semibold text-gray-600 dark:text-gray-400">
              {changes.filter(c => c.impact === 'neutral').length}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Neutral Changes</p>
          </div>
        </div>
      </div>
    </div>
  );
};