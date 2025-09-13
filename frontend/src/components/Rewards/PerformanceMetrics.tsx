import React from 'react';
import { PerformanceMetrics as PerformanceMetricsType } from '../../types/rewards';

interface PerformanceMetricsProps {
  metrics: PerformanceMetricsType;
}

export const PerformanceMetrics: React.FC<PerformanceMetricsProps> = ({
  metrics
}) => {
  const formatAmount = (amount: string): string => {
    const num = parseFloat(amount);
    if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(2)}K`;
    return num.toFixed(4);
  };

  const getEfficiencyColor = (efficiency: number): string => {
    if (efficiency >= 80) return 'text-green-600 dark:text-green-400';
    if (efficiency >= 60) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getEfficiencyBgColor = (efficiency: number): string => {
    if (efficiency >= 80) return 'bg-green-100 dark:bg-green-900';
    if (efficiency >= 60) return 'bg-yellow-100 dark:bg-yellow-900';
    return 'bg-red-100 dark:bg-red-900';
  };

  return (
    <div className="space-y-6">
      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="w-8 h-8 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Transactions</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {metrics.totalTransactions.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="w-8 h-8 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Avg Per Transaction</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {formatAmount(metrics.averageRewardPerTransaction)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="w-8 h-8 text-purple-600 dark:text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Best Content</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {metrics.bestPerformingContent.length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${getEfficiencyBgColor(metrics.engagementEfficiency)}`}>
                <svg className={`w-5 h-5 ${getEfficiencyColor(metrics.engagementEfficiency)}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Efficiency Score</p>
              <p className={`text-2xl font-semibold ${getEfficiencyColor(metrics.engagementEfficiency)}`}>
                {metrics.engagementEfficiency.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Engagement Efficiency Breakdown */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
          Engagement Efficiency
        </h4>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600 dark:text-gray-400">Overall Score</span>
            <div className="flex items-center space-x-2">
              <div className="w-32 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    metrics.engagementEfficiency >= 80 ? 'bg-green-500' :
                    metrics.engagementEfficiency >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${Math.min(100, metrics.engagementEfficiency)}%` }}
                />
              </div>
              <span className={`text-sm font-medium ${getEfficiencyColor(metrics.engagementEfficiency)}`}>
                {metrics.engagementEfficiency.toFixed(1)}%
              </span>
            </div>
          </div>
          
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <p>
              Your engagement efficiency measures how effectively your content generates rewards 
              relative to the platform average. Higher scores indicate better content performance 
              and engagement quality.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div className="text-center">
              <div className="text-green-600 dark:text-green-400 font-semibold">80-100%</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Excellent</div>
            </div>
            <div className="text-center">
              <div className="text-yellow-600 dark:text-yellow-400 font-semibold">60-79%</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Good</div>
            </div>
            <div className="text-center">
              <div className="text-red-600 dark:text-red-400 font-semibold">0-59%</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Needs Improvement</div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Insights */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
          Performance Insights
        </h4>
        <div className="space-y-4">
          {metrics.engagementEfficiency >= 80 && (
            <div className="flex items-start space-x-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <svg className="w-5 h-5 text-green-600 dark:text-green-400 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  Excellent Performance!
                </p>
                <p className="text-sm text-green-700 dark:text-green-300">
                  Your content consistently generates high engagement and rewards. Keep up the great work!
                </p>
              </div>
            </div>
          )}

          {metrics.engagementEfficiency >= 60 && metrics.engagementEfficiency < 80 && (
            <div className="flex items-start space-x-3 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
              <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                  Good Performance
                </p>
                <p className="text-sm text-yellow-700 dark:text-yellow-300">
                  Your content performs well. Consider experimenting with different content types to boost engagement.
                </p>
              </div>
            </div>
          )}

          {metrics.engagementEfficiency < 60 && (
            <div className="flex items-start space-x-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-red-800 dark:text-red-200">
                  Room for Improvement
                </p>
                <p className="text-sm text-red-700 dark:text-red-300">
                  Focus on creating more engaging content and interacting with the community to improve your rewards.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div>
              <h5 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                Optimization Tips
              </h5>
              <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                <li>• Post consistently to maintain engagement</li>
                <li>• Interact with other users' content</li>
                <li>• Use trending topics and hashtags</li>
                <li>• Create diverse content types</li>
              </ul>
            </div>
            <div>
              <h5 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                Reward Maximization
              </h5>
              <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                <li>• Stake tokens for bonus multipliers</li>
                <li>• Participate in governance voting</li>
                <li>• Create high-quality, original content</li>
                <li>• Engage during peak activity hours</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};