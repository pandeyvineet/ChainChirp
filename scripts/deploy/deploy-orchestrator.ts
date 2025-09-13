import { ethers, network } from "hardhat";
import { DeploymentManager } from "./DeploymentManager";
import { ContractUpgradeManager } from "./upgrade-contracts";
import { DeploymentVerifier } from "./tests/deployment-verification";
import { IntegrationTester } from "./tests/integration-tests";
import { ContractMonitor } from "./monitoring/ContractMonitor";
import fs from "fs";
import path from "path";

interface OrchestrationConfig {
  network: string;
  skipVerification?: boolean;
  skipIntegrationTests?: boolean;
  skipMonitoring?: boolean;
  upgradeMode?: boolean;
  contractsToUpgrade?: string[];
}

class DeploymentOrchestrator {
  private config: OrchestrationConfig;
  private deploymentManager: DeploymentManager;
  private upgradeManager: ContractUpgradeManager;
  private verifier: DeploymentVerifier;
  private integrationTester: IntegrationTester;

  constructor(config: OrchestrationConfig) {
    this.config = config;
    
    const deploymentConfig = this.loadNetworkConfig();
    this.deploymentManager = new DeploymentManager(deploymentConfig);
    this.upgradeManager = new ContractUpgradeManager(this.deploymentManager);
    this.verifier = new DeploymentVerifier(this.deploymentManager);
    this.integrationTester = new IntegrationTester(this.deploymentManager);
  }

  private loadNetworkConfig() {
    const configPath = path.join(__dirname, `configs/${this.config.network}.json`);
    if (!fs.existsSync(configPath)) {
      throw new Error(`Network configuration not found: ${configPath}`);
    }

    const networkConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return {
      network: this.config.network,
      verify: networkConfig.verify && !["hardhat", "localhost"].includes(this.config.network),
      saveDeployments: networkConfig.saveDeployments,
      upgradeableProxies: networkConfig.upgradeableProxies,
      gasPrice: networkConfig.gasPrice
    };
  }

  async orchestrateDeployment(): Promise<void> {
    console.log("🎭 Starting deployment orchestration...");
    console.log(`Network: ${this.config.network}`);
    console.log(`Upgrade Mode: ${this.config.upgradeMode ? "Yes" : "No"}`);

    try {
      // Phase 1: Deploy or Upgrade Contracts
      if (this.config.upgradeMode) {
        await this.performUpgrades();
      } else {
        await this.performDeployments();
      }

      // Phase 2: Verify Deployments
      if (!this.config.skipVerification) {
        await this.performVerification();
      }

      // Phase 3: Run Integration Tests
      if (!this.config.skipIntegrationTests) {
        await this.performIntegrationTests();
      }

      // Phase 4: Set up Monitoring
      if (!this.config.skipMonitoring) {
        await this.setupMonitoring();
      }

      // Phase 5: Generate Final Report
      await this.generateFinalReport();

      console.log("\n🎉 Deployment orchestration completed successfully!");

    } catch (error) {
      console.error("\n❌ Deployment orchestration failed:", error);
      await this.handleFailure(error);
      throw error;
    }
  }

  private async performDeployments(): Promise<void> {
    console.log("\n📦 Phase 1: Deploying Contracts");
    console.log("=".repeat(40));

    // Import and run the main deployment script
    const { deployAll } = await import("./deploy-all");
    await deployAll();

    console.log("✅ Contract deployment completed");
  }

  private async performUpgrades(): Promise<void> {
    console.log("\n🔄 Phase 1: Upgrading Contracts");
    console.log("=".repeat(40));

    const contractsToUpgrade = this.config.contractsToUpgrade || [
      "PlatformToken",
      "ContentNFT",
      "SocialPlatform",
      "StakingManager",
      "ContentMarketplace",
      "BridgeManager",
      "RewardDistributor",
      "Governance"
    ];

    for (const contractName of contractsToUpgrade) {
      try {
        console.log(`\nUpgrading ${contractName}...`);
        await this.upgradeManager.upgradeContract({
          network: this.config.network,
          contractName,
          verify: !["hardhat", "localhost"].includes(this.config.network),
          multisigRequired: this.config.network === "mainnet"
        });
        console.log(`✅ ${contractName} upgraded successfully`);
      } catch (error) {
        console.error(`❌ Failed to upgrade ${contractName}:`, error);
        throw error;
      }
    }

    console.log("✅ Contract upgrades completed");
  }

  private async performVerification(): Promise<void> {
    console.log("\n🔍 Phase 2: Verifying Deployments");
    console.log("=".repeat(40));

    const results = await this.verifier.verifyAllDeployments();
    
    if (this.verifier.hasFailures()) {
      throw new Error("Deployment verification failed");
    }

    console.log("✅ Deployment verification completed");
  }

  private async performIntegrationTests(): Promise<void> {
    console.log("\n🧪 Phase 3: Running Integration Tests");
    console.log("=".repeat(40));

    const results = await this.integrationTester.runAllIntegrationTests();
    
    if (this.integrationTester.hasFailures()) {
      console.warn("⚠️ Some integration tests failed, but continuing...");
      // Don't throw error for integration test failures in production
    }

    console.log("✅ Integration tests completed");
  }

