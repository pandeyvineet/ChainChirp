import { useState, useEffect, useCallback } from 'react';
import { useAccount, useContractRead, useContractWrite, usePrepareContractWrite, useWaitForTransaction } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { 
  BridgeOperation, 
  BridgeConfig, 
  BridgeProtocol, 
  BridgeStatus, 
  BridgeEstimate, 
  BridgeFormData,
  BridgeNotification,
  TokenInfo,
  SUPPORTED_CHAINS
} from '../types/bridge';

// Mock ABI for BridgeManager contract
const BRIDGE_MANAGER_ABI = [
  {
    name: 'initiateBridge',
    type: 'function',
    stateMutability: 'payable',
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'destinationChainId', type: 'uint256' },
      { name: 'protocol', type: 'uint8' },
      { name: 'bridgeData', type: 'bytes' }
    ],
    outputs: [{ name: 'operationId', type: 'bytes32' }]
  },
  {
    name: 'getBridgeOperation',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'operationId', type: 'bytes32' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'operationId', type: 'bytes32' },
          { name: 'user', type: 'address' },
          { name: 'token', type: 'address' },
          { name: 'amount', type: 'uint256' },
          { name: 'sourceChainId', type: 'uint256' },
          { name: 'destinationChainId', type: 'uint256' },
          { name: 'protocol', type: 'uint8' },
          { name: 'status', type: 'uint8' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'completedAt', type: 'uint256' },
          { name: 'externalTxHash', type: 'bytes32' },
          { name: 'failureReason', type: 'string' }
        ]
      }
    ]
  },
  {
    name: 'getUserBridgeOperations',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'user', type: 'address' }],
    outputs: [{ name: '', type: 'bytes32[]' }]
  },
  {
    name: 'estimateBridgeFee',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'destinationChainId', type: 'uint256' },
      { name: 'protocol', type: 'uint8' }
    ],
    outputs: [{ name: '', type: 'uint256' }]
  },
  {
    name: 'getBridgeConfig',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'protocol', type: 'uint8' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'protocol', type: 'uint8' },
          { name: 'protocolAddress', type: 'address' },
          { name: 'supportedChains', type: 'uint256[]' },
          { name: 'minAmount', type: 'uint256' },
          { name: 'maxAmount', type: 'uint256' },
          { name: 'fee', type: 'uint256' },
          { name: 'active', type: 'bool' }
        ]
      }
    ]
  },
  {
    name: 'cancelBridge',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'operationId', type: 'bytes32' }]
  },
  {
    name: 'retryBridge',
    type: 'function',
    stateMutability: 'payable',
    inputs: [{ name: 'operationId', type: 'bytes32' }]
  }
] as const;

const BRIDGE_MANAGER_ADDRESS = '0x1234567890123456789012345678901234567890'; // Mock address

