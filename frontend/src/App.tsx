import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { motion } from 'framer-motion';

import { Layout } from './components/Layout/Layout';
import { HomePage } from './pages/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { StakingPage } from './pages/StakingPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { BridgePage } from './pages/BridgePage';
import { RewardsPage } from './pages/RewardsPage';
import { ErrorBoundary } from './components/ErrorHandling/ErrorBoundary';
import { GracefulDegradationProvider } from './components/ErrorHandling/GracefulDegradationProvider';
import { SystemStatusIndicator } from './components/ErrorHandling/SystemStatusIndicator';
import { ErrorRecoveryModal } from './components/ErrorHandling/ErrorRecoveryModal';

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <GracefulDegradationProvider>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="min-h-screen bg-gray-50 dark:bg-gray-900"
        >
          {/* System Status Bar */}
          <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-2">
            <div className="max-w-7xl mx-auto flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Decentralized Social Platform
                </h1>
              </div>
              <SystemStatusIndicator showDetails={true} />
            </div>
          </div>

          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/profile/:address?" element={<ProfilePage />} />
              <Route path="/staking" element={<StakingPage />} />
              <Route path="/marketplace" element={<MarketplacePage />} />
              <Route path="/bridge" element={<BridgePage />} />
              <Route path="/rewards" element={<RewardsPage />} />
            </Routes>
          </Layout>

          {/* Error Recovery Modal */}
          <ErrorRecoveryModal />
        </motion.div>
      </GracefulDegradationProvider>
    </ErrorBoundary>
  );
};

export default App;