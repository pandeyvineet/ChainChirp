import { ethers, network } from "hardhat";
import { DeploymentManager } from "../DeploymentManager";
import { Contract } from "ethers";
import { expect } from "chai";

interface IntegrationTestResult {
  testSuite: string;
  passed: boolean;
  tests: TestResult[];
  errors: string[];
  gasUsed: number;
}

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  gasUsed?: number;
}

export class IntegrationTester {
  private deploymentManager: DeploymentManager;
  private contracts: Map<string, Contract> = new Map();
  private results: IntegrationTestResult[] = [];

  constructor(deploymentManager: DeploymentManager) {
    this.deploymentManager = deploymentManager;
  }

  async runAllIntegrationTests(): Promise<IntegrationTestResult[]> {
    console.log("🧪 Starting integration tests...");
    
    // Load all deployed contracts
    await this.loadContracts();

    // Run test suites
    await this.testTokenIntegration();
    await this.testNFTIntegration();
    await this.testSocialPlatformIntegration();
    await this.testStakingIntegration();
    await this.testMarketplaceIntegration();
    await this.testBridgeIntegration();
    await this.testRewardDistributionIntegration();
    await this.testGovernanceIntegration();
    await this.testEndToEndWorkflow();

    this.generateIntegrationReport();
    return this.results;
  }

  private async loadContracts(): Promise<void> {
    console.log("📦 Loading deployed contracts...");
    
    const deployments = this.deploymentManager.getAllDeployments();
    for (const [contractName, deployment] of deployments) {
      try {
        const contract = await this.deploymentManager.getContract(contractName);
        this.contracts.set(contractName, contract);
        console.log(`✅ Loaded ${contractName}`);
      } catch (error) {
        console.error(`❌ Failed to load ${contractName}:`, error);
      }
    }
  }

