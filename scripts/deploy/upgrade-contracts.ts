import { ethers, network, upgrades } from "hardhat";
import { DeploymentManager } from "./DeploymentManager";
import fs from "fs";
import path from "path";

interface UpgradeConfig {
  network: string;
  contractName: string;
  newImplementation?: string;
  initializerData?: string;
  verify: boolean;
  multisigRequired: boolean;
}

class ContractUpgradeManager {
  private deploymentManager: DeploymentManager;
  private upgradesPath: string;

  constructor(deploymentManager: DeploymentManager) {
    this.deploymentManager = deploymentManager;
    this.upgradesPath = path.join(__dirname, `../../upgrades/${network.name}`);
    this.ensureUpgradesDirectory();
  }

  private ensureUpgradesDirectory(): void {
    if (!fs.existsSync(this.upgradesPath)) {
      fs.mkdirSync(this.upgradesPath, { recursive: true });
    }
  }

  async upgradeContract(config: UpgradeConfig): Promise<void> {
    console.log(`\n🔄 Upgrading ${config.contractName} on ${config.network}...`);

    const deployment = this.deploymentManager.getDeployment(config.contractName);
    if (!deployment) {
      throw new Error(`Contract ${config.contractName} not found in deployments`);
    }

    if (!deployment.proxy) {
      throw new Error(`Contract ${config.contractName} is not upgradeable (no proxy found)`);
    }

    // Get the new implementation contract factory
    const NewImplementationFactory = await ethers.getContractFactory(config.contractName);
    
    // Deploy new implementation
    console.log("Deploying new implementation...");
    const newImplementation = await NewImplementationFactory.deploy();
    await newImplementation.waitForDeployment();
    
    const newImplementationAddress = await newImplementation.getAddress();
    console.log(`New implementation deployed at: ${newImplementationAddress}`);

    // Prepare upgrade transaction
    const proxyContract = await ethers.getContractAt("ERC1967Proxy", deployment.proxy);
    
    let upgradeData: string;
    if (config.initializerData) {
      // Upgrade with reinitializer
      upgradeData = newImplementation.interface.encodeFunctionData("upgradeToAndCall", [
        newImplementationAddress,
        config.initializerData
      ]);
    } else {
      // Simple upgrade
      upgradeData = newImplementation.interface.encodeFunctionData("upgradeTo", [
        newImplementationAddress
      ]);
    }

    if (config.multisigRequired) {
      // Generate multisig transaction data
      await this.generateMultisigUpgrade(config, deployment.proxy, newImplementationAddress, upgradeData);
    } else {
      // Execute upgrade directly
      await this.executeUpgrade(config, deployment.proxy, newImplementationAddress, upgradeData);
    }

    // Update deployment record
    deployment.implementation = newImplementationAddress;
    this.deploymentManager.getAllDeployments().set(config.contractName, deployment);

    // Verify new implementation if required
    if (config.verify && network.name !== "hardhat" && network.name !== "localhost") {
      await this.deploymentManager.verifyContract(
        config.contractName,
        newImplementationAddress,
        []
      );
    }

    // Save upgrade record
    await this.saveUpgradeRecord(config, deployment.proxy, newImplementationAddress);

    console.log(`✅ ${config.contractName} upgraded successfully`);
  }

  private async executeUpgrade(
    config: UpgradeConfig,
    proxyAddress: string,
    newImplementationAddress: string,
    upgradeData: string
  ): Promise<void> {
    console.log("Executing upgrade transaction...");
    
    const [deployer] = await ethers.getSigners();
    const proxy = await ethers.getContractAt("ERC1967Proxy", proxyAddress);
    
    // Check if deployer has admin rights
    const adminSlot = "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";
    const admin = await ethers.provider.getStorage(proxyAddress, adminSlot);
    const adminAddress = ethers.getAddress("0x" + admin.slice(-40));
    
    if (adminAddress.toLowerCase() !== deployer.address.toLowerCase()) {
      throw new Error(`Deployer ${deployer.address} is not the proxy admin. Admin is: ${adminAddress}`);
    }

    // Execute upgrade
    const tx = await deployer.sendTransaction({
      to: proxyAddress,
      data: upgradeData,
      gasLimit: 500000
    });

    const receipt = await tx.wait();
    console.log(`Upgrade transaction hash: ${tx.hash}`);
    console.log(`Gas used: ${receipt?.gasUsed.toString()}`);
  }

  private async generateMultisigUpgrade(
    config: UpgradeConfig,
    proxyAddress: string,
    newImplementationAddress: string,
    upgradeData: string
  ): Promise<void> {
    console.log("Generating multisig upgrade transaction...");

    const multisigTx = {
      to: proxyAddress,
      value: "0",
      data: upgradeData,
      operation: 0, // CALL
      safeTxGas: 500000,
      baseGas: 0,
      gasPrice: 0,
      gasToken: "0x0000000000000000000000000000000000000000",
      refundReceiver: "0x0000000000000000000000000000000000000000",
      nonce: 0 // This should be fetched from the multisig
    };

    const multisigFile = path.join(this.upgradesPath, `${config.contractName}-multisig-upgrade.json`);
    fs.writeFileSync(multisigFile, JSON.stringify(multisigTx, null, 2));

    console.log(`📄 Multisig transaction data saved to: ${multisigFile}`);
    console.log("Please submit this transaction to your multisig wallet");
  }

