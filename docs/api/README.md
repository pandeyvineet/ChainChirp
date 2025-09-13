# Decentralized Social Platform API Documentation

## Overview

The Decentralized Social Platform provides a comprehensive set of APIs for building Web3 social applications with content ownership, tokenized engagement, and cross-chain interoperability.

## Quick Start

```bash
npm install @decentral-social/sdk
```

```typescript
import { DecentralSocialSDK } from '@decentral-social/sdk';

const sdk = new DecentralSocialSDK({
  chainId: 137, // Polygon
  rpcUrl: 'https://polygon-rpc.com',
  privateKey: process.env.PRIVATE_KEY
});

// Create a post
const post = await sdk.posts.create({
  content: 'Hello Web3 world!',
  type: 'text'
});

console.log(`Post created with NFT ID: ${post.tokenId}`);
```

## API Endpoints

### Authentication
- [POST /auth/wallet](#wallet-authentication)
- [POST /auth/social](#social-authentication)
- [POST /auth/refresh](#refresh-token)

### Content Management
- [POST /posts](#create-post)
- [GET /posts](#get-posts)
- [POST /posts/:id/engage](#engage-with-post)

### Cross-Chain Operations
- [POST /bridge/transfer](#bridge-tokens)
- [GET /bridge/status/:id](#bridge-status)

### Staking & Rewards
- [POST /staking/stake](#stake-tokens)
- [GET /rewards/history](#reward-history)

### Marketplace
- [POST /marketplace/list](#list-content)
- [POST /marketplace/purchase](#purchase-license)

## Interactive Examples

Try these examples in our [API Playground](https://docs.decentral-social.com/playground)
