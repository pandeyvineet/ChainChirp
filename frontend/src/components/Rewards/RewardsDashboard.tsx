import React, { useState } from 'react';
import { useRewards } from '../../hooks/useRewards';
import { RewardAnalyticsPanel } from './RewardAnalyticsPanel';
import { RewardTransactionHistory } from './RewardTransactionHistory';
import { RewardNotifications } from './RewardNotifications';
import { RewardExportModal } from './RewardExportModal';
import { RewardCalculationChanges } from './RewardCalculationChanges';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { ErrorMessage } from '../UI/ErrorMessage';

export const RewardsDashboard: React.FC = () => {
  const {
    state,
    refreshData,
    exportRewards,
    markNotificationAsRead,
    toggleRealTimeUpdates
  } = useRewards();

  const [showExportModal, setShowExportModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'notifications' | 'changes'>('overview');

  const handleRefresh = async () => {
    await refreshData();
  };

  const handleExport = () => {
    setShowExportModal(true);
  };

  if (state.loading && !state.analytics) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="p-6">
        <ErrorMessage 
          message={state.error}
          onRetry={handleRefresh}
        />
      </div>
    );
  }

  const unreadNotifications = state.notifications.filter(n => !n.read).length;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Rewards Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Track your earnings and reward history transparently
          </p>
          {state.lastUpdated && (
            <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
              Last updated: {state.lastUpdated.toLocaleString()}
            </p>
          )}
        </div>
        
        <div className="flex items-center space-x-3">
          <Button
            variant="outline"
            onClick={toggleRealTimeUpdates}
            className={state.realTimeEnabled ? 'bg-green-50 border-green-200' : ''}
          >
            <div className={`w-2 h-2 rounded-full mr-2 ${
              state.realTimeEnabled ? 'bg-green-500' : 'bg-gray-400'
            }`} />
            Real-time {state.realTimeEnabled ? 'On' : 'Off'}
          </Button>
          
          <Button variant="outline" onClick={handleExport}>
            Export Data
          </Button>
          
          <Button onClick={handleRefresh} disabled={state.loading}>
            {state.loading ? <LoadingSpinner size="sm" /> : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'overview', label: 'Overview', count: null },
            { id: 'transactions', label: 'Transactions', count: state.transactions.length },
            { id: 'notifications', label: 'Notifications', count: unreadNotifications },
            { id: 'changes', label: 'Calculation Changes', count: state.calculationChanges.length }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              {tab.label}
              {tab.count !== null && tab.count > 0 && (
                <span className={`ml-2 py-0.5 px-2 rounded-full text-xs ${
                  activeTab === tab.id
                    ? 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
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
        {activeTab === 'overview' && (
          <RewardAnalyticsPanel 
            analytics={state.analytics}
            loading={state.loading}
          />
        )}
        
        {activeTab === 'transactions' && (
          <RewardTransactionHistory 
            transactions={state.transactions}
            loading={state.loading}
          />
        )}
        
        {activeTab === 'notifications' && (
          <RewardNotifications 
            notifications={state.notifications}
            onMarkAsRead={markNotificationAsRead}
          />
        )}
        
        {activeTab === 'changes' && (
          <RewardCalculationChanges 
            changes={state.calculationChanges}
          />
        )}
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <RewardExportModal
          onClose={() => setShowExportModal(false)}
          onExport={exportRewards}
        />
      )}
    </div>
  );
};