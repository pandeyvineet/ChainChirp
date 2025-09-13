import { ethers, network } from "hardhat";
import { ContractMonitor } from "./ContractMonitor";
import { DeploymentManager } from "../DeploymentManager";
import fs from "fs";
import path from "path";

async function main() {
  console.log("🔧 Setting up contract monitoring...");
  console.log(`Network: ${network.name}`);

  // Load network configuration
  const configPath = path.join(__dirname, `../configs/${network.name}.json`);
  if (!fs.existsSync(configPath)) {
    console.error(`❌ Configuration file not found: ${configPath}`);
    process.exit(1);
  }

  const networkConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  
  // Load deployments
  const deploymentManager = new DeploymentManager({
    network: network.name,
    verify: false,
    saveDeployments: false,
    upgradeableProxies: false
  });

  const deployments = deploymentManager.getAllDeployments();
  if (deployments.size === 0) {
    console.error("❌ No deployments found. Please deploy contracts first.");
    process.exit(1);
  }

  // Create monitoring configuration
  const monitoringConfig = {
    network: network.name,
    contracts: [],
    alerting: networkConfig.monitoring.alerting,
    metrics: networkConfig.monitoring.metrics,
    healthChecks: {
      interval: 60, // 1 minute
      timeout: 30,  // 30 seconds
      retries: 3,
      endpoints: []
    }
  };

  // Add contracts to monitoring
  for (const [contractName, deployment] of deployments) {
    try {
      // Load contract ABI
      const artifactPath = path.join(__dirname, `../../../artifacts/contracts/core/${contractName}.sol/${contractName}.json`);
      if (!fs.existsSync(artifactPath)) {
        console.warn(`⚠️ Artifact not found for ${contractName}, skipping...`);
        continue;
      }

      const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
      
      const contractConfig = {
        name: contractName,
        address: deployment.address,
        abi: artifact.abi,
        events: getImportantEvents(contractName),
        functions: getImportantFunctions(contractName),
        thresholds: {
          gasUsage: 1000000, // 1M gas
          transactionVolume: 100, // 100 tx per hour
          errorRate: 0.05 // 5% error rate
        }
      };

      monitoringConfig.contracts.push(contractConfig);
      console.log(`✅ Added ${contractName} to monitoring`);
    } catch (error) {
      console.error(`❌ Failed to add ${contractName} to monitoring:`, error);
    }
  }

  // Initialize and start monitoring
  const monitor = new ContractMonitor(monitoringConfig as any);
  await monitor.initialize();

  // Save monitoring configuration
  const monitoringConfigPath = path.join(__dirname, `../../../monitoring/${network.name}/config.json`);
  fs.mkdirSync(path.dirname(monitoringConfigPath), { recursive: true });
  fs.writeFileSync(monitoringConfigPath, JSON.stringify(monitoringConfig, null, 2));

  console.log("🎉 Contract monitoring setup completed!");
  console.log(`📊 Monitoring ${monitoringConfig.contracts.length} contracts`);
  console.log(`📁 Configuration saved to: ${monitoringConfigPath}`);

  // Keep the process running
  process.on('SIGINT', () => {
    console.log("\n🛑 Shutting down monitoring...");
    monitor.stop();
    process.exit(0);
  });

  // Generate initial report
  setTimeout(async () => {
    const reportPath = await monitor.generateReport();
    console.log(`📋 Initial monitoring report generated: ${reportPath}`);
  }, 5000);
}

function getImportantEvents(contractName: string): string[] {
  const eventMap: Record<string, string[]> = {
    PlatformToken: ["Transfer", "Approval", "RoleGranted", "RoleRevoked"],
    ContentNFT: ["Transfer", "Approval", "ApprovalForAll", "TokenMinted", "RoyaltySet"],
    SocialPlatform: ["PostCreated", "PostEngaged", "RewardDistributed", "Paused", "Unpaused"],
    StakingManager: ["Staked", "Unstaked", "RewardsClaimed", "PoolCreated", "PoolUpdated"],
    ContentMarketplace: ["ListingCreated", "ListingPurchased", "ListingCancelled", "RoyaltyPaid"],
    BridgeManager: ["BridgeInitiated", "BridgeCompleted", "BridgeFailed", "EmergencyPause"],
    RewardDistributor: ["RewardsDistributed", "RewardParametersUpdated", "EmergencyWithdraw"],
    Governance: ["ProposalCreated", "VoteCast", "ProposalExecuted", "ProposalCanceled"],
    GovernanceTimelock: ["CallScheduled", "CallExecuted", "CallCancelled", "MinDelayChange"]
  };

  return eventMap[contractName] || ["Transfer", "Approval", "RoleGranted", "RoleRevoked"];
}

function getImportantFunctions(contractName: string): string[] {
  const functionMap: Record<string, string[]> = {
    PlatformToken: ["totalSupply", "balanceOf", "allowance"],
    ContentNFT: ["totalSupply", "ownerOf", "tokenURI"],
    SocialPlatform: ["getPost", "getUserPosts", "getEngagementScore"],
    StakingManager: ["getStakeInfo", "calculateRewards", "getPoolInfo"],
    ContentMarketplace: ["getListing", "getCreatorEarnings"],
    BridgeManager: ["getBridgeStatus", "getSupportedChains"],
    RewardDistributor: ["getRewardHistory", "calculatePendingRewards"],
    Governance: ["getProposal", "getVotes", "state"],
    GovernanceTimelock: ["isOperation", "isOperationPending", "isOperationReady"]
  };

  return functionMap[contractName] || ["balanceOf"];
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error("❌ Monitoring setup failed:", error);
      process.exit(1);
    });
}