import React, { useState, useEffect } from 'react';
import { OnboardingStep } from '../../types/onboarding';
import { onboardingService } from '../../services/OnboardingService';

interface StakingIntroStepProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

export const StakingIntroStep: React.FC<StakingIntroStepProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [selectedPool, setSelectedPool] = useState<string | null>(null);
  const [stakeAmount, setStakeAmount] = useState('');
  const [hasStaked, setHasStaked] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [isStaking, setIsStaking] = useState(false);

  const stakingPools = [
    {
      id: 'basic',
      name: 'Basic Pool',
      apy: '12%',
      lockPeriod: '30 days',
      minStake: 100,
      description: 'Perfect for beginners with flexible terms',
      risk: 'Low',
      features: ['Daily rewards', 'Early withdrawal option', 'Beginner friendly']
    },
    {
      id: 'premium',
      name: 'Premium Pool',
      apy: '25%',
      lockPeriod: '90 days',
      minStake: 500,
      description: 'Higher rewards for committed stakers',
      risk: 'Medium',
      features: ['Higher APY', 'NFT bonus multipliers', 'Governance voting']
    },
    {
      id: 'elite',
      name: 'Elite Pool',
      apy: '40%',
      lockPeriod: '180 days',
      minStake: 1000,
      description: 'Maximum rewards for long-term holders',
      risk: 'Medium',
      features: ['Maximum APY', 'Exclusive NFT rewards', 'Priority support']
    }
  ];

  useEffect(() => {
    onValidationDataChange({
      stakingUnderstood: hasStaked || selectedPool !== null,
      selectedPool,
      stakeAmount: parseFloat(stakeAmount) || 0,
      hasStaked
    });
  }, [selectedPool, stakeAmount, hasStaked, onValidationDataChange]);

  const calculateRewards = (amount: number, apy: string, days: number) => {
    const apyNumber = parseFloat(apy.replace('%', '')) / 100;
    const dailyRate = apyNumber / 365;
    return amount * dailyRate * days;
  };

  const handleStake = async () => {
    if (!selectedPool || !stakeAmount) return;

    setIsStaking(true);
    try {
      // Simulate staking transaction
      await new Promise(resolve => setTimeout(resolve, 2000));
      setHasStaked(true);
    } catch (error) {
      console.error('Error staking:', error);
    } finally {
      setIsStaking(false);
    }
  };

  const selectedPoolData = stakingPools.find(pool => pool.id === selectedPool);

  if (hasStaked) {
    return (
      <div className="text-center py-8">
        <div className="text-6xl mb-4">🎉</div>
        <h3 className="text-2xl font-bold text-gray-900 mb-4">
          Congratulations! You're now staking!
        </h3>
        <p className="text-gray-600 mb-6">
          Your tokens are now working for you, earning rewards automatically.
        </p>
        
        <div className="bg-green-50 border border-green-200 rounded-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-sm text-green-600 font-medium">Staked Amount</p>
              <p className="text-2xl font-bold text-green-900">{stakeAmount} tokens</p>
            </div>
            <div>
              <p className="text-sm text-green-600 font-medium">Expected APY</p>
              <p className="text-2xl font-bold text-green-900">{selectedPoolData?.apy}</p>
            </div>
            <div>
              <p className="text-sm text-green-600 font-medium">Lock Period</p>
              <p className="text-2xl font-bold text-green-900">{selectedPoolData?.lockPeriod}</p>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-medium text-blue-900 mb-2">What happens next?</h4>
          <ul className="text-sm text-blue-800 text-left space-y-1">
            <li>• Your rewards will accumulate daily</li>
            <li>• You can track your earnings in the staking dashboard</li>
            <li>• Rewards can be claimed or compounded</li>
            <li>• Your staked tokens help secure the network</li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Staking Explanation */}
      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-purple-900">What is Staking?</h3>
            <p className="mt-2 text-sm text-purple-800">
              {onboardingService.getSimplifiedExplanation('staking')}
            </p>
            <div className="mt-3 text-sm text-purple-800 space-y-1">
              <p>• <strong>Earn Passive Income:</strong> Your tokens work for you 24/7</p>
              <p>• <strong>Support the Network:</strong> Help secure the blockchain</p>
              <p>• <strong>Compound Growth:</strong> Reinvest rewards for exponential gains</p>
            </div>
          </div>
        </div>
      </div>

      {/* Staking Pools */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Choose a Staking Pool</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {stakingPools.map((pool) => (
            <div
              key={pool.id}
              className={`border rounded-lg p-4 cursor-pointer transition-all ${
                selectedPool === pool.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
              }`}
              onClick={() => setSelectedPool(pool.id)}
            >
              <div className="text-center mb-3">
                <h4 className="font-semibold text-gray-900 mb-1">{pool.name}</h4>
                <div className="text-2xl font-bold text-blue-600 mb-1">{pool.apy}</div>
                <p className="text-sm text-gray-600">{pool.description}</p>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Lock Period:</span>
                  <span className="font-medium">{pool.lockPeriod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Min Stake:</span>
                  <span className="font-medium">{pool.minStake} tokens</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Risk Level:</span>
                  <span className={`font-medium ${
                    pool.risk === 'Low' ? 'text-green-600' : 
                    pool.risk === 'Medium' ? 'text-yellow-600' : 'text-red-600'
                  }`}>
                    {pool.risk}
                  </span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-200">
                <p className="text-xs text-gray-600 mb-2">Features:</p>
                <ul className="text-xs text-gray-700 space-y-1">
                  {pool.features.map((feature, index) => (
                    <li key={index} className="flex items-center">
                      <svg className="w-3 h-3 text-green-500 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Staking Amount Input */}
      {selectedPool && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Stake Your Tokens</h3>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Amount to Stake
            </label>
            <div className="relative">
              <input
                type="number"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(e.target.value)}
                min={selectedPoolData?.minStake}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder={`Minimum ${selectedPoolData?.minStake} tokens`}
              />
              <div className="absolute right-3 top-2 text-sm text-gray-500">
                tokens
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Available balance: 1,000 tokens
            </p>
          </div>

          {/* Rewards Calculator */}
          {stakeAmount && parseFloat(stakeAmount) >= (selectedPoolData?.minStake || 0) && (
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <h4 className="font-medium text-gray-900 mb-3">Projected Rewards</h4>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-sm text-gray-600">Daily</p>
                  <p className="font-semibold text-gray-900">
                    {calculateRewards(parseFloat(stakeAmount), selectedPoolData?.apy || '0%', 1).toFixed(2)} tokens
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Monthly</p>
                  <p className="font-semibold text-gray-900">
                    {calculateRewards(parseFloat(stakeAmount), selectedPoolData?.apy || '0%', 30).toFixed(2)} tokens
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Yearly</p>
                  <p className="font-semibold text-gray-900">
                    {calculateRewards(parseFloat(stakeAmount), selectedPoolData?.apy || '0%', 365).toFixed(2)} tokens
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Stake Button */}
          <button
            onClick={handleStake}
            disabled={!stakeAmount || parseFloat(stakeAmount) < (selectedPoolData?.minStake || 0) || isStaking}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {isStaking ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                Staking Tokens...
              </>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                Stake {stakeAmount} Tokens
              </>
            )}
          </button>
        </div>
      )}

      {/* Staking Benefits */}
      <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2">🚀 Staking Benefits</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-700">
          <div className="flex items-start">
            <span className="text-green-500 mr-2">💰</span>
            <span>Earn passive income while you sleep</span>
          </div>
          <div className="flex items-start">
            <span className="text-blue-500 mr-2">🔒</span>
            <span>Help secure the network and earn rewards</span>
          </div>
          <div className="flex items-start">
            <span className="text-purple-500 mr-2">📈</span>
            <span>Compound your earnings for exponential growth</span>
          </div>
          <div className="flex items-start">
            <span className="text-orange-500 mr-2">🎯</span>
            <span>Gain voting power in platform governance</span>
          </div>
        </div>
      </div>

      {/* Risk Disclaimer */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h4 className="font-medium text-yellow-900 mb-2">⚠️ Important Notes</h4>
        <ul className="text-sm text-yellow-800 space-y-1">
          <li>• Staked tokens are locked for the specified period</li>
          <li>• Rewards are not guaranteed and may vary</li>
          <li>• Early withdrawal may incur penalties</li>
          <li>• Only stake what you can afford to lock up</li>
        </ul>
      </div>
    </div>
  );
};