  private async saveUpgradeRecord(
    config: UpgradeConfig,
    proxyAddress: string,
    newImplementationAddress: string
  ): Promise<void> {
    const upgradeRecord = {
      timestamp: new Date().toISOString(),
      network: config.network,
      contractName: config.contractName,
      proxyAddress,
      oldImplementation: this.deploymentManager.getDeployment(config.contractName)?.implementation,
      newImplementation: newImplementationAddress,
      upgrader: (await ethers.getSigners())[0].address,
      verified: config.verify
    };

    const upgradesFile = path.join(this.upgradesPath, "upgrade-history.json");
    let upgradeHistory: any[] = [];
    
    if (fs.existsSync(upgradesFile)) {
      upgradeHistory = JSON.parse(fs.readFileSync(upgradesFile, "utf8"));
    }
    
    upgradeHistory.push(upgradeRecord);
    fs.writeFileSync(upgradesFile, JSON.stringify(upgradeHistory, null, 2));

    console.log(`📝 Upgrade record saved to: ${upgradesFile}`);
  }

  async validateUpgrade(contractName: string): Promise<boolean> {
    console.log(`\n🔍 Validating upgrade for ${contractName}...`);

    const deployment = this.deploymentManager.getDeployment(contractName);
    if (!deployment || !deployment.proxy) {
      console.error(`❌ Contract ${contractName} not found or not upgradeable`);
      return false;
    }

    try {
      // Check if proxy is pointing to the correct implementation
      const proxy = await ethers.getContractAt("ERC1967Proxy", deployment.proxy);
      const implementationSlot = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
      const currentImpl = await ethers.provider.getStorage(deployment.proxy, implementationSlot);
      const currentImplAddress = ethers.getAddress("0x" + currentImpl.slice(-40));

      console.log(`Current implementation: ${currentImplAddress}`);
      console.log(`Expected implementation: ${deployment.implementation}`);

      if (currentImplAddress.toLowerCase() === deployment.implementation?.toLowerCase()) {
        console.log("✅ Proxy implementation matches deployment record");
        return true;
      } else {
        console.error("❌ Proxy implementation mismatch");
        return false;
      }
    } catch (error) {
      console.error(`❌ Validation failed:`, error);
      return false;
    }
  }

  async prepareUpgrade(contractName: string): Promise<string> {
    console.log(`\n🔧 Preparing upgrade for ${contractName}...`);

    const deployment = this.deploymentManager.getDeployment(contractName);
    if (!deployment || !deployment.proxy) {
      throw new Error(`Contract ${contractName} not found or not upgradeable`);
    }

    // Deploy new implementation (without upgrading)
    const NewImplementationFactory = await ethers.getContractFactory(contractName);
    const newImplementation = await NewImplementationFactory.deploy();
    await newImplementation.waitForDeployment();
    
    const newImplementationAddress = await newImplementation.getAddress();
    console.log(`✅ New implementation prepared at: ${newImplementationAddress}`);
    
    return newImplementationAddress;
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.log("Usage: npx hardhat run scripts/deploy/upgrade-contracts.ts --network <network> -- <command> <contractName> [options]");
    console.log("Commands:");
    console.log("  upgrade <contractName> [--multisig] [--initializer <data>]");
    console.log("  validate <contractName>");
    console.log("  prepare <contractName>");
    process.exit(1);
  }

  const command = args[0];
  const contractName = args[1];

  const deploymentManager = new DeploymentManager({
    network: network.name,
    verify: !["hardhat", "localhost"].includes(network.name),
    saveDeployments: true,
    upgradeableProxies: true
  });

  const upgradeManager = new ContractUpgradeManager(deploymentManager);

  try {
    switch (command) {
      case "upgrade":
        const multisigRequired = args.includes("--multisig");
        const initializerIndex = args.indexOf("--initializer");
        const initializerData = initializerIndex !== -1 ? args[initializerIndex + 1] : undefined;

        await upgradeManager.upgradeContract({
          network: network.name,
          contractName,
          verify: !["hardhat", "localhost"].includes(network.name),
          multisigRequired,
          initializerData
        });
        break;

      case "validate":
        const isValid = await upgradeManager.validateUpgrade(contractName);
        process.exit(isValid ? 0 : 1);
        break;

      case "prepare":
        await upgradeManager.prepareUpgrade(contractName);
        break;

      default:
        console.error(`Unknown command: ${command}`);
        process.exit(1);
    }
  } catch (error) {
    console.error("❌ Upgrade operation failed:", error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

export { ContractUpgradeManager };