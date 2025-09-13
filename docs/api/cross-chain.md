# Cross-Chain Operations API

## Bridge Tokens

Transfer tokens between supported blockchains using various bridge protocols.

### POST /bridge/transfer

**Request:**
```json
{
  "fromChain": 1,
  "toChain": 137,
  "tokenAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
  "amount": "100.0",
  "recipient": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
  "bridgeProtocol": "chainlink-ccip",
  "slippageTolerance": 0.5
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bridgeId": "bridge_123",
    "fromChain": 1,
    "toChain": 137,
    "amount": "100.0",
    "estimatedFee": "2.5",
    "estimatedTime": 600,
    "bridgeProtocol": "chainlink-ccip",
    "status": "initiated",
    "transactionHash": "0xabc123...",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### Interactive Example

```javascript
// Bridge tokens from Ethereum to Polygon
const bridgeOperation = await sdk.bridge.transfer({
  fromChain: 1, // Ethereum
  toChain: 137, // Polygon
  tokenAddress: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
  amount: '100.0',
  recipient: userAddress,
  bridgeProtocol: 'chainlink-ccip'
});

console.log(`Bridge initiated: ${bridgeOperation.bridgeId}`);
console.log(`Estimated completion: ${bridgeOperation.estimatedTime} seconds`);
```

## Bridge Status

Check the status of a cross-chain bridge operation.

### GET /bridge/status/:id

**Request:**
```
GET /bridge/status/bridge_123
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bridgeId": "bridge_123",
    "status": "completed",
    "fromChain": 1,
    "toChain": 137,
    "amount": "100.0",
    "actualFee": "2.3",
    "bridgeProtocol": "chainlink-ccip",
    "transactions": {
      "source": {
        "hash": "0xabc123...",
        "blockNumber": 18500000,
        "confirmations": 12
      },
      "destination": {
        "hash": "0xdef456...",
        "blockNumber": 50123456,
        "confirmations": 20
      }
    },
    "timeline": [
      {
        "status": "initiated",
        "timestamp": "2024-01-15T10:30:00Z",
        "transactionHash": "0xabc123..."
      },
      {
        "status": "confirmed_source",
        "timestamp": "2024-01-15T10:32:00Z"
      },
      {
        "status": "bridging",
        "timestamp": "2024-01-15T10:33:00Z"
      },
      {
        "status": "completed",
        "timestamp": "2024-01-15T10:40:00Z",
        "transactionHash": "0xdef456..."
      }
    ]
  }
}
```

### Interactive Example

```javascript
// Monitor bridge operation status
const bridgeId = 'bridge_123';

const checkStatus = async () => {
  const status = await sdk.bridge.getStatus(bridgeId);
  console.log(`Bridge status: ${status.status}`);
  
  if (status.status === 'completed') {
    console.log('Bridge completed successfully!');
    console.log(`Destination tx: ${status.transactions.destination.hash}`);
  } else if (status.status === 'failed') {
    console.log('Bridge failed:', status.error);
  } else {
    // Still in progress, check again in 30 seconds
    setTimeout(checkStatus, 30000);
  }
};

