import React, { useState, useEffect } from 'react';
import { OnboardingStep } from '../../types/onboarding';
import { onboardingService } from '../../services/OnboardingService';

interface WalletSetupStepProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

export const WalletSetupStep: React.FC<WalletSetupStepProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [selectedWallet, setSelectedWallet] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const walletOptions = [
    {
      id: 'metamask',
      name: 'MetaMask',
      description: 'Most popular Web3 wallet',
      icon: '🦊',
      isInstalled: typeof window !== 'undefined' && !!(window as any).ethereum?.isMetaMask
    },
    {
      id: 'walletconnect',
      name: 'WalletConnect',
      description: 'Connect with mobile wallets',
      icon: '📱',
      isInstalled: true // Always available
    },
    {
      id: 'coinbase',
      name: 'Coinbase Wallet',
      description: 'Easy-to-use wallet from Coinbase',
      icon: '🔵',
      isInstalled: typeof window !== 'undefined' && !!(window as any).ethereum?.isCoinbaseWallet
    }
  ];

  useEffect(() => {
    onValidationDataChange({
      walletConnected: !!walletAddress,
      walletAddress,
      selectedWallet
    });
  }, [walletAddress, selectedWallet, onValidationDataChange]);

  const handleWalletConnect = async (walletId: string) => {
    setSelectedWallet(walletId);
    setIsConnecting(true);
    setConnectionError(null);

    try {
      let address: string | null = null;

      switch (walletId) {
        case 'metamask':
          address = await connectMetaMask();
          break;
        case 'walletconnect':
          address = await connectWalletConnect();
          break;
        case 'coinbase':
          address = await connectCoinbase();
          break;
        default:
          throw new Error('Unsupported wallet');
      }

      if (address) {
        setWalletAddress(address);
      }
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : 'Failed to connect wallet');
    } finally {
      setIsConnecting(false);
    }
  };

  const connectMetaMask = async (): Promise<string> => {
    if (!(window as any).ethereum?.isMetaMask) {
      throw new Error('MetaMask is not installed. Please install MetaMask first.');
    }

    const accounts = await (window as any).ethereum.request({
      method: 'eth_requestAccounts'
    });

    if (!accounts || accounts.length === 0) {
      throw new Error('No accounts found. Please unlock MetaMask.');
    }

    return accounts[0];
  };

  const connectWalletConnect = async (): Promise<string> => {
    // This would integrate with WalletConnect library
    // For demo purposes, we'll simulate the connection
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Simulate successful connection
        resolve('0x1234567890123456789012345678901234567890');
      }, 2000);
    });
  };

  const connectCoinbase = async (): Promise<string> => {
    if (!(window as any).ethereum?.isCoinbaseWallet) {
      throw new Error('Coinbase Wallet is not installed.');
    }

    const accounts = await (window as any).ethereum.request({
      method: 'eth_requestAccounts'
    });

    if (!accounts || accounts.length === 0) {
      throw new Error('No accounts found.');
    }

    return accounts[0];
  };

  const handleDisconnect = () => {
    setWalletAddress(null);
    setSelectedWallet(null);
    setConnectionError(null);
  };

  const formatAddress = (address: string): string => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <div className="space-y-6">
      {/* Wallet Explanation */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-blue-900">What is a Web3 Wallet?</h3>
            <div className="mt-2 text-sm text-blue-800">
              <p className="mb-2">
                {onboardingService.getSimplifiedExplanation('wallet')}
              </p>
              <button
                onClick={() => setShowExplanation(!showExplanation)}
                className="text-blue-600 hover:text-blue-800 underline"
              >
                {showExplanation ? 'Show less' : 'Learn more'}
              </button>
            </div>
          </div>
        </div>

        {showExplanation && (
          <div className="mt-4 pl-9 text-sm text-blue-800 space-y-2">
            <p>
              <strong>Security:</strong> Your wallet keeps your digital assets safe with private keys that only you control.
            </p>
            <p>
              <strong>Ownership:</strong> Unlike traditional accounts, you truly own your wallet and everything in it.
            </p>
            <p>
              <strong>Universal:</strong> Use the same wallet across different Web3 applications and platforms.
            </p>
          </div>
        )}
      </div>

      {/* Connection Status */}
      {walletAddress ? (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-green-900">Wallet Connected!</h3>
                <p className="text-sm text-green-800">
                  {selectedWallet && walletOptions.find(w => w.id === selectedWallet)?.name} • {formatAddress(walletAddress)}
                </p>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              className="text-sm text-green-700 hover:text-green-900 underline"
            >
              Disconnect
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Wallet Options */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-gray-900">Choose Your Wallet</h3>
            {walletOptions.map((wallet) => (
              <div
                key={wallet.id}
                className={`border rounded-lg p-4 cursor-pointer transition-all ${
                  selectedWallet === wallet.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                } ${!wallet.isInstalled ? 'opacity-50' : ''}`}
                onClick={() => wallet.isInstalled && handleWalletConnect(wallet.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <span className="text-2xl mr-3">{wallet.icon}</span>
                    <div>
                      <h4 className="font-medium text-gray-900">{wallet.name}</h4>
                      <p className="text-sm text-gray-600">{wallet.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center">
                    {!wallet.isInstalled && (
                      <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded mr-2">
                        Not Installed
                      </span>
                    )}
                    {isConnecting && selectedWallet === wallet.id ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    ) : (
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Installation Help */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">Don't have a wallet yet?</h4>
            <p className="text-sm text-gray-600 mb-3">
              We recommend MetaMask for beginners. It's free, secure, and easy to use.
            </p>
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800"
            >
              Install MetaMask
              <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
        </>
      )}

      {/* Connection Error */}
      {connectionError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Connection Failed</h3>
              <p className="text-sm text-red-700 mt-1">{connectionError}</p>
              <button
                onClick={() => selectedWallet && handleWalletConnect(selectedWallet)}
                className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Security Tips */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h4 className="font-medium text-yellow-900 mb-2">🔒 Security Tips</h4>
        <ul className="text-sm text-yellow-800 space-y-1">
          <li>• Never share your seed phrase or private keys with anyone</li>
          <li>• Always verify the website URL before connecting your wallet</li>
          <li>• Keep your wallet software updated</li>
          <li>• Use a hardware wallet for large amounts</li>
        </ul>
      </div>
    </div>
  );
};