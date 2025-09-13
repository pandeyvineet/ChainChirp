import { ethers, network } from "hardhat";
import { DeploymentManager } from "../DeploymentManager";
import { Contract } from "ethers";
import { expect } from "chai";

interface VerificationResult {
  contract: string;
  address: string;
  passed: boolean;
  tests: TestResult[];
  errors: string[];
}

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  gasUsed?: number;
}

export class DeploymentVerifier {
  private deploymentManager: DeploymentManager;
  private results: VerificationResult[] = [];

  constructor(deploymentManager: DeploymentManager) {
    this.deploymentManager = deploymentManager;
  }

  async verifyAllDeployments(): Promise<VerificationResult[]> {
    console.log("🔍 Starting deployment verification...");
    
    const deployments = this.deploymentManager.getAllDeployments();
    
    for (const [contractName, deployment] of deployments) {
      console.log(`\n📋 Verifying ${contractName}...`);
      const result = await this.verifyContract(contractName);
      this.results.push(result);
    }

    this.generateVerificationReport();
    return this.results;
  }

  private async verifyContract(contractName: string): Promise<VerificationResult> {
    const deployment = this.deploymentManager.getDeployment(contractName);
    if (!deployment) {
      return {
        contract: contractName,
        address: "",
        passed: false,
        tests: [],
        errors: ["Contract not found in deployments"]
      };
    }

    const result: VerificationResult = {
      contract: contractName,
      address: deployment.address,
      passed: true,
      tests: [],
      errors: []
    };

    try {
      const contract = await this.deploymentManager.getContract(contractName);
      
      // Basic deployment verification
      await this.verifyBasicDeployment(contract, result);
      
      // Contract-specific verification
      switch (contractName) {
        case "PlatformToken":
          await this.verifyPlatformToken(contract, result);
          break;
        case "ContentNFT":
          await this.verifyContentNFT(contract, result);
          break;
        case "SocialPlatform":
          await this.verifySocialPlatform(contract, result);
          break;
        case "StakingManager":
          await this.verifyStakingManager(contract, result);
          break;
        case "ContentMarketplace":
          await this.verifyContentMarketplace(contract, result);
          break;
        case "BridgeManager":
          await this.verifyBridgeManager(contract, result);
          break;
        case "RewardDistributor":
          await this.verifyRewardDistributor(contract, result);
          break;
        case "Governance":
          await this.verifyGovernance(contract, result);
          break;
        default:
          await this.verifyGenericContract(contract, result);
      }

      // Check if any tests failed
      result.passed = result.tests.every(test => test.passed) && result.errors.length === 0;

    } catch (error) {
      result.passed = false;
      result.errors.push(`Verification failed: ${error instanceof Error ? error.message : String(error)}`);
    }

    return result;
  }

  private async verifyBasicDeployment(contract: Contract, result: VerificationResult): Promise<void> {
    // Test 1: Contract has code
    await this.runTest(result, "Contract has code", async () => {
      const code = await ethers.provider.getCode(await contract.getAddress());
      expect(code).to.not.equal("0x");
    });

    // Test 2: Contract is responsive
    await this.runTest(result, "Contract is responsive", async () => {
      // Try to call a view function (most contracts have owner or similar)
      try {
        if (contract.owner) {
          await contract.owner();
        } else if (contract.hasRole) {
          const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";
          await contract.hasRole(DEFAULT_ADMIN_ROLE, await contract.getAddress());
        }
      } catch (error) {
        // If specific functions don't exist, just check if we can get the address
        await contract.getAddress();
      }
    });
  }

  private async verifyPlatformToken(contract: Contract, result: VerificationResult): Promise<void> {
    // Test token basic properties
    await this.runTest(result, "Token has name", async () => {
      const name = await contract.name();
      expect(name).to.be.a("string").and.not.be.empty;
    });

    await this.runTest(result, "Token has symbol", async () => {
      const symbol = await contract.symbol();
      expect(symbol).to.be.a("string").and.not.be.empty;
    });

    await this.runTest(result, "Token has decimals", async () => {
      const decimals = await contract.decimals();
      expect(decimals).to.equal(18);
    });

    await this.runTest(result, "Token has total supply", async () => {
      const totalSupply = await contract.totalSupply();
      expect(totalSupply).to.be.gt(0);
    });

    // Test minting functionality
    await this.runTest(result, "Minter role exists", async () => {
      const MINTER_ROLE = await contract.MINTER_ROLE();
      expect(MINTER_ROLE).to.be.a("string");
    });
  }

  private async verifyContentNFT(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "NFT has name", async () => {
      const name = await contract.name();
      expect(name).to.be.a("string").and.not.be.empty;
    });

    await this.runTest(result, "NFT has symbol", async () => {
      const symbol = await contract.symbol();
      expect(symbol).to.be.a("string").and.not.be.empty;
    });

    await this.runTest(result, "Supports ERC721 interface", async () => {
      const supportsInterface = await contract.supportsInterface("0x80ac58cd");
      expect(supportsInterface).to.be.true;
    });

