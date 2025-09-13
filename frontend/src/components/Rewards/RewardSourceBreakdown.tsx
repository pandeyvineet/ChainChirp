import React from 'react';
import { RewardSourceBreakdown as RewardSourceBreakdownType } from '../../types/rewards';

interface RewardSourceBreakdownProps {
  sources: RewardSourceBreakdownType[];
}

export const RewardSourceBreakdown: React.FC<RewardSourceBreakdownProps> = ({
  sources
}) => {
  if (!sources || sources.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-gray-500 dark:text-gray-400">
        <div className="text-center">
          <svg className="mx-auto h-8 w-8 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2-2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p className="text-sm">No reward sources data</p>
        </div>
      </div>
    );
  }

  const totalAmount = sources.reduce((sum, source) => sum + parseFloat(source.amount), 0);

  const getSourceColor = (index: number): string => {
    const colors = [
      '#3B82F6', // blue
      '#10B981', // green
      '#8B5CF6', // purple
      '#F59E0B', // yellow
      '#EF4444', // red
      '#06B6D4', // cyan
      '#84CC16', // lime
      '#F97316'  // orange
    ];
    return colors[index % colors.length];
  };

  const formatSourceName = (source: string): string => {
    return source.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const formatAmount = (amount: string): string => {
    const num = parseFloat(amount);
    if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(2)}K`;
    return num.toFixed(4);
  };

  return (
    <div className="space-y-4">
      {/* Pie Chart Visualization */}
      <div className="flex items-center justify-center">
        <div className="relative w-48 h-48">
          <svg width="192" height="192" className="transform -rotate-90">
            {sources.map((source, index) => {
              const percentage = (parseFloat(source.amount) / totalAmount) * 100;
              const circumference = 2 * Math.PI * 80; // radius = 80
              const strokeDasharray = `${(percentage / 100) * circumference} ${circumference}`;
              const strokeDashoffset = sources
                .slice(0, index)
                .reduce((offset, prevSource) => {
                  const prevPercentage = (parseFloat(prevSource.amount) / totalAmount) * 100;
                  return offset - (prevPercentage / 100) * circumference;
                }, 0);

              return (
                <circle
                  key={source.source}
                  cx="96"
                  cy="96"
                  r="80"
                  fill="none"
                  stroke={getSourceColor(index)}
                  strokeWidth="16"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-300 hover:stroke-width-20"
                >
                  <title>{`${formatSourceName(source.source)}: ${formatAmount(source.amount)} (${source.percentage.toFixed(1)}%)`}</title>
                </circle>
              );
            })}
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {formatAmount(totalAmount.toString())}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                Total Rewards
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Legend and Details */}
      <div className="space-y-3">
        {sources.map((source, index) => (
          <div
            key={source.source}
            className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
          >
            <div className="flex items-center space-x-3">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: getSourceColor(index) }}
              />
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {formatSourceName(source.source)}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {source.transactions} transactions • Last: {source.lastReward.toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                {formatAmount(source.amount)}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {source.percentage.toFixed(1)}%
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="text-center">
          <p className="text-lg font-semibold text-gray-900 dark:text-white">
            {sources.length}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Active Sources</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold text-gray-900 dark:text-white">
            {sources.reduce((sum, source) => sum + source.transactions, 0)}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Total Transactions</p>
        </div>
      </div>
    </div>
  );
};