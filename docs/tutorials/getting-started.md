# Getting Started with Decentral Social SDK

## Overview

This tutorial will guide you through integrating the Decentral Social Platform into your application. You'll learn how to set up the SDK, authenticate users, create posts, and implement cross-chain functionality.

## Prerequisites

- Node.js 16+ and npm/yarn
- Basic knowledge of React and TypeScript
- Understanding of Web3 concepts (wallets, transactions)
- MetaMask or other Web3 wallet installed

## Installation

### 1. Install the SDK

```bash
npm install @decentral-social/sdk
# or
yarn add @decentral-social/sdk
```

### 2. Install peer dependencies

```bash
npm install ethers@^6.8.0 react@^18.0.0 react-dom@^18.0.0
```

## Basic Setup

### 1. Initialize the SDK

```typescript
import { DecentralSocialSDK, ChainId } from '@decentral-social/sdk';

const sdk = new DecentralSocialSDK({
  chainId: ChainId.POLYGON,
  rpcUrl: 'https://polygon-rpc.com',
  apiUrl: 'https://api.decentral-social.com',
  contracts: {
    socialPlatform: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
    platformToken: '0x123...',
    contentNFT: '0x456...',
    stakingManager: '0x789...',
    contentMarketplace: '0xabc...',
    bridgeManager: '0xdef...',
    governance: '0x111...',
    rewardDistributor: '0x222...'
  }
});
```

### 2. Connect User Wallet

```typescript
import { ethers } from 'ethers';

async function connectWallet() {
  if (typeof window.ethereum !== 'undefined') {
    try {
      // Request account access
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      
      // Create provider and signer
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      
      // Connect to SDK
      sdk.connectSigner(signer);
      
      // Authenticate with the platform
      const authResult = await sdk.auth.connectWallet({
        walletType: 'metamask',
        message: 'Sign this message to authenticate with Decentral Social'
      });
      
      console.log('Authenticated:', authResult.user.address);
      return authResult;
    } catch (error) {
      console.error('Failed to connect wallet:', error);
    }
  } else {
    alert('Please install MetaMask!');
  }
}
```

## Creating Your First Post

### 1. Simple Text Post

```typescript
async function createTextPost() {
  try {
    const post = await sdk.posts.create({
      content: 'Hello Web3 world! 🌐',
      type: 'text',
      metadata: {
        tags: ['web3', 'social', 'blockchain']
      },
      mintAsNFT: true,
      licensingTerms: {
        allowCommercialUse: true,
        royaltyPercentage: 5
      }
    });
    
    console.log('Post created:', post.postId);
    console.log('NFT minted:', post.tokenId);
    return post;
  } catch (error) {
    console.error('Failed to create post:', error);
  }
}
```

### 2. Image Post with IPFS

```typescript
async function createImagePost(imageFile: File) {
  try {
    const post = await sdk.posts.create({
      content: 'Check out this amazing sunset! 🌅',
      type: 'image',
      media: imageFile,
      metadata: {
        tags: ['photography', 'sunset', 'nature'],
        location: 'Malibu, CA'
      },
      mintAsNFT: true,
      licensingTerms: {
        allowCommercialUse: true,
        royaltyPercentage: 10
      }
    });
    
    console.log('Image post created:', post.postId);
    return post;
  } catch (error) {
    console.error('Failed to create image post:', error);
  }
}
```

## Building a Feed Component

### 1. React Hook Implementation

