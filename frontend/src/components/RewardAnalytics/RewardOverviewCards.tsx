import React from 'react';
import { RewardAnalytics, RewardProjections } from '../../types/rewardAnalytics';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface RewardOverviewCardsProps {
  analytics: RewardAnalytics;
  projections: RewardProjections | null;
  loading: boolean;
}

export const RewardOverviewCards: React.FC<RewardOverviewCardsProps> = ({
  analytics,
  projections,
  loading
}) => {
  const formatAmount = (amount: string, decimals: number = 18): string => {
    const value = parseFloat(amount) / Math.pow(10, decimals);
    return value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    });
  };

  const formatPercentage = (value: number): string => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const cards = [
    {
      title: 'Total Earned',
      value: formatAmount(analytics.totalEarned),
      change: analytics.performanceMetrics?.monthlyGrowthRate || 0,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
        </svg>
      ),
      color: 'blue'
    },
    {
      title: 'Creator Rewards',
      value: formatAmount(analytics.creatorRewards),
      change: 0, // Would calculate from historical data
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      ),
      color: 'purple'
    },
    {
      title: 'Staking Rewards',
      value: formatAmount(analytics.stakingRewards),
      change: analytics.performanceMetrics?.stakingAPY || 0,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
      color: 'green'
    },
    {
      title: 'Engagement Rewards',
      value: formatAmount(analytics.engagementRewards),
      change: analytics.performanceMetrics?.engagementEfficiency || 0,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      ),
      color: 'red'
    }
  ];

  const projectionCards = projections ? [
    {
      title: 'Monthly Projection',
      value: formatAmount(projections.monthly),
      period: 'month'
    },
    {
      title: 'Yearly Projection',
      value: formatAmount(projections.yearly),
      period: 'year'
    }
  ] : [];

  const getColorClasses = (color: string) => {
    const colors = {
      blue: 'bg-blue-50 text-blue-600',
      purple: 'bg-purple-50 text-purple-600',
      green: 'bg-green-50 text-green-600',
      red: 'bg-red-50 text-red-600'
    };
    return colors[color as keyof typeof colors] || colors.blue;
  };

  const getChangeColor = (change: number) => {
    if (change > 0) return 'text-green-600';
    if (change < 0) return 'text-red-600';
    return 'text-gray-600';
  };

  return (
    <div className="space-y-6">
      {/* Main Reward Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, index) => (
          <div key={index} className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div className={`p-2 rounded-lg ${getColorClasses(card.color)}`}>
                {card.icon}
              </div>
              {loading && (
                <LoadingSpinner size="sm" />
              )}
            </div>
            
            <div className="mt-4">
              <h3 className="text-sm font-medium text-gray-500">{card.title}</h3>
              <div className="mt-2 flex items-baseline">
                <p className="text-2xl font-semibold text-gray-900">
                  {card.value}
                </p>
                <p className="ml-2 text-sm font-medium text-gray-500">
                  tokens
                </p>
              </div>
              
              {card.change !== 0 && (
                <div className="mt-2 flex items-center">
                  <svg
                    className={`w-4 h-4 ${getChangeColor(card.change)} ${
                      card.change > 0 ? 'rotate-0' : 'rotate-180'
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17l9.2-9.2M17 17V7H7" />
                  </svg>
                  <span className={`ml-1 text-sm font-medium ${getChangeColor(card.change)}`}>
                    {formatPercentage(card.change)}
                  </span>
                  <span className="ml-1 text-sm text-gray-500">
                    vs last month
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Projection Cards */}
      {projectionCards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projectionCards.map((card, index) => (
            <div key={index} className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6 border border-blue-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-blue-600">{card.title}</h3>
                  <div className="mt-2 flex items-baseline">
                    <p className="text-2xl font-semibold text-blue-900">
                      {card.value}
                    </p>
                    <p className="ml-2 text-sm font-medium text-blue-600">
                      tokens
                    </p>
                  </div>
                  <p className="mt-1 text-sm text-blue-600">
                    Projected earnings per {card.period}
                  </p>
                </div>
                
                <div className="p-3 bg-blue-100 rounded-lg">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick Stats */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Stats</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-2xl font-semibold text-gray-900">
              {analytics.rewardSources.length}
            </p>
            <p className="text-sm text-gray-500">Reward Sources</p>
          </div>
          
          <div className="text-center">
            <p className="text-2xl font-semibold text-gray-900">
              {analytics.performanceMetrics?.engagementEfficiency.toFixed(1) || '0'}%
            </p>
            <p className="text-sm text-gray-500">Engagement Efficiency</p>
          </div>
          
          <div className="text-center">
            <p className="text-2xl font-semibold text-gray-900">
              {analytics.performanceMetrics?.stakingAPY.toFixed(1) || '0'}%
            </p>
            <p className="text-sm text-gray-500">Staking APY</p>
          </div>
          
          <div className="text-center">
            <p className="text-2xl font-semibold text-gray-900">
              {analytics.performanceMetrics?.bestPerformingContent.length || 0}
            </p>
            <p className="text-sm text-gray-500">Top Content</p>
          </div>
        </div>
      </div>
    </div>
  );
};