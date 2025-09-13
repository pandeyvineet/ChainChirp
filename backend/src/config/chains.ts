import { ChainConfig, ChainId } from '../types/content';

export const DEFAULT_CHAIN_CONFIGS: ChainConfig[] = [
  {
    chainId: ChainId.ETHEREUM,
    name: 'Ethereum Mainnet',
    rpcUrl: process.env.ETHEREUM_RPC_URL || 'https://eth-mainnet.alchemyapi.io/v2/your-api-key',
    contractAddress: process.env.ETHEREUM_CONTRACT_ADDRESS || '0x1234567890123456789012345678901234567890',
    startBlock: parseInt(process.env.ETHEREUM_START_BLOCK || '18000000'),
    blockConfirmations: 12,
    enabled: process.env.ETHEREUM_ENABLED !== 'false'
  },
  {
    chainId: ChainId.BSC,
    name: 'Binance Smart Chain',
    rpcUrl: process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org',
    contractAddress: process.env.BSC_CONTRACT_ADDRESS || '0x2345678901234567890123456789012345678901',
    startBlock: parseInt(process.env.BSC_START_BLOCK || '30000000'),
    blockConfirmations: 15,
    enabled: process.env.BSC_ENABLED !== 'false'
  },
  {
    chainId: ChainId.POLYGON,
    name: 'Polygon',
    rpcUrl: process.env.POLYGON_RPC_URL || 'https://polygon-rpc.com',
    contractAddress: process.env.POLYGON_CONTRACT_ADDRESS || '0x3456789012345678901234567890123456789012',
    startBlock: parseInt(process.env.POLYGON_START_BLOCK || '45000000'),
    blockConfirmations: 20,
    enabled: process.env.POLYGON_ENABLED !== 'false'
  },
  {
    chainId: ChainId.SOLANA,
    name: 'Solana',
    rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    contractAddress: process.env.SOLANA_PROGRAM_ID || 'SoLaNaProgramId1234567890123456789012345678',
    startBlock: parseInt(process.env.SOLANA_START_SLOT || '150000000'),
    blockConfirmations: 32,
    enabled: process.env.SOLANA_ENABLED !== 'false'
  }
];

export const REDIS_CONFIG = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  db: parseInt(process.env.REDIS_DB || '0'),
  keyPrefix: process.env.REDIS_KEY_PREFIX || 'social_platform:'
};

export const AGGREGATOR_CONFIG = {
  maxConcurrentChains: parseInt(process.env.MAX_CONCURRENT_CHAINS || '4'),
  defaultPostLimit: parseInt(process.env.DEFAULT_POST_LIMIT || '50'),
  maxPostLimit: parseInt(process.env.MAX_POST_LIMIT || '1000'),
  eventListenerRetryDelay: parseInt(process.env.EVENT_LISTENER_RETRY_DELAY || '5000'),
  healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL || '30000'),
  cacheDefaultTTL: parseInt(process.env.CACHE_DEFAULT_TTL || '300'),
  cachePostTTL: parseInt(process.env.CACHE_POST_TTL || '3600'),
  cacheUserContentTTL: parseInt(process.env.CACHE_USER_CONTENT_TTL || '600'),
  cacheSearchTTL: parseInt(process.env.CACHE_SEARCH_TTL || '180')
};