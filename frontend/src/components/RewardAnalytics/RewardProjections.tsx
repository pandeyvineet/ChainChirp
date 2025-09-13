import React from 'react';
import { RewardProjections as RewardProjectionsType, PerformanceMetrics } from '../../types/rewardAnalytics';

interface RewardProjectionsProps {
  projections: RewardProjectionsType | null;
  performanceMetrics: PerformanceMetrics | null;
  className?: string;
}

export const RewardProjections: React.FC<RewardProjectionsProps> = ({
  projections,
  performanceMetrics,
  className = ''
}) => {
  if (!projections) {
    return (
      <div className={`text-center py-12 text-gray-500 ${className}`}>
        <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        <p>No projections available</p>
        <p className="text-sm">Projections will appear as you earn rewards</p>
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

  const projectionPeriods = [
    { key: 'daily', label: 'Daily', value: projections.daily, icon: '📅' },
    { key: 'weekly', label: 'Weekly', value: projections.weekly, icon: '📊' },
    { key: 'monthly', label: 'Monthly', value: projections.monthly, icon: '📈' },
    { key: 'yearly', label: 'Yearly', value: projections.yearly, icon: '🎯' }
  ];

  return (
    <div className={className}>
      <div className="mb-6">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Reward Projections</h3>
        <p className="text-gray-600">Estimated future earnings based on current performance</p>
      </div>

      <div className="space-y-4">
        {projectionPeriods.map((period) => (
          <div key={period.key} className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <span className="text-2xl">{period.icon}</span>
              <div>
                <div className="font-medium text-gray-900">{period.label}</div>
                <div className="text-sm text-gray-600">Projected earnings</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-gray-900">
                {formatAmount(period.value)} tokens
              </div>
              <div className="text-sm text-gray-600">
                ~${(parseFloat(period.value) / Math.pow(10, 18) * 0.5).toFixed(2)} USD
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Projection Accuracy Indicator */}
      {performanceMetrics && (
        <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <div className="flex items-start space-x-3">
            <svg className="w-5 h-5 text-yellow-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h4 className="text-sm font-medium text-yellow-800 mb-1">Projection Accuracy</h4>
              <p className="text-sm text-yellow-700">
                Projections are based on your recent activity and may vary based on:
              </p>
              <ul className="text-sm text-yellow-700 mt-2 space-y-1">
                <li>• Content engagement rates</li>
                <li>• Staking pool performance</li>
                <li>• Platform reward rate changes</li>
                <li>• Market conditions</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Growth Trends */}
      {performanceMetrics && (
        <div className="mt-6">
          <h4 className="text-md font-medium text-gray-900 mb-3">Growth Trends</h4>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-green-50 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-green-900">Weekly</span>
                <svg className={`w-4 h-4 ${performanceMetrics.weeklyGrowthRate >= 0 ? 'text-green-500' : 'text-red-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={performanceMetrics.weeklyGrowthRate >= 0 ? "M7 17l9.2-9.2M17 17V7H7" : "M17 7l-9.2 9.2M7 7v10h10"} />
                </svg>
              </div>
              <div className={`text-lg font-bold ${performanceMetrics.weeklyGrowthRate >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {performanceMetrics.weeklyGrowthRate >= 0 ? '+' : ''}{performanceMetrics.weeklyGrowthRate.toFixed(1)}%
              </div>
            </div>
            
            <div className="p-3 bg-blue-50 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900">Monthly</span>
                <svg className={`w-4 h-4 ${performanceMetrics.monthlyGrowthRate >= 0 ? 'text-green-500' : 'text-red-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={performanceMetrics.monthlyGrowthRate >= 0 ? "M7 17l9.2-9.2M17 17V7H7" : "M17 7l-9.2 9.2M7 7v10h10"} />
                </svg>
              </div>
              <div className={`text-lg font-bold ${performanceMetrics.monthlyGrowthRate >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {performanceMetrics.monthlyGrowthRate >= 0 ? '+' : ''}{performanceMetrics.monthlyGrowthRate.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};