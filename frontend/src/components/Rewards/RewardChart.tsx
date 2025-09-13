import React from 'react';
import { RewardTrend, RewardType } from '../../types/rewards';

interface RewardChartProps {
  trends: RewardTrend[];
}

export const RewardChart: React.FC<RewardChartProps> = ({ trends }) => {
  if (!trends || trends.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500 dark:text-gray-400">
        <div className="text-center">
          <svg className="mx-auto h-12 w-12 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p>No trend data available</p>
        </div>
      </div>
    );
  }

  // Group trends by date and aggregate amounts
  const groupedTrends = trends.reduce((acc, trend) => {
    const dateKey = trend.date.toISOString().split('T')[0];
    if (!acc[dateKey]) {
      acc[dateKey] = { date: trend.date, total: 0, byType: {} };
    }
    acc[dateKey].total += parseFloat(trend.amount);
    acc[dateKey].byType[trend.rewardType] = (acc[dateKey].byType[trend.rewardType] || 0) + parseFloat(trend.amount);
    return acc;
  }, {} as Record<string, { date: Date; total: number; byType: Record<string, number> }>);

  const chartData = Object.values(groupedTrends).sort((a, b) => a.date.getTime() - b.date.getTime());
  
  // Calculate chart dimensions and scaling
  const maxValue = Math.max(...chartData.map(d => d.total));
  const chartHeight = 200;
  const chartWidth = 400;
  const padding = 40;

  const getColorForRewardType = (type: RewardType): string => {
    const colors = {
      [RewardType.ENGAGEMENT]: '#3B82F6',
      [RewardType.STAKING]: '#10B981',
      [RewardType.CREATOR]: '#8B5CF6',
      [RewardType.CURATOR]: '#F59E0B',
      [RewardType.NFT_STAKING]: '#EF4444',
      [RewardType.LIQUIDITY_MINING]: '#06B6D4',
      [RewardType.GOVERNANCE]: '#84CC16'
    };
    return colors[type] || '#6B7280';
  };

  // Create SVG path for line chart
  const createPath = (data: typeof chartData): string => {
    if (data.length === 0) return '';
    
    const points = data.map((d, index) => {
      const x = padding + (index * (chartWidth - 2 * padding)) / (data.length - 1);
      const y = chartHeight - padding - ((d.total / maxValue) * (chartHeight - 2 * padding));
      return `${x},${y}`;
    });
    
    return `M ${points.join(' L ')}`;
  };

  return (
    <div className="space-y-4">
      {/* Chart */}
      <div className="relative">
        <svg width={chartWidth} height={chartHeight} className="w-full h-auto">
          {/* Grid lines */}
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.1"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          
          {/* Y-axis labels */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = chartHeight - padding - (ratio * (chartHeight - 2 * padding));
            const value = (maxValue * ratio).toFixed(2);
            return (
              <g key={ratio}>
                <line
                  x1={padding}
                  y1={y}
                  x2={chartWidth - padding}
                  y2={y}
                  stroke="currentColor"
                  strokeWidth="0.5"
                  opacity="0.2"
                />
                <text
                  x={padding - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="text-xs fill-current text-gray-500 dark:text-gray-400"
                >
                  {value}
                </text>
              </g>
            );
          })}
          
          {/* X-axis labels */}
          {chartData.map((d, index) => {
            const x = padding + (index * (chartWidth - 2 * padding)) / (chartData.length - 1);
            return (
              <text
                key={index}
                x={x}
                y={chartHeight - 10}
                textAnchor="middle"
                className="text-xs fill-current text-gray-500 dark:text-gray-400"
              >
                {d.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </text>
            );
          })}
          
          {/* Main trend line */}
          <path
            d={createPath(chartData)}
            fill="none"
            stroke="#3B82F6"
            strokeWidth="2"
            className="drop-shadow-sm"
          />
          
          {/* Data points */}
          {chartData.map((d, index) => {
            const x = padding + (index * (chartWidth - 2 * padding)) / (chartData.length - 1);
            const y = chartHeight - padding - ((d.total / maxValue) * (chartHeight - 2 * padding));
            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r="4"
                fill="#3B82F6"
                className="hover:r-6 transition-all cursor-pointer"
              >
                <title>{`${d.date.toLocaleDateString()}: ${d.total.toFixed(4)} tokens`}</title>
              </circle>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm">
        {Object.values(RewardType).map((type) => (
          <div key={type} className="flex items-center space-x-2">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: getColorForRewardType(type) }}
            />
            <span className="text-gray-600 dark:text-gray-400 capitalize">
              {type.replace('_', ' ')}
            </span>
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="text-center">
          <p className="text-2xl font-semibold text-gray-900 dark:text-white">
            {chartData.length}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Days Tracked</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-semibold text-gray-900 dark:text-white">
            {maxValue.toFixed(2)}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Peak Daily Rewards</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-semibold text-gray-900 dark:text-white">
            {(chartData.reduce((sum, d) => sum + d.total, 0) / chartData.length).toFixed(2)}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Average Daily</p>
        </div>
      </div>
    </div>
  );
};