    await this.runTest(result, "Supports ERC2981 royalty interface", async () => {
      const supportsInterface = await contract.supportsInterface("0x2a55205a");
      expect(supportsInterface).to.be.true;
    });
  }

  private async verifySocialPlatform(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "Platform token is set", async () => {
      const tokenAddress = await contract.platformToken();
      expect(tokenAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });

    await this.runTest(result, "Content NFT is set", async () => {
      const nftAddress = await contract.contentNFT();
      expect(nftAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });

    await this.runTest(result, "Post counter initialized", async () => {
      const postCount = await contract.getPostCount();
      expect(postCount).to.be.gte(0);
    });
  }

  private async verifyStakingManager(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "Staking token is set", async () => {
      const tokenAddress = await contract.stakingToken();
      expect(tokenAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });

    await this.runTest(result, "Pool counter initialized", async () => {
      const poolCount = await contract.getPoolCount();
      expect(poolCount).to.be.gte(0);
    });
  }

  private async verifyContentMarketplace(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "Content NFT is set", async () => {
      const nftAddress = await contract.contentNFT();
      expect(nftAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });

    await this.runTest(result, "Platform fee is reasonable", async () => {
      const platformFee = await contract.platformFeePercentage();
      expect(platformFee).to.be.lte(1000); // Max 10%
    });
  }

  private async verifyBridgeManager(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "Bridge token is set", async () => {
      const tokenAddress = await contract.bridgeToken();
      expect(tokenAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });

    await this.runTest(result, "Supported chains configured", async () => {
      const chainCount = await contract.getSupportedChainsCount();
      expect(chainCount).to.be.gte(0);
    });
  }

  private async verifyRewardDistributor(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "Reward token is set", async () => {
      const tokenAddress = await contract.rewardToken();
      expect(tokenAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });

    await this.runTest(result, "Social platform is set", async () => {
      const platformAddress = await contract.socialPlatform();
      expect(platformAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });
  }

  private async verifyGovernance(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "Voting token is set", async () => {
      const tokenAddress = await contract.token();
      expect(tokenAddress).to.not.equal("0x0000000000000000000000000000000000000000");
    });

    await this.runTest(result, "Voting delay is set", async () => {
      const votingDelay = await contract.votingDelay();
      expect(votingDelay).to.be.gte(0);
    });

    await this.runTest(result, "Voting period is set", async () => {
      const votingPeriod = await contract.votingPeriod();
      expect(votingPeriod).to.be.gt(0);
    });
  }

  private async verifyGenericContract(contract: Contract, result: VerificationResult): Promise<void> {
    await this.runTest(result, "Contract is accessible", async () => {
      // Just verify we can get the address
      const address = await contract.getAddress();
      expect(address).to.be.a("string").and.match(/^0x[a-fA-F0-9]{40}$/);
    });
  }

  private async runTest(
    result: VerificationResult,
    testName: string,
    testFunction: () => Promise<void>
  ): Promise<void> {
    try {
      const startGas = await ethers.provider.getBalance(await ethers.provider.getSigner().getAddress());
      await testFunction();
      const endGas = await ethers.provider.getBalance(await ethers.provider.getSigner().getAddress());
      
      result.tests.push({
        name: testName,
        passed: true,
        gasUsed: Number(startGas - endGas)
      });
      
      console.log(`  ✅ ${testName}`);
    } catch (error) {
      result.tests.push({
        name: testName,
        passed: false,
        error: error instanceof Error ? error.message : String(error)
      });
      
      console.log(`  ❌ ${testName}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private generateVerificationReport(): void {
    console.log("\n📊 Deployment Verification Report");
    console.log("=".repeat(50));

    let totalTests = 0;
    let passedTests = 0;
    let failedContracts = 0;

    for (const result of this.results) {
      totalTests += result.tests.length;
      passedTests += result.tests.filter(t => t.passed).length;
      
      if (!result.passed) {
        failedContracts++;
      }

      console.log(`\n${result.contract} (${result.address}):`);
      console.log(`  Status: ${result.passed ? "✅ PASSED" : "❌ FAILED"}`);
      console.log(`  Tests: ${result.tests.filter(t => t.passed).length}/${result.tests.length} passed`);
      
      if (result.errors.length > 0) {
        console.log(`  Errors:`);
        result.errors.forEach(error => console.log(`    - ${error}`));
      }
    }

    console.log("\n" + "=".repeat(50));
    console.log(`📈 Summary:`);
    console.log(`  Contracts: ${this.results.length - failedContracts}/${this.results.length} passed`);
    console.log(`  Tests: ${passedTests}/${totalTests} passed`);
    console.log(`  Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

    if (failedContracts === 0) {
      console.log("\n🎉 All deployments verified successfully!");
    } else {
      console.log(`\n⚠️  ${failedContracts} contract(s) failed verification`);
    }
  }

  getResults(): VerificationResult[] {
    return this.results;
  }

  hasFailures(): boolean {
    return this.results.some(result => !result.passed);
  }
}

async function main() {
  console.log("🚀 Starting deployment verification...");
  console.log(`Network: ${network.name}`);

  const deploymentManager = new DeploymentManager({
    network: network.name,
    verify: false,
    saveDeployments: false,
    upgradeableProxies: false
  });

  const verifier = new DeploymentVerifier(deploymentManager);
  const results = await verifier.verifyAllDeployments();

  // Save results
  const resultsPath = `./verification-results-${network.name}-${Date.now()}.json`;
  const fs = require("fs");
  fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
  console.log(`\n📁 Verification results saved to: ${resultsPath}`);

  // Exit with error code if any verifications failed
  if (verifier.hasFailures()) {
    process.exit(1);
  }
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error("❌ Verification failed:", error);
      process.exit(1);
    });
}

export { DeploymentVerifier };