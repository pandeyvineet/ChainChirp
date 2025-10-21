import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { polygon, polygonMumbai, mainnet, sepolia } from 'wagmi/chains';

export const wagmiConfig = getDefaultConfig({
  appName: 'Decentralized Social Platform',
  projectId: process.env.VITE_WALLETCONNECT_PROJECT_ID || 'your-project-id',
  chains: [
    polygon,
    polygonMumbai,
    mainnet,
    sepolia,
  ],
  ssr: false,
});

export const SUPPORTED_CHAINS = {
  POLYGON: polygon.id,
  POLYGON_MUMBAI: polygonMumbai.id,
  ETHEREUM: mainnet.id,
  SEPOLIA: sepolia.id,
} as const;

export const CONTRACT_ADDRESSES: Record<number, {
  SOCIAL_PLATFORM: string;
  PLATFORM_TOKEN: string;
  CONTENT_NFT: string;
  STAKING_MANAGER: string;
  CONTENT_MARKETPLACE: string;
  BRIDGE_MANAGER: string;
}> = {
  [polygon.id]: {
    SOCIAL_PLATFORM: process.env.VITE_SOCIAL_PLATFORM_POLYGON || '',
    PLATFORM_TOKEN: process.env.VITE_PLATFORM_TOKEN_POLYGON || '',
    CONTENT_NFT: process.env.VITE_CONTENT_NFT_POLYGON || '',
    STAKING_MANAGER: process.env.VITE_STAKING_MANAGER_POLYGON || '',
    CONTENT_MARKETPLACE: process.env.VITE_CONTENT_MARKETPLACE_POLYGON || '',
    BRIDGE_MANAGER: process.env.VITE_BRIDGE_MANAGER_POLYGON || '',
  },
  [polygonMumbai.id]: {
    SOCIAL_PLATFORM: process.env.VITE_SOCIAL_PLATFORM_MUMBAI || '',
    PLATFORM_TOKEN: process.env.VITE_PLATFORM_TOKEN_MUMBAI || '',
    CONTENT_NFT: process.env.VITE_CONTENT_NFT_MUMBAI || '',
    STAKING_MANAGER: process.env.VITE_STAKING_MANAGER_MUMBAI || '',
    CONTENT_MARKETPLACE: process.env.VITE_CONTENT_MARKETPLACE_MUMBAI || '',
    BRIDGE_MANAGER: process.env.VITE_BRIDGE_MANAGER_MUMBAI || '',
  },
};