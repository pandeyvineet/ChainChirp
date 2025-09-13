# Decentralized Social Media Platform

A decentralized social media platform that combines traditional social media functionality with Web3 innovations including content ownership, tokenized engagement, cross-chain interoperability, and decentralized governance.

## Features

- **Content Ownership**: Posts are minted as NFTs with creators retaining full ownership
- **Tokenized Engagement**: Earn ERC-20 tokens for posting and engaging with content
- **Cross-Chain Compatibility**: Support for Ethereum, Polygon, BSC, Arbitrum, and more
- **Staking System**: Stake tokens and NFTs for additional rewards and governance rights
- **Content Marketplace**: License and monetize content through smart contracts
- **Unified Feed**: Aggregated content from multiple blockchains in one interface

## Project Structure

```
├── contracts/                 # Smart contracts
│   ├── interfaces/           # Contract interfaces
│   ├── core/                # Core contract implementations
│   └── utils/               # Utility contracts and libraries
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── services/        # API and Web3 services
│   │   └── hooks/           # Custom React hooks
├── backend/                  # Node.js backend services
│   ├── src/
│   │   ├── services/        # Backend services
│   │   ├── controllers/     # API controllers
│   │   └── models/          # Data models
├── test/                     # Test files
│   ├── contracts/           # Hardhat tests
│   └── foundry/             # Foundry tests
└── scripts/                  # Deployment and utility scripts
```

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Git
- Foundry (for Foundry tests)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd decentralized-social-platform
```

2. Install dependencies:
```bash
npm install
cd frontend && npm install
cd ../backend && npm install
cd ..
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Install Foundry (optional, for Foundry tests):
```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

## Development

### Smart Contracts

Compile contracts:
```bash
npm run compile
```

Run Hardhat tests:
```bash
npm run test
```

Run Foundry tests:
```bash
npm run test:foundry
```

Start local blockchain:
```bash
npm run node
```

Deploy to local network:
```bash
npm run deploy:local
```

### Frontend

Start development server:
```bash
npm run dev:frontend
```

Run tests:
```bash
cd frontend && npm test
```

Build for production:
```bash
cd frontend && npm run build
```

### Backend

Start development server:
```bash
npm run dev:backend
```

Run tests:
```bash
cd backend && npm test
```

Build for production:
```bash
cd backend && npm run build
```

### Full Stack Development

Start both frontend and backend:
```bash
npm start
```

## Deployment

### Testnet Deployment

Deploy to Polygon Mumbai:
```bash
npx hardhat run scripts/deploy/deploy-polygon.js --network mumbai
```

Deploy to Arbitrum Goerli:
```bash
npx hardhat run scripts/deploy/deploy-arbitrum.js --network arbitrumGoerli
```

### Mainnet Deployment

Deploy to Polygon:
```bash
npx hardhat run scripts/deploy/deploy-polygon.js --network polygon
```

Deploy to Arbitrum:
```bash
npx hardhat run scripts/deploy/deploy-arbitrum.js --network arbitrum
```

## Testing

Run all tests:
```bash
npm run test
npm run test:frontend
npm run test:backend
```

Generate coverage reports:
```bash
npm run coverage
cd frontend && npm run test:coverage
cd ../backend && npm run test:coverage
```

## Supported Networks

- **Layer 2 Networks**: Polygon, Arbitrum, zkSync Era
- **Layer 1 Networks**: Ethereum, Binance Smart Chain
- **Testnets**: Mumbai, Arbitrum Goerli, BSC Testnet, Ethereum Goerli

## Architecture

The platform is built with a modular architecture:

- **Smart Contract Layer**: Handles content ownership, tokenization, and rewards
- **Application Layer**: Provides user interfaces and content aggregation
- **Bridge Layer**: Enables cross-chain functionality
- **Storage Layer**: IPFS for decentralized content storage

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Security

This project handles cryptocurrency and user assets. Please:
- Never commit private keys or sensitive information
- Use environment variables for configuration
- Audit smart contracts before mainnet deployment
- Follow security best practices

## Support

For questions and support, please open an issue on GitHub or contact the development team.