checkStatus();
```

## Supported Chains

### GET /bridge/chains

**Response:**
```json
{
  "success": true,
  "data": {
    "chains": [
      {
        "chainId": 1,
        "name": "Ethereum",
        "symbol": "ETH",
        "rpcUrl": "https://mainnet.infura.io/v3/...",
        "blockExplorer": "https://etherscan.io",
        "supportedProtocols": ["chainlink-ccip", "across"]
      },
      {
        "chainId": 137,
        "name": "Polygon",
        "symbol": "MATIC",
        "rpcUrl": "https://polygon-rpc.com",
        "blockExplorer": "https://polygonscan.com",
        "supportedProtocols": ["chainlink-ccip", "across"]
      },
      {
        "chainId": 56,
        "name": "BSC",
        "symbol": "BNB",
        "rpcUrl": "https://bsc-dataseed.binance.org",
        "blockExplorer": "https://bscscan.com",
        "supportedProtocols": ["binance-bridge"]
      }
    ]
  }
}
```

## Bridge Fee Estimation

### POST /bridge/estimate

**Request:**
```json
{
  "fromChain": 1,
  "toChain": 137,
  "tokenAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
  "amount": "100.0",
  "bridgeProtocol": "chainlink-ccip"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "estimatedFee": "2.5",
    "estimatedTime": 600,
    "feeBreakdown": {
      "bridgeFee": "2.0",
      "gasFee": "0.5"
    },
    "exchangeRate": "0.98",
    "expectedAmount": "98.0",
    "minimumAmount": "97.5"
  }
}
```

### Interactive Example

```javascript
// Get bridge fee estimate
const estimate = await sdk.bridge.estimateFee({
  fromChain: 1,
  toChain: 137,
  tokenAddress: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
  amount: '100.0',
  bridgeProtocol: 'chainlink-ccip'
});

console.log(`Bridge fee: ${estimate.estimatedFee} tokens`);
console.log(`Expected amount: ${estimate.expectedAmount} tokens`);
console.log(`Estimated time: ${estimate.estimatedTime} seconds`);
```

## Bridge Protocols

### Chainlink CCIP
- **Chains**: Ethereum, Polygon, Arbitrum, Avalanche
- **Features**: High security, reliable messaging
- **Typical Time**: 10-20 minutes
- **Fee Range**: 0.1-1% of transfer amount

### Portal Bridge (Wormhole)
- **Chains**: Ethereum, Solana, BSC, Polygon
- **Features**: Fast transfers, multi-chain support
- **Typical Time**: 5-15 minutes
- **Fee Range**: 0.05-0.5% of transfer amount

### Binance Bridge
- **Chains**: Ethereum, BSC
- **Features**: Low fees, official Binance support
- **Typical Time**: 3-10 minutes
- **Fee Range**: Fixed fee structure

### Across Protocol
- **Chains**: Ethereum, Polygon, Arbitrum, Optimism
- **Features**: Fast, low-cost L2 transfers
- **Typical Time**: 1-5 minutes
- **Fee Range**: 0.01-0.1% of transfer amount

## Error Handling

### Bridge Failures

```json
{
  "success": false,
  "error": {
    "code": "BRIDGE_TIMEOUT",
    "message": "Bridge operation timed out after 30 minutes",
    "details": {
      "bridgeId": "bridge_123",
      "status": "timeout",
      "recoveryOptions": [
        {
          "type": "retry",
          "description": "Retry the bridge operation"
        },
        {
          "type": "refund",
          "description": "Request refund to source chain"
        }
      ]
    }
  }
}
```

### Recovery Actions

```javascript
// Handle bridge failure with recovery
try {
  const bridgeResult = await sdk.bridge.transfer(bridgeParams);
} catch (error) {
  if (error.code === 'BRIDGE_TIMEOUT') {
    // Offer recovery options to user
    const recovery = await sdk.bridge.initiateRecovery(error.details.bridgeId, {
      action: 'retry'
    });
    console.log('Recovery initiated:', recovery.recoveryId);
  }
}
```

### Common Error Codes

- `INSUFFICIENT_LIQUIDITY`: Bridge lacks liquidity for transfer
- `UNSUPPORTED_CHAIN`: Chain not supported by selected protocol
- `BRIDGE_TIMEOUT`: Operation exceeded maximum time limit
- `INVALID_RECIPIENT`: Recipient address format invalid
- `MINIMUM_AMOUNT_NOT_MET`: Transfer amount below minimum threshold
- `MAXIMUM_AMOUNT_EXCEEDED`: Transfer amount above maximum limit
- `BRIDGE_MAINTENANCE`: Bridge protocol under maintenance