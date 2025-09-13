import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRightIcon, ClockIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { BridgeInterface } from '../components/Bridge/BridgeInterface';
import { BridgeOperationTracker } from '../components/Bridge/BridgeOperationTracker';
import { useBridge } from '../hooks/useBridge';

export const BridgePage: React.FC = () => {
  const { bridgeOperations, notifications } = useBridge();
  const [activeTab, setActiveTab] = useState<'bridge' | 'history'>('bridge');

  const recentOperations = bridgeOperations.slice(0, 3);
  const unreadNotifications = notifications.filter(n => !n.read).length;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-6xl mx-auto p-6"
    >
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Cross-Chain Bridge
        </h1>
        <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
          Transfer your tokens seamlessly between different blockchains using secure bridge protocols.
          Monitor your operations and track transaction status in real-time.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Operations
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {bridgeOperations.length}
              </p>
            </div>
            <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-full">
              <ArrowRightIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                In Progress
              </p>
              <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                {bridgeOperations.filter(op => op.status === 0 || op.status === 1).length}
              </p>
            </div>
            <div className="p-3 bg-yellow-100 dark:bg-yellow-900 rounded-full">
              <ClockIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Completed
              </p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {bridgeOperations.filter(op => op.status === 2).length}
              </p>
            </div>
            <div className="p-3 bg-green-100 dark:bg-green-900 rounded-full">
              <CheckCircleIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Tab Navigation */}
      <div className="flex space-x-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1 mb-8">
        <button
          onClick={() => setActiveTab('bridge')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'bridge'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          Bridge Tokens
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors relative ${
            activeTab === 'history'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          Transaction History
          {unreadNotifications > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
              {unreadNotifications}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2">
          {activeTab === 'bridge' ? (
            <BridgeInterface />
          ) : (
            <BridgeOperationTracker showAll={true} />
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Recent Operations */}
          {activeTab === 'bridge' && recentOperations.length > 0 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
            >
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Recent Operations
              </h3>
              <BridgeOperationTracker operations={recentOperations} maxItems={3} />
            </motion.div>
          )}

          {/* Bridge Info */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
          >
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Supported Networks
            </h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">E</span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">Ethereum</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Mainnet</div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">P</span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">Polygon</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">PoS Chain</div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-yellow-500 to-orange-500 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">B</span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">BSC</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Binance Smart Chain</div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-400 to-cyan-500 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">A</span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">Arbitrum</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Layer 2</div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-green-500 to-teal-500 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">S</span>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">Solana</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">High Performance</div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Security Notice */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-6 border border-blue-200 dark:border-blue-800"
          >
            <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-2">
              Security First
            </h3>
            <p className="text-sm text-blue-800 dark:text-blue-200 mb-3">
              All bridge operations use battle-tested protocols with comprehensive security measures.
            </p>
            <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
              <li>• Multi-signature validation</li>
              <li>• Time-locked operations</li>
              <li>• Slashing conditions</li>
              <li>• Emergency pause mechanisms</li>
            </ul>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};