import { ethers, network } from "hardhat";
import { DeploymentManager, DeploymentConfig } from "./DeploymentManager";
import { Contract } from "ethers";

interface DeployedContracts {
  platformToken: Contract;
  contentNFT: Contract;
  socialPlatform: Contract;
  stakingManager: Contract;
  contentMarketplace: Contract;
  bridgeManager: Contract;
  ccipReceiver: Contract;
  rewardDistributor: Contract;
  governance: Contract;
  governanceTimelock: Contract;
  // Utility contracts
  emergencyPause: Contract;
  rateLimiter: Contract;
  securityMonitor: Contract;
}

async function main() {
  console.log("🚀 Starting comprehensive deployment...");
  console.log(`Network: ${network.name}`);
  console.log(`Chain ID: ${network.config.chainId}`);

  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)));

  // Configuration based on network
  const config: DeploymentConfig = {
    network: network.name,
    verify: !["hardhat", "localhost"].includes(network.name),
    saveDeployments: true,
    upgradeableProxies: true,
    gasPrice: network.name === "polygon" ? "30000000000" : undefined, // 30 gwei for Polygon
  };

  const deploymentManager = new DeploymentManager(config);
  const contracts: Partial<DeployedContracts> = {};

  try {
    // 1. Deploy utility contracts first
    console.log("\n🔧 Deploying utility contracts...");
    
    contracts.emergencyPause = await deploymentManager.deployContract("EmergencyPause");
    contracts.rateLimiter = await deploymentManager.deployContract("RateLimiter");
    contracts.securityMonitor = await deploymentManager.deployContract("SecurityMonitor");

    // 2. Deploy core token contract
    console.log("\n💰 Deploying Platform Token...");
    const tokenName = "SocialPlatformToken";
    const tokenSymbol = "SPT";
    const initialSupply = ethers.parseEther("1000000000"); // 1 billion tokens

    if (config.upgradeableProxies) {
      const { proxy: platformTokenProxy } = await deploymentManager.deployProxy(
        "PlatformToken",
        [tokenName, tokenSymbol, initialSupply, deployer.address]
      );
      contracts.platformToken = platformTokenProxy;
    } else {
      contracts.platformToken = await deploymentManager.deployContract(
        "PlatformToken",
        [tokenName, tokenSymbol, initialSupply, deployer.address]
      );
    }

    // 3. Deploy Content NFT contract
    console.log("\n🎨 Deploying Content NFT...");
    const nftName = "SocialContentNFT";
    const nftSymbol = "SCN";
    const baseTokenURI = "https://api.socialplatform.com/metadata/";

    if (config.upgradeableProxies) {
      const { proxy: contentNFTProxy } = await deploymentManager.deployProxy(
        "ContentNFT",
        [nftName, nftSymbol, baseTokenURI, deployer.address]
      );
      contracts.contentNFT = contentNFTProxy;
    } else {
      contracts.contentNFT = await deploymentManager.deployContract(
        "ContentNFT",
        [nftName, nftSymbol, baseTokenURI, deployer.address]
      );
    }

    // 4. Deploy Social Platform contract
    console.log("\n📱 Deploying Social Platform...");
    if (config.upgradeableProxies) {
      const { proxy: socialPlatformProxy } = await deploymentManager.deployProxy(
        "SocialPlatform",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.contentNFT!.getAddress(),
          deployer.address
        ]
      );
      contracts.socialPlatform = socialPlatformProxy;
    } else {
      contracts.socialPlatform = await deploymentManager.deployContract(
        "SocialPlatform",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.contentNFT!.getAddress(),
          deployer.address
        ]
      );
    }

    // 5. Deploy Staking Manager
    console.log("\n🥩 Deploying Staking Manager...");
    if (config.upgradeableProxies) {
      const { proxy: stakingManagerProxy } = await deploymentManager.deployProxy(
        "StakingManager",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.contentNFT!.getAddress(),
          deployer.address
        ]
      );
      contracts.stakingManager = stakingManagerProxy;
    } else {
      contracts.stakingManager = await deploymentManager.deployContract(
        "StakingManager",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.contentNFT!.getAddress(),
          deployer.address
        ]
      );
    }

    // 6. Deploy Content Marketplace
    console.log("\n🛒 Deploying Content Marketplace...");
    const platformFeePercentage = 250; // 2.5%
    
    if (config.upgradeableProxies) {
      const { proxy: marketplaceProxy } = await deploymentManager.deployProxy(
        "ContentMarketplace",
        [
          await contracts.contentNFT!.getAddress(),
          await contracts.platformToken!.getAddress(),
          deployer.address,
          platformFeePercentage
        ]
      );
      contracts.contentMarketplace = marketplaceProxy;
    } else {
      contracts.contentMarketplace = await deploymentManager.deployContract(
        "ContentMarketplace",
        [
          await contracts.contentNFT!.getAddress(),
          await contracts.platformToken!.getAddress(),
          deployer.address,
          platformFeePercentage
        ]
      );
    }

    // 7. Deploy Bridge Infrastructure
    console.log("\n🌉 Deploying Bridge Infrastructure...");
    
    // Deploy CCIP Receiver first
    const chainlinkRouter = getChainlinkRouter(network.name);
    contracts.ccipReceiver = await deploymentManager.deployContract(
      "CCIPReceiver",
      [chainlinkRouter, await contracts.platformToken!.getAddress()]
    );

    // Deploy Bridge Manager
    if (config.upgradeableProxies) {
      const { proxy: bridgeManagerProxy } = await deploymentManager.deployProxy(
        "BridgeManager",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.ccipReceiver!.getAddress(),
          deployer.address
        ]
      );
      contracts.bridgeManager = bridgeManagerProxy;
    } else {
      contracts.bridgeManager = await deploymentManager.deployContract(
        "BridgeManager",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.ccipReceiver!.getAddress(),
          deployer.address
        ]
      );
    }

    // 8. Deploy Reward Distributor
    console.log("\n🎁 Deploying Reward Distributor...");
    if (config.upgradeableProxies) {
      const { proxy: rewardDistributorProxy } = await deploymentManager.deployProxy(
        "RewardDistributor",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.socialPlatform!.getAddress(),
          await contracts.stakingManager!.getAddress(),
          deployer.address
        ]
      );
      contracts.rewardDistributor = rewardDistributorProxy;
    } else {
      contracts.rewardDistributor = await deploymentManager.deployContract(
        "RewardDistributor",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.socialPlatform!.getAddress(),
          await contracts.stakingManager!.getAddress(),
          deployer.address
        ]
      );
    }

    // 9. Deploy Governance Infrastructure
    console.log("\n🏛️ Deploying Governance Infrastructure...");
    
    // Deploy Timelock first
    const timelockDelay = 2 * 24 * 60 * 60; // 2 days
    contracts.governanceTimelock = await deploymentManager.deployContract(
      "GovernanceTimelock",
      [timelockDelay, [deployer.address], [deployer.address], deployer.address]
    );

    // Deploy Governance
    const votingDelay = 1; // 1 block
    const votingPeriod = 45818; // ~1 week (assuming 13.2s block time)
    const proposalThreshold = ethers.parseEther("100000"); // 100k tokens

    if (config.upgradeableProxies) {
      const { proxy: governanceProxy } = await deploymentManager.deployProxy(
        "Governance",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.governanceTimelock!.getAddress(),
          votingDelay,
          votingPeriod,
          proposalThreshold
        ]
      );
      contracts.governance = governanceProxy;
    } else {
      contracts.governance = await deploymentManager.deployContract(
        "Governance",
        [
          await contracts.platformToken!.getAddress(),
          await contracts.governanceTimelock!.getAddress(),
          votingDelay,
          votingPeriod,
          proposalThreshold
        ]
      );
    }

    // 10. Configure contract permissions and roles
    console.log("\n🔐 Configuring contract permissions...");
    await configurePermissions(contracts as DeployedContracts, deployer.address);

    // 11. Generate deployment summary
    console.log(deploymentManager.generateDeploymentSummary());

    console.log("\n🎉 Deployment completed successfully!");
    console.log("\n📝 Next steps:");
    console.log("1. Update frontend contract addresses");
    console.log("2. Configure monitoring and alerting");
    console.log("3. Run deployment verification tests");
    console.log("4. Set up contract upgrade procedures");

  } catch (error) {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  }
}