export const useBridge = () => {
  const { address } = useAccount();
  const [bridgeOperations, setBridgeOperations] = useState<BridgeOperation[]>([]);
  const [notifications, setNotifications] = useState<BridgeNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get user's bridge operations
  const { data: userOperationIds } = useContractRead({
    address: BRIDGE_MANAGER_ADDRESS,
    abi: BRIDGE_MANAGER_ABI,
    functionName: 'getUserBridgeOperations',
    args: address ? [address] : undefined,
    enabled: !!address,
  });

  // Load bridge operations details
  useEffect(() => {
    const loadBridgeOperations = async () => {
      if (!userOperationIds || userOperationIds.length === 0) {
        setBridgeOperations([]);
        return;
      }

      setIsLoading(true);
      try {
        // In a real implementation, you would batch these calls
        const operations: BridgeOperation[] = [];
        for (const operationId of userOperationIds) {
          // Mock operation data for now
          const mockOperation: BridgeOperation = {
            operationId: operationId as string,
            user: address || '',
            token: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174', // USDC
            amount: '1000000000', // 1000 USDC
            sourceChainId: 137, // Polygon
            destinationChainId: 1, // Ethereum
            protocol: BridgeProtocol.CHAINLINK_CCIP,
            status: BridgeStatus.COMPLETED,
            timestamp: Date.now() - 3600000, // 1 hour ago
            completedAt: Date.now() - 1800000, // 30 minutes ago
            externalTxHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            failureReason: ''
          };
          operations.push(mockOperation);
        }
        setBridgeOperations(operations);
      } catch (err) {
        setError('Failed to load bridge operations');
        console.error('Error loading bridge operations:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadBridgeOperations();
  }, [userOperationIds, address]);

  // Estimate bridge fee
  const estimateBridgeFee = useCallback(async (
    token: string,
    amount: string,
    destinationChainId: number,
    protocol: BridgeProtocol
  ): Promise<BridgeEstimate> => {
    try {
      setIsLoading(true);
      
      // Mock estimation for now
      const mockEstimate: BridgeEstimate = {
        fee: '0.001', // 0.001 ETH
        estimatedTime: protocol === BridgeProtocol.CHAINLINK_CCIP ? 15 : 30, // minutes
        gasLimit: '200000',
        success: true
      };

      // Add some variation based on protocol and chains
      if (protocol === BridgeProtocol.PORTAL_BRIDGE) {
        mockEstimate.fee = '0.002';
        mockEstimate.estimatedTime = 45;
      }

      if (destinationChainId === 101) { // Solana
        mockEstimate.estimatedTime = 60;
      }

      return mockEstimate;
    } catch (err) {
      return {
        fee: '0',
        estimatedTime: 0,
        gasLimit: '0',
        success: false,
        error: 'Failed to estimate bridge fee'
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Prepare bridge transaction
  const { config: bridgeConfig } = usePrepareContractWrite({
    address: BRIDGE_MANAGER_ADDRESS,
    abi: BRIDGE_MANAGER_ABI,
    functionName: 'initiateBridge',
    enabled: false, // Will be enabled when needed
  });

  const { 
    data: bridgeData, 
    write: writeBridge, 
    isLoading: isBridgeLoading 
  } = useContractWrite(bridgeConfig);

  const { isLoading: isBridgeConfirming } = useWaitForTransaction({
    hash: bridgeData?.hash,
    onSuccess: (data) => {
      addNotification({
        type: 'success',
        title: 'Bridge Initiated',
        message: 'Your bridge operation has been initiated successfully',
        operationId: 'temp-id' // Would get from event logs
      });
    },
    onError: (error) => {
      addNotification({
        type: 'error',
        title: 'Bridge Failed',
        message: error.message || 'Bridge operation failed',
        operationId: 'temp-id'
      });
    }
  });

  // Initiate bridge operation
  const initiateBridge = useCallback(async (formData: BridgeFormData) => {
    try {
      setError(null);
      setIsLoading(true);

      // Validate form data
      if (!formData.token || !formData.amount || !formData.destinationChain) {
        throw new Error('Missing required bridge parameters');
      }

      const amountWei = parseEther(formData.amount);
      const bridgeData = formData.recipientAddress 
        ? formData.recipientAddress 
        : address || '0x0';

      // For now, just simulate the bridge operation
      const mockOperationId = `0x${Date.now().toString(16)}`;
      
      const newOperation: BridgeOperation = {
        operationId: mockOperationId,
        user: address || '',
        token: formData.token,
        amount: amountWei.toString(),
        sourceChainId: formData.sourceChain,
        destinationChainId: formData.destinationChain,
        protocol: formData.protocol,
        status: BridgeStatus.PENDING,
        timestamp: Date.now(),
        completedAt: 0,
        externalTxHash: '',
        failureReason: ''
      };

      setBridgeOperations(prev => [newOperation, ...prev]);

      addNotification({
        type: 'info',
        title: 'Bridge Initiated',
        message: `Bridge operation ${mockOperationId.slice(0, 10)}... has been initiated`,
        operationId: mockOperationId
      });

      // Simulate status updates
      setTimeout(() => {
        setBridgeOperations(prev => 
          prev.map(op => 
            op.operationId === mockOperationId 
              ? { ...op, status: BridgeStatus.IN_PROGRESS }
              : op
          )
        );
        
        addNotification({
          type: 'info',
          title: 'Bridge In Progress',
          message: `Bridge operation ${mockOperationId.slice(0, 10)}... is now in progress`,
          operationId: mockOperationId
        });
      }, 2000);

      setTimeout(() => {
        setBridgeOperations(prev => 
          prev.map(op => 
            op.operationId === mockOperationId 
              ? { 
                  ...op, 
                  status: BridgeStatus.COMPLETED,
                  completedAt: Date.now(),
                  externalTxHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890'
                }
              : op
          )
        );
        
        addNotification({
          type: 'success',
          title: 'Bridge Completed',
          message: `Bridge operation ${mockOperationId.slice(0, 10)}... completed successfully`,
          operationId: mockOperationId
        });
      }, 10000);

      return mockOperationId;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Bridge operation failed';
      setError(errorMessage);
      addNotification({
        type: 'error',
        title: 'Bridge Failed',
        message: errorMessage,
        operationId: 'error'
      });
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  // Cancel bridge operation
  const cancelBridge = useCallback(async (operationId: string) => {
    try {
      setIsLoading(true);
      
      // Update local state
      setBridgeOperations(prev => 
        prev.map(op => 
          op.operationId === operationId 
            ? { ...op, status: BridgeStatus.CANCELLED }
            : op
        )
      );

      addNotification({
        type: 'warning',
        title: 'Bridge Cancelled',
        message: `Bridge operation ${operationId.slice(0, 10)}... has been cancelled`,
        operationId
      });
    } catch (err) {
      setError('Failed to cancel bridge operation');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Retry bridge operation
  const retryBridge = useCallback(async (operationId: string) => {
    try {
      setIsLoading(true);
      
      // Update local state
      setBridgeOperations(prev => 
        prev.map(op => 
          op.operationId === operationId 
            ? { ...op, status: BridgeStatus.PENDING, failureReason: '' }
            : op
        )
      );

      addNotification({
        type: 'info',
        title: 'Bridge Retry',
        message: `Retrying bridge operation ${operationId.slice(0, 10)}...`,
        operationId
      });

      // Simulate retry process
      setTimeout(() => {
        setBridgeOperations(prev => 
          prev.map(op => 
            op.operationId === operationId 
              ? { ...op, status: BridgeStatus.IN_PROGRESS }
              : op
          )
        );
      }, 2000);
    } catch (err) {
      setError('Failed to retry bridge operation');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Get supported tokens for a chain
  const getSupportedTokens = useCallback((chainId: number): TokenInfo[] => {
    // Mock token data
    const mockTokens: Record<number, TokenInfo[]> = {
      1: [ // Ethereum
        {
          address: '0xA0b86a33E6441b8435b662303c0f098C8c8c8c8c',
          symbol: 'USDC',
          name: 'USD Coin',
          decimals: 6,
          balance: '1000.0',
          icon: '/icons/usdc.svg'
        },
        {
          address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
          symbol: 'USDT',
          name: 'Tether USD',
          decimals: 6,
          balance: '500.0',
          icon: '/icons/usdt.svg'
        }
      ],
      137: [ // Polygon
        {
          address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
          symbol: 'USDC',
          name: 'USD Coin',
          decimals: 6,
          balance: '2000.0',
          icon: '/icons/usdc.svg'
        }
      ]
    };

    return mockTokens[chainId] || [];
  }, []);

  // Add notification
  const addNotification = useCallback((notification: Omit<BridgeNotification, 'id' | 'timestamp' | 'read'>) => {
    const newNotification: BridgeNotification = {
      ...notification,
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
      read: false
    };
    
    setNotifications(prev => [newNotification, ...prev]);
  }, []);

  // Mark notification as read
  const markNotificationRead = useCallback((id: string) => {
    setNotifications(prev => 
      prev.map(notif => 
        notif.id === id ? { ...notif, read: true } : notif
      )
    );
  }, []);

  // Clear all notifications
  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  return {
    // State
    bridgeOperations,
    notifications,
    isLoading: isLoading || isBridgeLoading || isBridgeConfirming,
    error,

    // Actions
    initiateBridge,
    cancelBridge,
    retryBridge,
    estimateBridgeFee,
    getSupportedTokens,

    // Notifications
    addNotification,
    markNotificationRead,
    clearNotifications,

    // Utils
    supportedChains: SUPPORTED_CHAINS
  };
};