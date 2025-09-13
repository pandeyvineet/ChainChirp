import { ethers, network } from "hardhat";
import { DeploymentManager } from "./DeploymentManager";

async function testDeploymentSystem() {
  console.log("🧪 Testing deployment system...");
  console.log(`Network: ${network.name}`);

  try {
    // Test 1: Initialize DeploymentManager
    console.log("\n1. Testing DeploymentManager initialization...");
    const deploymentManager = new DeploymentManager({
      network: network.name,
      verify: false,
      saveDeployments: true,
      upgradeableProxies: false
    });
    console.log("✅ DeploymentManager initialized successfully");

    // Test 2: Check if we can get signers
    console.log("\n2. Testing signer access...");
    const [deployer] = await ethers.getSigners();
    console.log(`✅ Deployer address: ${deployer.address}`);
    console.log(`✅ Balance: ${ethers.formatEther(await deployer.provider.getBalance(deployer.address))} ETH`);

    // Test 3: Check if we can access contract factories
    console.log("\n3. Testing contract factory access...");
    try {
      const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
      console.log("✅ PlatformToken factory accessible");
    } catch (error) {
      console.log("⚠️ PlatformToken factory not accessible (contracts may not be compiled)");
    }

    // Test 4: Test configuration loading
    console.log("\n4. Testing configuration loading...");
    const fs = require("fs");
    const path = require("path");
    
    const configPath = path.join(__dirname, `configs/${network.name}.json`);
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
      console.log(`✅ Configuration loaded for ${network.name}`);
      console.log(`   - Verify: ${config.verify}`);
      console.log(`   - Upgradeable Proxies: ${config.upgradeableProxies}`);
    } else {
      console.log(`⚠️ No configuration found for ${network.name}`);
    }

    // Test 5: Test directory structure
    console.log("\n5. Testing directory structure...");
    const directories = ["deployments", "monitoring", "reports", "upgrades"];
    for (const dir of directories) {
      if (fs.existsSync(dir)) {
        console.log(`✅ ${dir} directory exists`);
      } else {
        console.log(`⚠️ ${dir} directory missing`);
      }
    }

    console.log("\n🎉 Deployment system test completed successfully!");
    console.log("\n📝 Next steps:");
    console.log("1. Compile contracts: npm run compile");
    console.log("2. Run local deployment: npm run deploy:local");
    console.log("3. Run full orchestration: npm run deploy:orchestrate:local");

  } catch (error) {
    console.error("\n❌ Deployment system test failed:", error);
    throw error;
  }
}

if (require.main === module) {
  testDeploymentSystem()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

export { testDeploymentSystem };