export enum BridgeProtocol {
  CHAINLINK_CCIP = 0,
  PORTAL_BRIDGE = 1,
  BINANCE_BRIDGE = 2,
  ACROSS_PROTOCOL = 3
}

export enum BridgeStatus {
  PENDING = 0,
  IN_PROGRESS = 1,
  COMPLETED = 2,
  FAILED = 3,
  CANCELLED = 4
}

export interface BridgeOperation {
  operationId: string;
  user: string;
  token: string;
  amount: string;
  sourceChainId: number;
  destinationChainId: number;
  protocol: BridgeProtocol;
  status: BridgeStatus;
  timestamp: number;
  completedAt: number;
  externalTxHash: string;
  failureReason: string;
}

export interface BridgeConfig {
  protocol: BridgeProtocol;
  protocolAddress: string;
  supportedChains: number[];
  minAmount: string;
  maxAmount: string;
  fee: string;
  active: boolean;
}

export interface BridgeEstimate {
  fee: string;
  estimatedTime: number; // in minutes
  gasLimit: string;
  success: boolean;
  error?: string;
}

export interface ChainInfo {
  chainId: number;
  name: string;
  symbol: string;
  rpcUrl: string;
  blockExplorer: string;
  icon: string;
  isTestnet: boolean;
}

export interface TokenInfo {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  balance: string;
  icon?: string;
}

export interface BridgeFormData {
  sourceChain: number;
  destinationChain: number;
  token: string;
  amount: string;
  protocol: BridgeProtocol;
  recipientAddress?: string;
}

export interface BridgeNotification {
  id: string;
  operationId: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
}

export const SUPPORTED_CHAINS: ChainInfo[] = [
  {
    chainId: 1,
    name: 'Ethereum',
    symbol: 'ETH',
    rpcUrl: 'https://mainnet.infura.io/v3/',
    blockExplorer: 'https://etherscan.io',
    icon: '/icons/ethereum.svg',
    isTestnet: false
  },
  {
    chainId: 137,
    name: 'Polygon',
    symbol: 'MATIC',
    rpcUrl: 'https://polygon-rpc.com',
    blockExplorer: 'https://polygonscan.com',
    icon: '/icons/polygon.svg',
    isTestnet: false
  },
  {
    chainId: 56,
    name: 'BSC',
    symbol: 'BNB',
    rpcUrl: 'https://bsc-dataseed.binance.org',
    blockExplorer: 'https://bscscan.com',
    icon: '/icons/bsc.svg',
    isTestnet: false
  },
  {
    chainId: 42161,
    name: 'Arbitrum',
    symbol: 'ETH',
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    blockExplorer: 'https://arbiscan.io',
    icon: '/icons/arbitrum.svg',
    isTestnet: false
  },
  {
    chainId: 101,
    name: 'Solana',
    symbol: 'SOL',
    rpcUrl: 'https://api.mainnet-beta.solana.com',
    blockExplorer: 'https://explorer.solana.com',
    icon: '/icons/solana.svg',
    isTestnet: false
  }
];

export const BRIDGE_PROTOCOL_NAMES: Record<BridgeProtocol, string> = {
  [BridgeProtocol.CHAINLINK_CCIP]: 'Chainlink CCIP',
  [BridgeProtocol.PORTAL_BRIDGE]: 'Portal Bridge',
  [BridgeProtocol.BINANCE_BRIDGE]: 'Binance Bridge',
  [BridgeProtocol.ACROSS_PROTOCOL]: 'Across Protocol'
};

export const BRIDGE_STATUS_LABELS: Record<BridgeStatus, string> = {
  [BridgeStatus.PENDING]: 'Pending',
  [BridgeStatus.IN_PROGRESS]: 'In Progress',
  [BridgeStatus.COMPLETED]: 'Completed',
  [BridgeStatus.FAILED]: 'Failed',
  [BridgeStatus.CANCELLED]: 'Cancelled'
};