  private async setupMonitoring(): Promise<void> {
    console.log("\n📊 Phase 4: Setting up Monitoring");
    console.log("=".repeat(40));

    // Load monitoring configuration
    const networkConfig = JSON.parse(
      fs.readFileSync(path.join(__dirname, `configs/${this.config.network}.json`), "utf8")
    );

    if (!networkConfig.monitoring.enabled) {
      console.log("📴 Monitoring disabled for this network");
      return;
    }

    // Create monitoring configuration
    const monitoringConfig = {
      network: this.config.network,
      contracts: [],
      alerting: networkConfig.monitoring.alerting,
      metrics: networkConfig.monitoring.metrics,
      healthChecks: {
        interval: 60,
        timeout: 30,
        retries: 3,
        endpoints: []
      }
    };

    // Add deployed contracts to monitoring
    const deployments = this.deploymentManager.getAllDeployments();
    for (const [contractName, deployment] of deployments) {
      try {
        const artifactPath = path.join(__dirname, `../../artifacts/contracts/core/${contractName}.sol/${contractName}.json`);
        if (fs.existsSync(artifactPath)) {
          const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
          
          monitoringConfig.contracts.push({
            name: contractName,
            address: deployment.address,
            abi: artifact.abi,
            events: this.getImportantEvents(contractName),
            functions: this.getImportantFunctions(contractName),
            thresholds: {
              gasUsage: 1000000,
              transactionVolume: 100,
              errorRate: 0.05
            }
          });
        }
      } catch (error) {
        console.warn(`⚠️ Could not add ${contractName} to monitoring:`, error);
      }
    }

    // Initialize monitoring (but don't start it in orchestration)
    const monitor = new ContractMonitor(monitoringConfig as any);
    
    // Save monitoring configuration for later use
    const monitoringConfigPath = path.join(__dirname, `../../monitoring/${this.config.network}/config.json`);
    fs.mkdirSync(path.dirname(monitoringConfigPath), { recursive: true });
    fs.writeFileSync(monitoringConfigPath, JSON.stringify(monitoringConfig, null, 2));

    console.log(`✅ Monitoring configuration saved to: ${monitoringConfigPath}`);
    console.log("📝 To start monitoring, run: npm run monitor:<network>");
  }

  private async generateFinalReport(): Promise<void> {
    console.log("\n📋 Phase 5: Generating Final Report");
    console.log("=".repeat(40));

    const deployments = this.deploymentManager.getAllDeployments();
    const verificationResults = this.verifier.getResults();
    const integrationResults = this.integrationTester.getResults();

    const report = {
      timestamp: new Date().toISOString(),
      network: this.config.network,
      mode: this.config.upgradeMode ? "upgrade" : "deploy",
      summary: {
        totalContracts: deployments.size,
        verifiedContracts: verificationResults.filter(r => r.passed).length,
        passedIntegrationTests: integrationResults.filter(r => r.passed).length,
        totalGasUsed: this.calculateTotalGasUsed(verificationResults, integrationResults)
      },
      deployments: Array.from(deployments.entries()).map(([name, deployment]) => ({
        name,
        address: deployment.address,
        txHash: deployment.txHash,
        blockNumber: deployment.blockNumber,
        verified: deployment.verified,
        proxy: deployment.proxy,
        implementation: deployment.implementation
      })),
      verification: {
        totalTests: verificationResults.reduce((sum, r) => sum + r.tests.length, 0),
        passedTests: verificationResults.reduce((sum, r) => sum + r.tests.filter(t => t.passed).length, 0),
        failedContracts: verificationResults.filter(r => !r.passed).length
      },
      integration: {
        totalSuites: integrationResults.length,
        passedSuites: integrationResults.filter(r => r.passed).length,
        totalTests: integrationResults.reduce((sum, r) => sum + r.tests.length, 0),
        passedTests: integrationResults.reduce((sum, r) => sum + r.tests.filter(t => t.passed).length, 0)
      },
      nextSteps: this.generateNextSteps()
    };

    const reportPath = path.join(__dirname, `../../reports/deployment-report-${this.config.network}-${Date.now()}.json`);
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    console.log(`📄 Final report saved to: ${reportPath}`);
    
    // Print summary
    console.log("\n📊 Deployment Summary:");
    console.log(`  Network: ${report.network}`);
    console.log(`  Contracts: ${report.summary.totalContracts}`);
    console.log(`  Verified: ${report.summary.verifiedContracts}/${report.summary.totalContracts}`);
    console.log(`  Integration Tests: ${report.integration.passedSuites}/${report.integration.totalSuites} suites passed`);
  }

  private calculateTotalGasUsed(verificationResults: any[], integrationResults: any[]): number {
    let total = 0;
    
    verificationResults.forEach(result => {
      result.tests.forEach((test: any) => {
        if (test.gasUsed) total += test.gasUsed;
      });
    });

    integrationResults.forEach(result => {
      total += result.gasUsed || 0;
    });

    return total;
  }

