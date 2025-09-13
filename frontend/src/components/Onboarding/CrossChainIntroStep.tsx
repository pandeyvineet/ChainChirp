import React, { useState, useEffect } from 'react';
import { OnboardingStep } from '../../types/onboarding';
import { onboardingService } from '../../services/OnboardingService';

interface CrossChainIntroStepProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

interface Chain {
  id: string;
  name: string;
  icon: string;
  description: string;
  gasToken: string;
  avgFee: string;
  speed: string;
  ecosystem: string[];
}

export const CrossChainIntroStep: React.FC<CrossChainIntroStepProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [selectedChains, setSelectedChains] = useState<string[]>(['polygon']);
  const [showBridgeDemo, setShowBridgeDemo] = useState(false);
  const [bridgeStep, setBridgeStep] = useState(0);
  const [hasCompletedDemo, setHasCompletedDemo] = useState(false);

  const supportedChains: Chain[] = [
    {
      id: 'polygon',
      name: 'Polygon',
      icon: '🟣',
      description: 'Fast and cheap transactions, perfect for social media',
      gasToken: 'MATIC',
      avgFee: '$0.01',
      speed: '2 seconds',
      ecosystem: ['DeFi', 'Gaming', 'NFTs', 'Social']
    },
    {
      id: 'ethereum',
      name: 'Ethereum',
      icon: '⟠',
      description: 'The original smart contract platform with largest ecosystem',
      gasToken: 'ETH',
      avgFee: '$5-50',
      speed: '15 seconds',
      ecosystem: ['DeFi', 'NFTs', 'DAOs', 'Enterprise']
    },
    {
      id: 'bsc',
      name: 'Binance Smart Chain',
      icon: '🟡',
      description: 'High performance blockchain with low fees',
      gasToken: 'BNB',
      avgFee: '$0.20',
      speed: '3 seconds',
      ecosystem: ['DeFi', 'Gaming', 'Trading']
    },
    {
      id: 'solana',
      name: 'Solana',
      icon: '🟢',
      description: 'Ultra-fast blockchain with minimal fees',
      gasToken: 'SOL',
      avgFee: '$0.001',
      speed: '0.4 seconds',
      ecosystem: ['DeFi', 'NFTs', 'Web3 Apps']
    },
    {
      id: 'arbitrum',
      name: 'Arbitrum',
      icon: '🔵',
      description: 'Ethereum Layer 2 with lower costs',
      gasToken: 'ETH',
      avgFee: '$0.50',
      speed: '1 second',
      ecosystem: ['DeFi', 'Gaming', 'NFTs']
    }
  ];

  const bridgeSteps = [
    {
      title: 'Select Source Chain',
      description: 'Choose which blockchain your tokens are currently on',
      action: 'Select Ethereum as source'
    },
    {
      title: 'Select Destination Chain',
      description: 'Choose where you want to send your tokens',
      action: 'Select Polygon as destination'
    },
    {
      title: 'Enter Amount',
      description: 'Specify how many tokens to bridge',
      action: 'Enter 100 tokens'
    },
    {
      title: 'Review & Confirm',
      description: 'Check the details and estimated fees',
      action: 'Confirm transaction'
    },
    {
      title: 'Bridge in Progress',
      description: 'Your tokens are being transferred between chains',
      action: 'Wait for confirmation'
    },
    {
      title: 'Complete!',
      description: 'Your tokens are now available on the destination chain',
      action: 'Tokens received'
    }
  ];

  useEffect(() => {
    onValidationDataChange({
      crossChainUnderstood: hasCompletedDemo || selectedChains.length > 1,
      selectedChains,
      demoCompleted: hasCompletedDemo
    });
  }, [selectedChains, hasCompletedDemo, onValidationDataChange]);

  const handleChainToggle = (chainId: string) => {
    setSelectedChains(prev => {
      if (prev.includes(chainId)) {
        return prev.filter(id => id !== chainId);
      } else {
        return [...prev, chainId];
      }
    });
  };

  const startBridgeDemo = () => {
    setShowBridgeDemo(true);
    setBridgeStep(0);
  };

  const nextBridgeStep = () => {
    if (bridgeStep < bridgeSteps.length - 1) {
      setBridgeStep(bridgeStep + 1);
    } else {
      setShowBridgeDemo(false);
      setHasCompletedDemo(true);
    }
  };

  if (hasCompletedDemo) {
    return (
      <div className="text-center py-8">
        <div className="text-6xl mb-4">🌉</div>
        <h3 className="text-2xl font-bold text-gray-900 mb-4">
          Cross-Chain Mastery Achieved!
        </h3>
        <p className="text-gray-600 mb-6">
          You now understand how to move tokens between different blockchains seamlessly.
        </p>
        
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
          <h4 className="font-medium text-blue-900 mb-3">What You've Learned</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-blue-800">
            <div className="flex items-start">
              <span className="text-blue-500 mr-2">🌐</span>
              <span>How different blockchains work together</span>
            </div>
            <div className="flex items-start">
              <span className="text-green-500 mr-2">🔄</span>
              <span>How to bridge tokens between chains</span>
            </div>
            <div className="flex items-start">
              <span className="text-purple-500 mr-2">💰</span>
              <span>Understanding fees and transaction times</span>
            </div>
            <div className="flex items-start">
              <span className="text-orange-500 mr-2">🎯</span>
              <span>Choosing the right chain for your needs</span>
            </div>
          </div>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h4 className="font-medium text-green-900 mb-2">Ready for Multi-Chain Web3!</h4>
          <p className="text-sm text-green-800">
            You can now use your tokens across multiple blockchains and access the best features of each ecosystem.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cross-Chain Explanation */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-blue-900">What is Cross-Chain?</h3>
            <p className="mt-2 text-sm text-blue-800">
              {onboardingService.getSimplifiedExplanation('cross_chain')}
            </p>
            <div className="mt-3 text-sm text-blue-800 space-y-1">
              <p>• <strong>Freedom:</strong> Use any blockchain that suits your needs</p>
              <p>• <strong>Optimization:</strong> Choose fast chains for quick actions, secure chains for storage</p>
              <p>• <strong>Ecosystem Access:</strong> Access unique features and communities on each chain</p>
            </div>
          </div>
        </div>
      </div>

      {/* Supported Chains */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Supported Blockchains</h3>
        <p className="text-sm text-gray-600 mb-4">
          Select the blockchains you'd like to use. You can always add more later.
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {supportedChains.map((chain) => (
            <div
              key={chain.id}
              className={`border rounded-lg p-4 cursor-pointer transition-all ${
                selectedChains.includes(chain.id)
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
              }`}
              onClick={() => handleChainToggle(chain.id)}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center">
                  <span className="text-2xl mr-3">{chain.icon}</span>
                  <div>
                    <h4 className="font-semibold text-gray-900">{chain.name}</h4>
                    <p className="text-xs text-gray-600">{chain.gasToken}</p>
                  </div>
                </div>
                {selectedChains.includes(chain.id) && (
                  <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>

              <p className="text-sm text-gray-700 mb-3">{chain.description}</p>

              <div className="space-y-1 text-xs text-gray-600">
                <div className="flex justify-between">
                  <span>Avg Fee:</span>
                  <span className="font-medium">{chain.avgFee}</span>
                </div>
                <div className="flex justify-between">
                  <span>Speed:</span>
                  <span className="font-medium">{chain.speed}</span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-200">
                <p className="text-xs text-gray-600 mb-1">Popular for:</p>
                <div className="flex flex-wrap gap-1">
                  {chain.ecosystem.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bridge Demo */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Try Cross-Chain Bridging</h3>
          {!showBridgeDemo && (
            <button
              onClick={startBridgeDemo}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm"
            >
              Start Demo
            </button>
          )}
        </div>

        {!showBridgeDemo ? (
          <div className="text-center py-8">
            <div className="text-4xl mb-4">🌉</div>
            <p className="text-gray-600 mb-4">
              Learn how to move your tokens between different blockchains with our interactive demo.
            </p>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-sm text-yellow-800">
                <strong>Demo Mode:</strong> This is a safe simulation. No real tokens will be moved.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Progress Bar */}
            <div className="mb-6">
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span>Step {bridgeStep + 1} of {bridgeSteps.length}</span>
                <span>{Math.round(((bridgeStep + 1) / bridgeSteps.length) * 100)}% Complete</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${((bridgeStep + 1) / bridgeSteps.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Current Step */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-semibold text-blue-900 mb-2">
                {bridgeSteps[bridgeStep].title}
              </h4>
              <p className="text-sm text-blue-800 mb-3">
                {bridgeSteps[bridgeStep].description}
              </p>
              
              {bridgeStep < 4 && (
                <div className="bg-white rounded p-3 border border-blue-200">
                  <p className="text-sm font-medium text-gray-900 mb-2">Action Required:</p>
                  <p className="text-sm text-gray-700">{bridgeSteps[bridgeStep].action}</p>
                </div>
              )}

              {bridgeStep === 4 && (
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                  <p className="text-sm text-blue-800">Processing transaction...</p>
                </div>
              )}

              {bridgeStep === 5 && (
                <div className="text-center">
                  <div className="text-green-600 mb-2">
                    <svg className="w-8 h-8 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <p className="text-sm text-green-800 font-medium">Bridge completed successfully!</p>
                </div>
              )}
            </div>

            {/* Navigation */}
            <div className="flex justify-between">
              <button
                onClick={() => setShowBridgeDemo(false)}
                className="text-gray-500 hover:text-gray-700 text-sm"
              >
                Exit Demo
              </button>
              <button
                onClick={nextBridgeStep}
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
              >
                {bridgeStep === bridgeSteps.length - 1 ? 'Complete Demo' : 'Next Step'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Chain Comparison */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-3">Chain Comparison</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2">Chain</th>
                <th className="text-left py-2">Speed</th>
                <th className="text-left py-2">Cost</th>
                <th className="text-left py-2">Best For</th>
              </tr>
            </thead>
            <tbody className="space-y-1">
              {supportedChains.map((chain) => (
                <tr key={chain.id} className="border-b border-gray-100">
                  <td className="py-2">
                    <div className="flex items-center">
                      <span className="mr-2">{chain.icon}</span>
                      <span className="font-medium">{chain.name}</span>
                    </div>
                  </td>
                  <td className="py-2 text-gray-600">{chain.speed}</td>
                  <td className="py-2 text-gray-600">{chain.avgFee}</td>
                  <td className="py-2 text-gray-600">{chain.ecosystem[0]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Benefits */}
      <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2">🚀 Cross-Chain Benefits</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-700">
          <div className="flex items-start">
            <span className="text-green-500 mr-2">💰</span>
            <span>Choose the cheapest chain for transactions</span>
          </div>
          <div className="flex items-start">
            <span className="text-blue-500 mr-2">⚡</span>
            <span>Use the fastest chain when speed matters</span>
          </div>
          <div className="flex items-start">
            <span className="text-purple-500 mr-2">🌐</span>
            <span>Access unique features on each blockchain</span>
          </div>
          <div className="flex items-start">
            <span className="text-orange-500 mr-2">🔄</span>
            <span>Move assets freely between ecosystems</span>
          </div>
        </div>
      </div>
    </div>
  );
};