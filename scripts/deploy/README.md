# Deployment Infrastructure

This directory contains the comprehensive deployment infrastructure for the Decentralized Social Platform. The system provides automated deployment, verification, testing, monitoring, and upgrade capabilities across multiple networks.

## 🏗️ Architecture Overview

The deployment system consists of several key components:

- **DeploymentManager**: Core deployment orchestration and contract management
- **ContractUpgradeManager**: Handles proxy-based contract upgrades
- **DeploymentVerifier**: Automated verification of deployed contracts
- **IntegrationTester**: End-to-end integration testing
- **ContractMonitor**: Real-time monitoring and alerting
- **DeploymentOrchestrator**: Coordinates the entire deployment pipeline

## 📁 Directory Structure

```
scripts/deploy/
├── configs/                    # Network-specific configurations
│   ├── local.json             # Local development settings
│   ├── testnet.json           # Testnet configuration
│   ├── polygon.json           # Polygon mainnet settings
│   ├── arbitrum.json          # Arbitrum settings
│   └── mainnet.json           # Ethereum mainnet settings
├── monitoring/                 # Monitoring and alerting system
│   ├── ContractMonitor.ts     # Real-time contract monitoring
│   └── setup-monitoring.ts    # Monitoring setup script
├── tests/                      # Deployment testing suite
│   ├── deployment-verification.ts  # Contract verification tests
│   └── integration-tests.ts   # End-to-end integration tests
├── DeploymentManager.ts        # Core deployment management
├── deploy-all.ts              # Main deployment script
├── deploy-orchestrator.ts     # Full deployment pipeline
├── upgrade-contracts.ts       # Contract upgrade system
└── README.md                  # This file
```

## 🚀 Quick Start

### 1. Local Development Deployment

```bash
# Start local Hardhat node
npm run node

# Deploy all contracts locally
npm run deploy:local

# Or use the full orchestration pipeline
npm run deploy:orchestrate:local
```

### 2. Testnet Deployment

```bash
# Deploy to Mumbai testnet
npm run deploy:testnet

# With full pipeline (verification, testing, monitoring)
npm run deploy:orchestrate:testnet
```

### 3. Production Deployment

```bash
# Deploy to Polygon mainnet
npm run deploy:polygon

# Deploy to Arbitrum
npm run deploy:arbitrum

# Full production deployment with all checks
npm run deploy:orchestrate:polygon
```

## 🔧 Configuration

### Network Configuration

Each network has its own configuration file in `configs/`. Key settings include:

```json
{
  "network": "polygon",
  "chainId": 137,
  "verify": true,
  "saveDeployments": true,
  "upgradeableProxies": true,
  "gasPrice": "30000000000",
  "contracts": {
    "platformToken": {
      "name": "SocialPlatformToken",
      "symbol": "SPT",
      "initialSupply": "1000000000000000000000000000"
    }
  },
  "monitoring": {
    "enabled": true,
    "alerting": {
      "slack": "https://hooks.slack.com/...",
      "email": "alerts@example.com"
    }
  }
}
```

### Environment Variables

Required environment variables in `.env`:

