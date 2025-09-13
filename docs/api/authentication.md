# Authentication API

## Wallet Authentication

Connect users via Web3 wallets (MetaMask, WalletConnect, etc.)

### POST /auth/wallet

**Request:**
```json
{
  "address": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
  "signature": "0x...",
  "message": "Sign this message to authenticate with Decentral Social",
  "walletType": "metamask"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "address": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
      "username": "crypto_creator",
      "onboardingComplete": true
    },
    "expiresIn": 3600
  }
}
```

### Interactive Example

```javascript
// Using the SDK
const authResult = await sdk.auth.connectWallet({
  walletType: 'metamask',
  message: 'Sign this message to authenticate'
});

console.log('Authenticated:', authResult.user.address);
```

## Social Authentication

Integrate with traditional social platforms for easier onboarding.

### POST /auth/social

**Request:**
```json
{
  "provider": "google",
  "accessToken": "ya29.a0AfH6SMC...",
  "linkWallet": true,
  "walletAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "user_123",
      "email": "user@example.com",
      "socialAccounts": [
        {
          "provider": "google",
          "socialId": "google_123",
          "email": "user@example.com"
        }
      ],
      "connectedWallets": [
        {
          "address": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
          "isPrimary": true
        }
      ]
    }
  }
}
```

### Interactive Example

```javascript
// Social login with wallet linking
const authResult = await sdk.auth.socialLogin({
  provider: 'google',
  accessToken: googleToken,
  linkWallet: true,
  walletAddress: userWalletAddress
});

console.log('Social auth complete:', authResult.user.email);
```

## Token Refresh

### POST /auth/refresh

**Request:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 3600
  }
}
```

## Error Responses

All authentication endpoints return standardized error responses:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_SIGNATURE",
    "message": "The provided signature is invalid",
    "details": {
      "expectedAddress": "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
      "recoveredAddress": "0x123..."
    }
  }
}
```

### Common Error Codes

- `INVALID_SIGNATURE`: Wallet signature verification failed
- `WALLET_NOT_FOUND`: Wallet address not registered
- `SOCIAL_AUTH_FAILED`: Social provider authentication failed
- `TOKEN_EXPIRED`: Access token has expired
- `REFRESH_TOKEN_INVALID`: Refresh token is invalid or expired