# Content Management API

## Create Post

Create a new social media post that gets minted as an NFT.

### POST /posts

**Request:**
```json
{
  "content": "Just discovered this amazing DeFi protocol! 🚀",
  "type": "text",
  "metadata": {
    "tags": ["defi", "crypto", "web3"],
    "location": "San Francisco, CA"
  },
  "mintAsNFT": true,
  "licensingTerms": {
    "allowCommercialUse": true,
    "royaltyPercentage": 5
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "postId": "post_123",
    "tokenId": "456",
    "contractAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
    "contentHash": "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG",
    "transactionHash": "0xabc123...",
    "timestamp": "2024-01-15T10:30:00Z",
    "author": {
      "address": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
      "username": "crypto_creator"
    },
    "engagement": {
      "likes": 0,
      "shares": 0,
      "comments": 0
    }
  }
}
```

### Interactive Example

```javascript
// Create a text post
const post = await sdk.posts.create({
  content: 'Building the future of social media on Web3! 🌐',
  type: 'text',
  metadata: {
    tags: ['web3', 'social', 'blockchain']
  },
  mintAsNFT: true,
  licensingTerms: {
    allowCommercialUse: true,
    royaltyPercentage: 10
  }
});

console.log(`Post created: ${post.postId}`);
console.log(`NFT minted: ${post.tokenId}`);
```

## Get Posts

Retrieve posts from the unified cross-chain feed.

### GET /posts

**Query Parameters:**
- `chains`: Comma-separated chain IDs (e.g., "1,137,56")
- `author`: Filter by author address
- `limit`: Number of posts to return (default: 20, max: 100)
- `offset`: Pagination offset
- `sortBy`: Sort order ("chronological", "engagement", "relevance")
- `contentType`: Filter by content type ("text", "image", "video", "audio")

**Request:**
```
GET /posts?chains=1,137&limit=10&sortBy=engagement
```

**Response:**
```json
{
  "success": true,
  "data": {
    "posts": [
      {
        "postId": "post_123",
        "chainId": 137,
        "tokenId": "456",
        "contractAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
        "author": {
          "address": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
          "username": "crypto_creator",
          "avatar": "QmAvatar123..."
        },
        "content": "Just discovered this amazing DeFi protocol! 🚀",
        "type": "text",
        "timestamp": "2024-01-15T10:30:00Z",
        "engagement": {
          "likes": 42,
          "shares": 15,
          "comments": 8,
          "engagementScore": 65
        },
        "nftMetadata": {
          "tokenId": "456",
          "owner": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
          "royaltyPercentage": 5
        },
        "crossChainEngagement": {
          "totalEngagement": 65,
          "engagementByChain": {
            "1": 20,
            "137": 45
          }
        }
      }
    ],
    "pagination": {
      "total": 1250,
      "limit": 10,
      "offset": 0,
      "hasMore": true
    },
    "chainStatuses": [
      {
        "chainId": 1,
        "status": "healthy",
        "lastSync": "2024-01-15T10:35:00Z"
      },
      {
        "chainId": 137,
        "status": "healthy",
        "lastSync": "2024-01-15T10:35:00Z"
      }
    ]
  }
}
```

### Interactive Example

```javascript
// Get latest posts from multiple chains
const feed = await sdk.posts.getFeed({
  chains: [1, 137, 56], // Ethereum, Polygon, BSC
  limit: 20,
  sortBy: 'engagement'
});

console.log(`Loaded ${feed.posts.length} posts`);
feed.posts.forEach(post => {
  console.log(`${post.author.username}: ${post.content}`);
});
```

## Engage with Post

Like, share, or comment on a post to earn rewards.

### POST /posts/:id/engage

**Request:**
```json
{
  "type": "like",
  "metadata": {
    "comment": "Great insight! Thanks for sharing.",
    "shareMessage": "Check out this amazing post about DeFi!"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "engagementId": "engagement_789",
    "postId": "post_123",
    "type": "like",
    "timestamp": "2024-01-15T10:35:00Z",
    "rewards": {
      "curatorReward": "5.5",
      "creatorReward": "2.5",
      "tokenAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
      "transactionHash": "0xdef456..."
    },
    "updatedEngagement": {
      "likes": 43,
      "shares": 15,
      "comments": 8,
      "engagementScore": 66
    }
  }
}
```

### Interactive Example

```javascript
// Like a post and earn rewards
const engagement = await sdk.posts.engage('post_123', {
  type: 'like'
});

console.log(`Earned ${engagement.rewards.curatorReward} tokens for liking!`);

// Comment on a post
const comment = await sdk.posts.engage('post_123', {
  type: 'comment',
  metadata: {
    comment: 'This is exactly what the space needs! 💯'
  }
});

console.log(`Comment posted, earned ${comment.rewards.curatorReward} tokens`);
```

## Content Types

### Text Posts
```json
{
  "content": "Your text content here",
  "type": "text",
  "metadata": {
    "tags": ["web3", "defi"],
    "mentions": ["@username"]
  }
}
```

### Image Posts
```json
{
  "content": "Caption for the image",
  "type": "image",
  "media": {
    "ipfsHash": "QmImageHash123...",
    "mimeType": "image/jpeg",
    "dimensions": {
      "width": 1920,
      "height": 1080
    }
  }
}
```

### Video Posts
```json
{
  "content": "Video description",
  "type": "video",
  "media": {
    "ipfsHash": "QmVideoHash123...",
    "mimeType": "video/mp4",
    "duration": 120,
    "thumbnail": "QmThumbnailHash123..."
  }
}
```

## Error Responses

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_BALANCE",
    "message": "Insufficient token balance for post creation",
    "details": {
      "required": "10.0",
      "available": "5.5",
      "tokenAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87"
    }
  }
}
```

### Common Error Codes

- `CONTENT_TOO_LONG`: Content exceeds maximum length
- `INVALID_CONTENT_TYPE`: Unsupported content type
- `IPFS_UPLOAD_FAILED`: Failed to upload content to IPFS
- `NFT_MINT_FAILED`: NFT minting transaction failed
- `POST_NOT_FOUND`: Post ID does not exist
- `ALREADY_ENGAGED`: User has already engaged with this post
- `INSUFFICIENT_BALANCE`: Not enough tokens for transaction