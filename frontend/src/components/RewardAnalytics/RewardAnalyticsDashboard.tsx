import React, { useState } from 'react';
import { useAccount } from 'wagmi';
import { useRewardAnalytics } from '../../hooks/useRewardAnalytics';
import { RewardOverviewCards } from './RewardOverviewCards';
import { RewardChart } from './RewardChart';
import { RewardSourceBreakdown } from './RewardSourceBreakdown';
import { RewardTransactionHistory } from './RewardTransactionHistory';
import { PerformanceMetrics } from './PerformanceMetrics';
import { RewardProjections } from './RewardProjections';
import { TaxReportPanel } from './TaxReportPanel';
import { RewardExportModal } from './RewardExportModal';
import { RewardNotifications } from './RewardNotifications';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { ErrorMessage } from '../UI/ErrorMessage';
import { Button } from '../UI/Button';

interface RewardAnalyticsDashboardProps {
  className?: string;
}

export const RewardAnalyticsDashboard: React.FC<RewardAnalyticsDashboardProps> = ({
  className = ''
}) => {
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'performance' | 'tax'>('overview');
  const [showExportModal, setShowExportModal] = useState(false);

  const {
    analytics,
    transactions,
    projections,
    performanceMetrics,
    taxReportData,
    loading,
    error,
    unreadNotifications,
    refreshData,
    clearError,
    markNotificationAsRead,
    downloadRewardData,
    generateTaxReport
  } = useRewardAnalytics(address);

  if (!address) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Connect Your Wallet
          </h3>
          <p className="text-gray-600">
            Please connect your wallet to view reward analytics
          </p>
        </div>
      </div>
    );
  }

  if (loading && !analytics) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={() => {
          clearError();
          refreshData();
        }}
      />
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', count: null },
    { id: 'transactions', label: 'Transactions', count: transactions.length },
    { id: 'performance', label: 'Performance', count: null },
    { id: 'tax', label: 'Tax Report', count: null }
  ];

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reward Analytics</h1>
          <p className="text-gray-600 mt-1">
            Track your earnings, verify transactions, and analyze performance
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          {/* Notifications */}
          <RewardNotifications
            notifications={unreadNotifications}
            onMarkAsRead={markNotificationAsRead}
          />
          
          {/* Export Button */}
          <Button
            variant="outline"
            onClick={() => setShowExportModal(true)}
            className="flex items-center space-x-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Export</span>
          </Button>
          
          {/* Refresh Button */}
          <Button
            variant="outline"
            onClick={refreshData}
            disabled={loading}
            className="flex items-center space-x-2"
          >
            <svg 
              className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      {analytics && (
        <RewardOverviewCards
          analytics={analytics}
          projections={projections}
          loading={loading}
        />
      )}

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap flex items-center space-x-2 ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  activeTab === tab.id
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-gray-100 text-gray-800'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'overview' && analytics && (
          <div className="space-y-6">
            {/* Reward Chart */}
            <RewardChart
              analytics={analytics}
              transactions={transactions}
              className="bg-white rounded-lg shadow p-6"
            />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Reward Source Breakdown */}
              <RewardSourceBreakdown
                sources={analytics.rewardSources}
                className="bg-white rounded-lg shadow p-6"
              />
              
              {/* Projections */}
              <RewardProjections
                projections={projections}
                performanceMetrics={performanceMetrics}
                className="bg-white rounded-lg shadow p-6"
              />
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <RewardTransactionHistory
            transactions={transactions}
            loading={loading}
            onLoadMore={() => {/* TODO: Implement load more */}}
            hasMore={false}
            className="bg-white rounded-lg shadow"
          />
        )}

        {activeTab === 'performance' && (
          <PerformanceMetrics
            metrics={performanceMetrics}
            analytics={analytics}
            loading={loading}
            className="bg-white rounded-lg shadow p-6"
          />
        )}

        {activeTab === 'tax' && (
          <TaxReportPanel
            taxData={taxReportData}
            onGenerateReport={(year) => generateTaxReport(address!, year)}
            loading={loading}
            className="bg-white rounded-lg shadow p-6"
          />
        )}
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <RewardExportModal
          userAddress={address}
          onClose={() => setShowExportModal(false)}
          onExport={downloadRewardData}
        />
      )}
    </div>
  );
};