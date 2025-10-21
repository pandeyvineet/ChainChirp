import React, { useState, useMemo } from 'react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { RewardAnalytics, RewardTransaction } from '../../types/rewardAnalytics';

interface RewardChartProps {
  analytics: RewardAnalytics;
  transactions: RewardTransaction[];
  className?: string;
}

export const RewardChart: React.FC<RewardChartProps> = ({ analytics, transactions, className }) => {
  const [chartType, setChartType] = useState<'line' | 'area' | 'bar'>('line');

  const chartData = useMemo(() => {
    // Transform analytics data for chart display
    // Since dailyRewards doesn't exist in RewardAnalytics, we'll create mock data based on transactions
    const dailyData: { [key: string]: { amount: number; count: number } } = {};

    transactions.forEach((transaction) => {
      const date = new Date(transaction.timestamp).toISOString().split('T')[0];
      if (!dailyData[date]) {
        dailyData[date] = { amount: 0, count: 0 };
      }
      dailyData[date].amount += parseFloat(transaction.amount);
      dailyData[date].count += 1;
    });

    const chartEntries = Object.entries(dailyData).map(([date, data]) => ({
      date,
      amount: data.amount,
      transactions: data.count,
      totalEarned: parseFloat(analytics.totalEarned) || 0
    })).sort((a, b) => a.date.localeCompare(b.date));

    return chartEntries;
  }, [transactions, analytics]);

  const renderChart = () => {
    switch (chartType) {
      case 'area':
        return (
          <AreaChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Area type="monotone" dataKey="amount" stroke="#8884d8" fill="#8884d8" />
          </AreaChart>
        );
      case 'bar':
        return (
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="amount" fill="#8884d8" />
          </BarChart>
        );
      default:
        return (
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="amount" stroke="#8884d8" />
          </LineChart>
        );
    }
  };

  return (
    <div className={`reward-chart ${className || ''}`}>
      <div className="chart-controls">
        <button
          onClick={() => setChartType('line')}
          className={chartType === 'line' ? 'active' : ''}
        >
          Line
        </button>
        <button
          onClick={() => setChartType('area')}
          className={chartType === 'area' ? 'active' : ''}
        >
          Area
        </button>
        <button
          onClick={() => setChartType('bar')}
          className={chartType === 'bar' ? 'active' : ''}
        >
          Bar
        </button>
      </div>
      <ResponsiveContainer width="100%" height={400}>
        {renderChart()}
      </ResponsiveContainer>
    </div>
  );
};