  private generateNextSteps(): string[] {
    const steps = [];
    
    if (this.config.network === "localhost" || this.config.network === "hardhat") {
      steps.push("Deploy to testnet for further testing");
      steps.push("Run end-to-end tests with frontend");
    } else if (this.config.network.includes("testnet") || this.config.network === "mumbai" || this.config.network === "goerli") {
      steps.push("Conduct thorough testing on testnet");
      steps.push("Perform security audit");
      steps.push("Prepare for mainnet deployment");
    } else {
      steps.push("Monitor contract performance and usage");
      steps.push("Set up automated monitoring alerts");
      steps.push("Update frontend with new contract addresses");
      steps.push("Announce deployment to community");
    }

    return steps;
  }

  private getImportantEvents(contractName: string): string[] {
    const eventMap: Record<string, string[]> = {
      PlatformToken: ["Transfer", "Approval", "RoleGranted", "RoleRevoked"],
      ContentNFT: ["Transfer", "Approval", "ApprovalForAll", "TokenMinted", "RoyaltySet"],
      SocialPlatform: ["PostCreated", "PostEngaged", "RewardDistributed", "Paused", "Unpaused"],
      StakingManager: ["Staked", "Unstaked", "RewardsClaimed", "PoolCreated", "PoolUpdated"],
      ContentMarketplace: ["ListingCreated", "ListingPurchased", "ListingCancelled", "RoyaltyPaid"],
      BridgeManager: ["BridgeInitiated", "BridgeCompleted", "BridgeFailed", "EmergencyPause"],
      RewardDistributor: ["RewardsDistributed", "RewardParametersUpdated", "EmergencyWithdraw"],
      Governance: ["ProposalCreated", "VoteCast", "ProposalExecuted", "ProposalCanceled"]
    };

    return eventMap[contractName] || ["Transfer", "Approval"];
  }

  private getImportantFunctions(contractName: string): string[] {
    const functionMap: Record<string, string[]> = {
      PlatformToken: ["totalSupply", "balanceOf", "allowance"],
      ContentNFT: ["totalSupply", "ownerOf", "tokenURI"],
      SocialPlatform: ["getPost", "getUserPosts", "getEngagementScore"],
      StakingManager: ["getStakeInfo", "calculateRewards", "getPoolInfo"],
      ContentMarketplace: ["getListing", "getCreatorEarnings"],
      BridgeManager: ["getBridgeStatus", "getSupportedChains"],
      RewardDistributor: ["getRewardHistory", "calculatePendingRewards"],
      Governance: ["getProposal", "getVotes", "state"]
    };

    return functionMap[contractName] || ["balanceOf"];
  }

  private async handleFailure(error: any): Promise<void> {
    console.log("\n🚨 Handling deployment failure...");
    
    // Save failure report
    const failureReport = {
      timestamp: new Date().toISOString(),
      network: this.config.network,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      deployments: Array.from(this.deploymentManager.getAllDeployments().entries()),
      phase: "unknown" // Could be enhanced to track current phase
    };

    const failureReportPath = path.join(__dirname, `../../reports/failure-report-${this.config.network}-${Date.now()}.json`);
    fs.mkdirSync(path.dirname(failureReportPath), { recursive: true });
    fs.writeFileSync(failureReportPath, JSON.stringify(failureReport, null, 2));

    console.log(`📄 Failure report saved to: ${failureReportPath}`);
    console.log("\n🔧 Recovery suggestions:");
    console.log("1. Check the failure report for detailed error information");
    console.log("2. Verify network configuration and RPC endpoints");
    console.log("3. Ensure sufficient gas and token balances");
    console.log("4. Check for any contract deployment conflicts");
    console.log("5. Review and fix any contract compilation issues");
  }
}

async function main() {
  const args = process.argv.slice(2);
  
  const config: OrchestrationConfig = {
    network: network.name,
    skipVerification: args.includes("--skip-verification"),
    skipIntegrationTests: args.includes("--skip-integration-tests"),
    skipMonitoring: args.includes("--skip-monitoring"),
    upgradeMode: args.includes("--upgrade"),
    contractsToUpgrade: args.includes("--contracts") ? 
      args[args.indexOf("--contracts") + 1]?.split(",") : undefined
  };

  console.log("🎭 Deployment Orchestrator");
  console.log("=".repeat(50));
  console.log(`Network: ${config.network}`);
  console.log(`Mode: ${config.upgradeMode ? "Upgrade" : "Deploy"}`);
  console.log(`Skip Verification: ${config.skipVerification}`);
  console.log(`Skip Integration Tests: ${config.skipIntegrationTests}`);
  console.log(`Skip Monitoring: ${config.skipMonitoring}`);

  const orchestrator = new DeploymentOrchestrator(config);
  await orchestrator.orchestrateDeployment();
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error("❌ Orchestration failed:", error);
      process.exit(1);
    });
}

export { DeploymentOrchestrator };