  private async testTokenIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "Token Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const token = this.contracts.get("PlatformToken");
    if (!token) {
      result.errors.push("PlatformToken not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    const [deployer, user1] = await ethers.getSigners();

    // Test token transfer
    await this.runIntegrationTest(result, "Token transfer works", async () => {
      const amount = ethers.parseEther("100");
      const initialBalance = await token.balanceOf(user1.address);
      
      await token.transfer(user1.address, amount);
      
      const finalBalance = await token.balanceOf(user1.address);
      expect(finalBalance - initialBalance).to.equal(amount);
    });

    // Test token approval
    await this.runIntegrationTest(result, "Token approval works", async () => {
      const amount = ethers.parseEther("50");
      
      await token.connect(user1).approve(deployer.address, amount);
      
      const allowance = await token.allowance(user1.address, deployer.address);
      expect(allowance).to.equal(amount);
    });

    this.results.push(result);
  }

  private async testNFTIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "NFT Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const nft = this.contracts.get("ContentNFT");
    if (!nft) {
      result.errors.push("ContentNFT not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    const [deployer, user1] = await ethers.getSigners();

    // Test NFT minting
    await this.runIntegrationTest(result, "NFT minting works", async () => {
      const contentHash = "QmTestContent123";
      const royaltyPercentage = 500; // 5%
      
      const tx = await nft.mintContent(
        user1.address,
        contentHash,
        { licenseType: 0, terms: "Standard License" },
        royaltyPercentage
      );
      
      const receipt = await tx.wait();
      const tokenId = 1; // Assuming first mint
      
      const owner = await nft.ownerOf(tokenId);
      expect(owner).to.equal(user1.address);
    });

    // Test royalty info
    await this.runIntegrationTest(result, "Royalty info works", async () => {
      const tokenId = 1;
      const salePrice = ethers.parseEther("1");
      
      const [recipient, royaltyAmount] = await nft.royaltyInfo(tokenId, salePrice);
      
      expect(recipient).to.equal(user1.address);
      expect(royaltyAmount).to.equal(salePrice * BigInt(500) / BigInt(10000)); // 5%
    });

    this.results.push(result);
  }

  private async testSocialPlatformIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "Social Platform Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const socialPlatform = this.contracts.get("SocialPlatform");
    const token = this.contracts.get("PlatformToken");
    const nft = this.contracts.get("ContentNFT");

    if (!socialPlatform || !token || !nft) {
      result.errors.push("Required contracts not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    const [deployer, user1] = await ethers.getSigners();

    // Test post creation
    await this.runIntegrationTest(result, "Post creation works", async () => {
      const contentHash = "QmPostContent123";
      
      const tx = await socialPlatform.connect(user1).createPost(contentHash, 0); // TEXT type
      const receipt = await tx.wait();
      
      const postId = 1; // Assuming first post
      const post = await socialPlatform.getPost(postId);
      
      expect(post.author).to.equal(user1.address);
      expect(post.contentHash).to.equal(contentHash);
    });

    // Test engagement
    await this.runIntegrationTest(result, "Post engagement works", async () => {
      const postId = 1;
      const initialBalance = await token.balanceOf(user1.address);
      
      await socialPlatform.connect(deployer).engageWithPost(postId, 0); // LIKE
      
      // Check if rewards were distributed
      const finalBalance = await token.balanceOf(user1.address);
      expect(finalBalance).to.be.gt(initialBalance);
    });

    this.results.push(result);
  }

  private async testStakingIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "Staking Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const stakingManager = this.contracts.get("StakingManager");
    const token = this.contracts.get("PlatformToken");

    if (!stakingManager || !token) {
      result.errors.push("Required contracts not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    const [deployer, user1] = await ethers.getSigners();

    // Test pool creation
    await this.runIntegrationTest(result, "Staking pool creation works", async () => {
      const rewardRate = ethers.parseEther("0.1"); // 0.1 tokens per second
      const lockPeriod = 86400; // 1 day
      
      await stakingManager.createStakePool(
        await token.getAddress(),
        rewardRate,
        lockPeriod,
        false // doesn't support NFTs
      );
      
      const poolCount = await stakingManager.getPoolCount();
      expect(poolCount).to.equal(1);
    });

    // Test staking
    await this.runIntegrationTest(result, "Token staking works", async () => {
      const poolId = 0;
      const stakeAmount = ethers.parseEther("100");
      
      // First approve tokens
      await token.connect(user1).approve(await stakingManager.getAddress(), stakeAmount);
      
      // Then stake
      await stakingManager.connect(user1).stake(poolId, stakeAmount);
      
      const stakeInfo = await stakingManager.getUserStakeInfo(user1.address, poolId);
      expect(stakeInfo.amount).to.equal(stakeAmount);
    });

    this.results.push(result);
  }

  private async testMarketplaceIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "Marketplace Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const marketplace = this.contracts.get("ContentMarketplace");
    const nft = this.contracts.get("ContentNFT");
    const token = this.contracts.get("PlatformToken");

    if (!marketplace || !nft || !token) {
      result.errors.push("Required contracts not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    const [deployer, user1, user2] = await ethers.getSigners();

    // Test listing creation
    await this.runIntegrationTest(result, "Content listing works", async () => {
      const tokenId = 1; // Assuming NFT exists from previous tests
      const price = ethers.parseEther("1");
      const duration = 86400; // 1 day
      
      // Approve marketplace to handle NFT
      await nft.connect(user1).approve(await marketplace.getAddress(), tokenId);
      
      await marketplace.connect(user1).listContent(
        tokenId,
        price,
        0, // NON_EXCLUSIVE
        duration,
        "0x0000000000000000000000000000000000000000000000000000000000000000"
      );
      
      const listing = await marketplace.getListing(1);
      expect(listing.seller).to.equal(user1.address);
      expect(listing.price).to.equal(price);
    });

    this.results.push(result);
  }

  private async testBridgeIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "Bridge Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const bridgeManager = this.contracts.get("BridgeManager");
    const token = this.contracts.get("PlatformToken");

    if (!bridgeManager || !token) {
      result.errors.push("Required contracts not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    // Test bridge initialization (basic test since we can't actually bridge in tests)
    await this.runIntegrationTest(result, "Bridge manager is configured", async () => {
      const bridgeToken = await bridgeManager.bridgeToken();
      expect(bridgeToken).to.equal(await token.getAddress());
    });

    this.results.push(result);
  }

  private async testRewardDistributionIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "Reward Distribution Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const rewardDistributor = this.contracts.get("RewardDistributor");
    const token = this.contracts.get("PlatformToken");

    if (!rewardDistributor || !token) {
      result.errors.push("Required contracts not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    // Test reward distributor configuration
    await this.runIntegrationTest(result, "Reward distributor is configured", async () => {
      const rewardToken = await rewardDistributor.rewardToken();
      expect(rewardToken).to.equal(await token.getAddress());
    });

    this.results.push(result);
  }

  private async testGovernanceIntegration(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "Governance Integration",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const governance = this.contracts.get("Governance");
    const token = this.contracts.get("PlatformToken");

    if (!governance || !token) {
      result.errors.push("Required contracts not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    // Test governance configuration
    await this.runIntegrationTest(result, "Governance is configured", async () => {
      const votingToken = await governance.token();
      expect(votingToken).to.equal(await token.getAddress());
    });

    this.results.push(result);
  }

  private async testEndToEndWorkflow(): Promise<void> {
    const result: IntegrationTestResult = {
      testSuite: "End-to-End Workflow",
      passed: true,
      tests: [],
      errors: [],
      gasUsed: 0
    };

    const socialPlatform = this.contracts.get("SocialPlatform");
    const token = this.contracts.get("PlatformToken");
    const nft = this.contracts.get("ContentNFT");
    const marketplace = this.contracts.get("ContentMarketplace");

    if (!socialPlatform || !token || !nft || !marketplace) {
      result.errors.push("Required contracts not found");
      result.passed = false;
      this.results.push(result);
      return;
    }

    const [deployer, creator, buyer] = await ethers.getSigners();

    // Test complete workflow: Create post -> Engage -> List on marketplace
    await this.runIntegrationTest(result, "Complete content workflow", async () => {
      // 1. Creator creates a post
      const contentHash = "QmWorkflowContent123";
      await socialPlatform.connect(creator).createPost(contentHash, 1); // IMAGE type
      
      // 2. Someone engages with the post
      await socialPlatform.connect(buyer).engageWithPost(2, 0); // LIKE (assuming postId 2)
      
      // 3. Creator lists the content NFT on marketplace
      const tokenId = 2; // Assuming this is the NFT ID for the post
      const price = ethers.parseEther("0.5");
      
      await nft.connect(creator).approve(await marketplace.getAddress(), tokenId);
      await marketplace.connect(creator).listContent(
        tokenId,
        price,
        1, // EXCLUSIVE
        86400, // 1 day
        "0x0000000000000000000000000000000000000000000000000000000000000000"
      );
      
      // 4. Buyer purchases the license
      await token.connect(buyer).approve(await marketplace.getAddress(), price);
      await marketplace.connect(buyer).purchaseLicense(2); // Assuming listing ID 2
      
      // Verify the workflow completed successfully
      const listing = await marketplace.getListing(2);
      expect(listing.active).to.be.false; // Should be inactive after purchase
    });

    this.results.push(result);
  }

  private async runIntegrationTest(
    result: IntegrationTestResult,
    testName: string,
    testFunction: () => Promise<void>
  ): Promise<void> {
    try {
      const startTime = Date.now();
      await testFunction();
      const endTime = Date.now();
      
      result.tests.push({
        name: testName,
        passed: true,
        gasUsed: endTime - startTime // Using time as a proxy for complexity
      });
      
      console.log(`  ✅ ${testName}`);
    } catch (error) {
      result.tests.push({
        name: testName,
        passed: false,
        error: error instanceof Error ? error.message : String(error)
      });
      
      result.passed = false;
      console.log(`  ❌ ${testName}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private generateIntegrationReport(): void {
    console.log("\n🧪 Integration Test Report");
    console.log("=".repeat(50));

    let totalTests = 0;
    let passedTests = 0;
    let failedSuites = 0;

    for (const result of this.results) {
      totalTests += result.tests.length;
      passedTests += result.tests.filter(t => t.passed).length;
      
      if (!result.passed) {
        failedSuites++;
      }

      console.log(`\n${result.testSuite}:`);
      console.log(`  Status: ${result.passed ? "✅ PASSED" : "❌ FAILED"}`);
      console.log(`  Tests: ${result.tests.filter(t => t.passed).length}/${result.tests.length} passed`);
      
      if (result.errors.length > 0) {
        console.log(`  Errors:`);
        result.errors.forEach(error => console.log(`    - ${error}`));
      }
    }

    console.log("\n" + "=".repeat(50));
    console.log(`📈 Summary:`);
    console.log(`  Test Suites: ${this.results.length - failedSuites}/${this.results.length} passed`);
    console.log(`  Tests: ${passedTests}/${totalTests} passed`);
    console.log(`  Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

    if (failedSuites === 0) {
      console.log("\n🎉 All integration tests passed!");
    } else {
      console.log(`\n⚠️  ${failedSuites} test suite(s) failed`);
    }
  }

  getResults(): IntegrationTestResult[] {
    return this.results;
  }

  hasFailures(): boolean {
    return this.results.some(result => !result.passed);
  }
}

async function main() {
  console.log("🚀 Starting integration tests...");
  console.log(`Network: ${network.name}`);

  const deploymentManager = new DeploymentManager({
    network: network.name,
    verify: false,
    saveDeployments: false,
    upgradeableProxies: false
  });

  const tester = new IntegrationTester(deploymentManager);
  const results = await tester.runAllIntegrationTests();

  // Save results
  const resultsPath = `./integration-test-results-${network.name}-${Date.now()}.json`;
  const fs = require("fs");
  fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
  console.log(`\n📁 Integration test results saved to: ${resultsPath}`);

  // Exit with error code if any tests failed
  if (tester.hasFailures()) {
    process.exit(1);
  }
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error("❌ Integration tests failed:", error);
      process.exit(1);
    });
}

export { IntegrationTester };