```typescript
import React from 'react';
import { usePosts } from '@decentral-social/sdk/react';

function SocialFeed() {
  const { posts, loading, error, hasMore, loadMore, engage } = usePosts(sdk, {
    chains: [ChainId.POLYGON, ChainId.ETHEREUM],
    limit: 20,
    sortBy: 'engagement',
    autoRefresh: true,
    refreshInterval: 30000 // 30 seconds
  });

  const handleLike = async (postId: string) => {
    try {
      await engage(postId, 'like');
    } catch (error) {
      console.error('Failed to like post:', error);
    }
  };

  if (loading && posts.length === 0) {
    return <div>Loading posts...</div>;
  }

  if (error) {
    return <div>Error: {error}</div>;
  }

  return (
    <div className="social-feed">
      {posts.map(post => (
        <div key={post.postId} className="post-card">
          <div className="post-header">
            <img src={post.author.avatar} alt={post.author.username} />
            <div>
              <h4>{post.author.username}</h4>
              <span>{new Date(post.timestamp).toLocaleDateString()}</span>
            </div>
          </div>
          
          <div className="post-content">
            <p>{post.content}</p>
            {post.media && (
              <img src={`https://ipfs.io/ipfs/${post.media.ipfsHash}`} alt="Post media" />
            )}
          </div>
          
          <div className="post-actions">
            <button onClick={() => handleLike(post.postId)}>
              👍 {post.engagement.likes}
            </button>
            <button>💬 {post.engagement.comments}</button>
            <button>🔄 {post.engagement.shares}</button>
          </div>
          
          {post.nftMetadata && (
            <div className="nft-info">
              <span>NFT #{post.nftMetadata.tokenId}</span>
              <span>Owner: {post.nftMetadata.owner}</span>
            </div>
          )}
        </div>
      ))}
      
      {hasMore && (
        <button onClick={loadMore} disabled={loading}>
          {loading ? 'Loading...' : 'Load More'}
        </button>
      )}
    </div>
  );
}
```

## Cross-Chain Token Bridging

### 1. Bridge Tokens Between Chains

```typescript
async function bridgeTokens() {
  try {
    // Estimate bridge fee first
    const estimate = await sdk.bridge.estimateFee({
      fromChain: ChainId.ETHEREUM,
      toChain: ChainId.POLYGON,
      tokenAddress: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
      amount: '100.0',
      bridgeProtocol: 'chainlink-ccip'
    });
    
    console.log(`Bridge fee: ${estimate.estimatedFee} tokens`);
    console.log(`Expected amount: ${estimate.expectedAmount} tokens`);
    
    // Proceed with bridge if user confirms
    const bridgeOperation = await sdk.bridge.transfer({
      fromChain: ChainId.ETHEREUM,
      toChain: ChainId.POLYGON,
      tokenAddress: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
      amount: '100.0',
      recipient: userAddress,
      bridgeProtocol: 'chainlink-ccip'
    });
    
    console.log('Bridge initiated:', bridgeOperation.bridgeId);
    
    // Monitor bridge status
    const monitorBridge = async () => {
      const status = await sdk.bridge.getStatus(bridgeOperation.bridgeId);
      console.log('Bridge status:', status.status);
      
      if (status.status === 'completed') {
        console.log('Bridge completed successfully!');
      } else if (status.status === 'failed') {
        console.error('Bridge failed:', status.error);
      } else {
        // Check again in 30 seconds
        setTimeout(monitorBridge, 30000);
      }
    };
    
    monitorBridge();
    
  } catch (error) {
    console.error('Bridge operation failed:', error);
  }
}
```

## Staking and Rewards

### 1. Stake Tokens

```typescript
async function stakeTokens() {
  try {
    // Get available staking pools
    const pools = await sdk.staking.getPools();
    console.log('Available pools:', pools);
    
    // Stake in the first pool
    const stakeResult = await sdk.staking.stake({
      poolId: pools[0].poolId,
      amount: '1000.0'
    });
    
    console.log('Staking successful:', stakeResult.transactionHash);
    
    // Check staking position
    const position = await sdk.staking.getPosition(pools[0].poolId);
    console.log('Staking position:', position);
    
  } catch (error) {
    console.error('Staking failed:', error);
  }
}
```

### 2. Track Rewards

```typescript
async function trackRewards() {
  try {
    // Get reward history
    const history = await sdk.rewards.getHistory();
    console.log('Reward history:', history);
    
    // Get current reward analytics
    const analytics = await sdk.rewards.getAnalytics();
    console.log('Total earned:', analytics.totalEarned);
    console.log('Monthly projection:', analytics.projectedMonthlyEarnings);
    
    // Export reward data for taxes
    const csvData = await sdk.rewards.exportData('csv');
    console.log('CSV export ready:', csvData);
    
  } catch (error) {
    console.error('Failed to track rewards:', error);
  }
}
```

## Error Handling Best Practices

### 1. Graceful Error Handling

```typescript
import { DecentralSocialError } from '@decentral-social/sdk';

async function handleOperationWithRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 3
): Promise<T> {
  let lastError: Error;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      
      if (error instanceof DecentralSocialError) {
        // Handle specific SDK errors
        switch (error.code) {
          case 'INSUFFICIENT_BALANCE':
            throw new Error('Not enough tokens for this operation');
          case 'NETWORK_CONGESTION':
            // Retry after delay
            await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1)));
            continue;
          case 'USER_REJECTED':
            throw new Error('Transaction was rejected by user');
          default:
            // Log unknown errors
            console.error('Unknown SDK error:', error);
        }
      }
      
      // Retry for network errors
      if (i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
      }
    }
  }
  
  throw lastError!;
}
```

### 2. User-Friendly Error Messages

```typescript
function getErrorMessage(error: any): string {
  if (error instanceof DecentralSocialError) {
    switch (error.code) {
      case 'INSUFFICIENT_BALANCE':
        return 'You don\'t have enough tokens for this action.';
      case 'NETWORK_CONGESTION':
        return 'Network is busy. Please try again in a moment.';
      case 'BRIDGE_TIMEOUT':
        return 'Bridge operation is taking longer than expected. Please check status.';
      case 'CONTENT_TOO_LONG':
        return 'Your post is too long. Please shorten it and try again.';
      default:
        return error.message || 'An unexpected error occurred.';
    }
  }
  
  return 'Something went wrong. Please try again.';
}
```

## Next Steps

Now that you have the basics working, explore these advanced features:

1. **[Content Marketplace Integration](./marketplace-integration.md)** - Learn to buy and sell content licenses
2. **[Cross-DApp Token Utility](./cross-dapp-integration.md)** - Use platform tokens across multiple applications
3. **[Advanced Staking Strategies](./advanced-staking.md)** - Implement complex staking and reward mechanisms
4. **[Custom Bridge Protocols](./custom-bridges.md)** - Add support for additional bridge protocols
5. **[Performance Optimization](./performance-optimization.md)** - Optimize your integration for scale

## Support

- **Documentation**: [https://docs.decentral-social.com](https://docs.decentral-social.com)
- **Discord**: [https://discord.gg/decentral-social](https://discord.gg/decentral-social)
- **GitHub Issues**: [https://github.com/decentral-social/platform/issues](https://github.com/decentral-social/platform/issues)
- **Email**: developers@decentral-social.com