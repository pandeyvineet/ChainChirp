import React from 'react';
import { PerformanceMetrics as PerformanceMetricsType, RewardAnalytics } from '../../types/rewardAnalytics';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface PerformanceMetricsProps {
  metrics: PerformanceMetricsType | null;
  analytics: RewardAnalytics | null;
  loading: boolean;
  className?: string;
}

export const PerformanceMetrics: React.FC<PerformanceMetricsProps> = ({
  metrics,
  analytics,
  loading,
  className = ''
}) => {
  if (loading) {
    return (
      <div className={`flex items-center justify-center h-64 ${className}`}>
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!metrics || !analytics) {
    return (
      <div className={`text-center py-12 text-gray-500 ${className}`}>
        <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        <p>No performance metrics available</p>
        <p className="text-sm">Metrics will appear as you earn rewards</p>
      </div>
    );
  }

  const formatAmount = (amount: string) => {
    const value = parseFloat(amount) / Math.pow(10, 18);
    return value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    });
  };

  const formatPercentage = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const getGrowthColor = (value: number) => {
    if (value > 0) return 'text-green-600';
    if (value < 0) return 'text-red-600';
    return 'text-gray-600';
  };

  const getGrowthIcon = (value: number) => {
    if (value > 0) {
      return (
        <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17l9.2-9.2M17 17V7H7" />
        </svg>
      );
    }
    if (value < 0) {
      return (
        <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 7l-9.2 9.2M7 7v10h10" />
        </svg>
      );
    }
    return (
      <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
      </svg>
    );
  };

  return (
    <div className={className}>
      <div className="mb-6">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Performance Metrics</h3>
        <p className="text-gray-600">Track your earning efficiency and growth trends</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* Daily Average Rewards */}
        <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-6 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-blue-900">Daily Average</h4>
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-blue-900">
            {formatAmount(metrics.dailyAverageRewards)} tokens
          </div>
          <div className="text-sm text-blue-700 mt-1">
            Based on recent activity
          </div>
        </div>

        {/* Weekly Growth Rate */}
        <div className="bg-gradient-to-r from-green-50 to-green-100 p-6 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-green-900">Weekly Growth</h4>
            {getGrowthIcon(metrics.weeklyGrowthRate)}
          </div>
          <div className={`text-2xl font-bold ${getGrowthColor(metrics.weeklyGrowthRate)}`}>
            {formatPercentage(metrics.weeklyGrowthRate)}
          </div>
          <div className="text-sm text-green-700 mt-1">
            Compared to previous week
          </div>
        </div>

        {/* Monthly Growth Rate */}
        <div className="bg-gradient-to-r from-purple-50 to-purple-100 p-6 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-purple-900">Monthly Growth</h4>
            {getGrowthIcon(metrics.monthlyGrowthRate)}
          </div>
          <div className={`text-2xl font-bold ${getGrowthColor(metrics.monthlyGrowthRate)}`}>
            {formatPercentage(metrics.monthlyGrowthRate)}
          </div>
          <div className="text-sm text-purple-700 mt-1">
            Compared to previous month
          </div>
        </div>

        {/* Engagement Efficiency */}
        <div className="bg-gradient-to-r from-yellow-50 to-yellow-100 p-6 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-yellow-900">Engagement Efficiency</h4>
            <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-yellow-900">
            {metrics.engagementEfficiency.toFixed(1)}/100
          </div>
          <div className="text-sm text-yellow-700 mt-1">
            Reward per engagement
          </div>
        </div>

        {/* Staking APY */}
        <div className="bg-gradient-to-r from-indigo-50 to-indigo-100 p-6 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-indigo-900">Staking APY</h4>
            <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-indigo-900">
            {metrics.stakingAPY.toFixed(2)}%
          </div>
          <div className="text-sm text-indigo-700 mt-1">
            Annual percentage yield
          </div>
        </div>

        {/* Total Earned */}
        <div className="bg-gradient-to-r from-gray-50 to-gray-100 p-6 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-gray-900">Total Earned</h4>
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
            </svg>
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {formatAmount(analytics.totalEarned)} tokens
          </div>
          <div className="text-sm text-gray-700 mt-1">
            Lifetime earnings
          </div>
        </div>
      </div>

      {/* Best Performing Content */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h4 className="text-lg font-medium text-gray-900 mb-4">Best Performing Content</h4>
        
        {metrics.bestPerformingContent.length > 0 ? (
          <div className="space-y-3">
            {metrics.bestPerformingContent.map((contentId, index) => (
              <div key={contentId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    <span className="inline-flex items-center justify-center w-6 h-6 bg-blue-100 text-blue-800 text-sm font-medium rounded-full">
                      {index + 1}
                    </span>
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">
                      Content #{contentId.slice(-8)}
                    </div>
                    <div className="text-sm text-gray-500">
                      High engagement rewards
                    </div>
                  </div>
                </div>
                <div className="text-sm text-gray-500">
                  <svg className="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Top performer
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <svg className="w-8 h-8 mx-auto mb-2 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p>No content performance data yet</p>
            <p className="text-sm">Create content to see performance metrics</p>
          </div>
        )}
      </div>
    </div>
  );
};