```bash
# Network RPC URLs
POLYGON_RPC_URL=https://polygon-rpc.com
ARBITRUM_RPC_URL=https://arb1.arbitrum.io/rpc
MUMBAI_RPC_URL=https://rpc-mumbai.maticvigil.com

# Private key for deployment
PRIVATE_KEY=your_private_key_here

# API keys for verification
POLYGONSCAN_API_KEY=your_polygonscan_api_key
ARBISCAN_API_KEY=your_arbiscan_api_key
ETHERSCAN_API_KEY=your_etherscan_api_key

# Monitoring webhooks
SLACK_WEBHOOK_URL=https://hooks.slack.com/...
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

## 📋 Available Scripts

### Deployment Scripts

| Script | Description |
|--------|-------------|
| `npm run deploy:local` | Deploy to local Hardhat network |
| `npm run deploy:testnet` | Deploy to Mumbai testnet |
| `npm run deploy:polygon` | Deploy to Polygon mainnet |
| `npm run deploy:arbitrum` | Deploy to Arbitrum |
| `npm run deploy:orchestrate:*` | Full deployment pipeline with verification and testing |

### Upgrade Scripts

| Script | Description |
|--------|-------------|
| `npm run upgrade:contract -- upgrade ContractName --network polygon` | Upgrade specific contract |
| `npm run upgrade:polygon -- upgrade PlatformToken --multisig` | Upgrade with multisig requirement |

### Verification Scripts

| Script | Description |
|--------|-------------|
| `npm run verify:deployment` | Verify all deployed contracts |
| `npm run test:integration` | Run integration tests |

### Monitoring Scripts

| Script | Description |
|--------|-------------|
| `npm run monitor:setup` | Set up contract monitoring |
| `npm run monitor:polygon` | Start monitoring on Polygon |

## 🔄 Contract Upgrades

The system supports proxy-based upgrades for all major contracts:

### Upgrade Process

1. **Prepare Upgrade**: Deploy new implementation
```bash
npm run upgrade:polygon -- prepare PlatformToken
```

2. **Validate Upgrade**: Check compatibility
```bash
npm run upgrade:polygon -- validate PlatformToken
```

3. **Execute Upgrade**: Perform the upgrade
```bash
npm run upgrade:polygon -- upgrade PlatformToken
```

### Multisig Upgrades

For production networks, upgrades can be configured to require multisig approval:

```bash
npm run upgrade:mainnet -- upgrade PlatformToken --multisig
```

This generates a transaction file for your multisig wallet instead of executing immediately.

## 🔍 Verification and Testing

### Deployment Verification

The verification system checks:
- Contract deployment success
- Basic functionality
- Configuration correctness
- Interface compliance
- Security settings

### Integration Testing

Integration tests verify:
- Cross-contract interactions
- Token flows
- NFT operations
- Staking mechanisms
- Marketplace functionality
- Bridge operations
- Governance processes

## 📊 Monitoring and Alerting

### Real-time Monitoring

The monitoring system tracks:
- Contract events
- Transaction volumes
- Gas usage patterns
- Error rates
- Security events

### Alert Channels

Supports multiple alert channels:
- **Slack**: Real-time notifications
- **Discord**: Community alerts
- **Email**: Critical notifications
- **Webhook**: Custom integrations

### Metrics Collection

Collects and stores:
- Performance metrics
- Usage statistics
- Error logs
- Security events
- Gas optimization data

## 🛡️ Security Features

### Access Control

- Role-based permissions
- Multisig requirements for critical operations
- Emergency pause mechanisms
- Upgrade authorization controls

### Monitoring

- Real-time security event detection
- Automated threat response
- Audit trail maintenance
- Compliance reporting

## 📈 Gas Optimization

### Deployment Optimization

- Batch deployments to reduce costs
- Gas price optimization
- Network-specific configurations
- Efficient contract initialization

### Runtime Optimization

- Gas usage monitoring
- Performance benchmarking
- Cost analysis and reporting
- Optimization recommendations

## 🔧 Troubleshooting

### Common Issues

1. **Deployment Failures**
   - Check network connectivity
   - Verify gas settings
   - Ensure sufficient balance
   - Review contract dependencies

2. **Verification Failures**
   - Confirm API keys are set
   - Check contract compilation
   - Verify constructor arguments
   - Review network configuration

3. **Upgrade Issues**
   - Validate proxy compatibility
   - Check upgrade permissions
   - Verify implementation contract
   - Review storage layout changes

### Debug Mode

Enable detailed logging:
```bash
DEBUG=true npm run deploy:orchestrate:polygon
```

### Recovery Procedures

If deployment fails:
1. Check failure report in `reports/`
2. Review deployment state in `deployments/`
3. Use recovery scripts if available
4. Contact support with failure report

## 📚 Advanced Usage

### Custom Deployment Scripts

Create custom deployment scripts by extending the DeploymentManager:

```typescript
import { DeploymentManager } from './DeploymentManager';

const manager = new DeploymentManager(config);
const contract = await manager.deployContract('MyContract', [arg1, arg2]);
```

### Custom Monitoring

Extend the ContractMonitor for custom monitoring:

```typescript
import { ContractMonitor } from './monitoring/ContractMonitor';

class CustomMonitor extends ContractMonitor {
  // Add custom monitoring logic
}
```

### Integration with CI/CD

Example GitHub Actions workflow:

```yaml
name: Deploy Contracts
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Deploy to testnet
        run: npm run deploy:orchestrate:testnet
        env:
          PRIVATE_KEY: ${{ secrets.PRIVATE_KEY }}
          MUMBAI_RPC_URL: ${{ secrets.MUMBAI_RPC_URL }}
```

## 🤝 Contributing

When adding new deployment features:

1. Update configuration schemas
2. Add comprehensive tests
3. Update monitoring configurations
4. Document new features
5. Test on testnet first

## 📞 Support

For deployment issues:
- Check the troubleshooting section
- Review failure reports in `reports/`
- Contact the development team
- Submit issues with detailed logs

---

This deployment infrastructure provides enterprise-grade capabilities for managing smart contract deployments across multiple networks with comprehensive monitoring, testing, and upgrade capabilities.