function getChainlinkRouter(networkName: string): string {
  const routers: Record<string, string> = {
    polygon: "0x3C3D92629A02a8D95D5CB9650fe49C3544f69B43",
    mumbai: "0x70499c328e1E2a3c41108bd3730F6670a44595D1",
    arbitrum: "0x141fa059441E0ca23ce184B6A78bafD2A517DdE8",
    arbitrumGoerli: "0x88E492127709447A5ABEFdaB8788a15B4567589E",
    mainnet: "0x80226fc0Ee2b096224EeAc085Bb9a8cba1146f7D",
    goerli: "0xD0daae2231E9CB96b94C8512223533293C3693Bf",
    // Add more networks as needed
  };

  return routers[networkName] || "0x0000000000000000000000000000000000000000";
}

async function configurePermissions(contracts: DeployedContracts, admin: string): Promise<void> {
  console.log("Setting up contract permissions...");

  // Grant minter role to Social Platform for token rewards
  const MINTER_ROLE = await contracts.platformToken.MINTER_ROLE();
  await contracts.platformToken.grantRole(MINTER_ROLE, await contracts.socialPlatform.getAddress());
  await contracts.platformToken.grantRole(MINTER_ROLE, await contracts.rewardDistributor.getAddress());

  // Grant minter role to Social Platform for NFT creation
  const NFT_MINTER_ROLE = await contracts.contentNFT.MINTER_ROLE();
  await contracts.contentNFT.grantRole(NFT_MINTER_ROLE, await contracts.socialPlatform.getAddress());

  // Configure marketplace permissions
  const MARKETPLACE_ROLE = await contracts.contentNFT.MARKETPLACE_ROLE();
  await contracts.contentNFT.grantRole(MARKETPLACE_ROLE, await contracts.contentMarketplace.getAddress());

  console.log("✅ Contract permissions configured");
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

export { main as deployAll };