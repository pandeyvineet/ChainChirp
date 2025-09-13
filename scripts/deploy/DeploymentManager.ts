import { ethers, network, run } from "hardhat";
import { Contract, ContractFactory } from "ethers";
import fs from "fs";
import path from "path";

export interface DeploymentConfig {
  network: string;
  gasPrice?: string;
  gasLimit?: number;
  verify: boolean;
  saveDeployments: boolean;
  upgradeableProxies: boolean;
}

export interface ContractDeployment {
  name: string;
  address: string;
  txHash: string;
  blockNumber: number;
  constructorArgs: any[];
  implementation?: string; // For proxy contracts
  proxy?: string;
  verified: boolean;
}

export class DeploymentManager {
  private config: DeploymentConfig;
  private deployments: Map<string, ContractDeployment> = new Map();
  private deploymentsPath: string;

  constructor(config: DeploymentConfig) {
    this.config = config;
    this.deploymentsPath = path.join(__dirname, `../../deployments/${config.network}`);
    this.ensureDeploymentsDirectory();
    this.loadExistingDeployments();
  }

  private ensureDeploymentsDirectory(): void {
    if (!fs.existsSync(this.deploymentsPath)) {
      fs.mkdirSync(this.deploymentsPath, { recursive: true });
    }
  }

  private loadExistingDeployments(): void {
    const deploymentsFile = path.join(this.deploymentsPath, "deployments.json");
    if (fs.existsSync(deploymentsFile)) {
      const data = JSON.parse(fs.readFileSync(deploymentsFile, "utf8"));
      this.deployments = new Map(Object.entries(data));
    }
  }

  private saveDeployments(): void {
    if (!this.config.saveDeployments) return;
    
    const deploymentsFile = path.join(this.deploymentsPath, "deployments.json");
    const deploymentsObj = Object.fromEntries(this.deployments);
    fs.writeFileSync(deploymentsFile, JSON.stringify(deploymentsObj, null, 2));
    
    console.log(`✅ Deployments saved to ${deploymentsFile}`);
  }

  async deployContract(
    contractName: string,
    constructorArgs: any[] = [],
    options: {
      libraries?: Record<string, string>;
      gasLimit?: number;
      gasPrice?: string;
    } = {}
  ): Promise<Contract> {
    console.log(`\n📦 Deploying ${contractName}...`);
    
    const ContractFactory: ContractFactory = await ethers.getContractFactory(
      contractName,
      options.libraries ? { libraries: options.libraries } : undefined
    );

    const deployOptions: any = {};
    if (options.gasLimit) deployOptions.gasLimit = options.gasLimit;
    if (options.gasPrice || this.config.gasPrice) {
      deployOptions.gasPrice = options.gasPrice || this.config.gasPrice;
    }

    const contract = await ContractFactory.deploy(...constructorArgs, deployOptions);
    await contract.waitForDeployment();

    const address = await contract.getAddress();
    const deploymentTx = contract.deploymentTransaction();
    
    if (!deploymentTx) {
      throw new Error(`Failed to get deployment transaction for ${contractName}`);
    }

    const receipt = await deploymentTx.wait();
    if (!receipt) {
      throw new Error(`Failed to get deployment receipt for ${contractName}`);
    }

    const deployment: ContractDeployment = {
      name: contractName,
      address,
      txHash: deploymentTx.hash,
      blockNumber: receipt.blockNumber,
      constructorArgs,
      verified: false
    };

    this.deployments.set(contractName, deployment);
    this.saveDeployments();

    console.log(`✅ ${contractName} deployed to: ${address}`);
    console.log(`   Transaction hash: ${deploymentTx.hash}`);
    console.log(`   Block number: ${receipt.blockNumber}`);
    console.log(`   Gas used: ${receipt.gasUsed.toString()}`);

    // Verify contract if enabled
    if (this.config.verify && network.name !== "hardhat" && network.name !== "localhost") {
      await this.verifyContract(contractName, address, constructorArgs);
    }

    return contract;
  }

  async deployProxy(
    contractName: string,
    initializerArgs: any[] = [],
    options: {
      libraries?: Record<string, string>;
      gasLimit?: number;
      gasPrice?: string;
    } = {}
  ): Promise<{ proxy: Contract; implementation: Contract }> {
    console.log(`\n📦 Deploying ${contractName} with proxy...`);

    // Deploy implementation contract
    const implementation = await this.deployContract(
      contractName,
      [],
      { ...options, gasLimit: options.gasLimit }
    );

    // Deploy proxy contract
    const ProxyFactory = await ethers.getContractFactory("ERC1967Proxy");
    const initData = implementation.interface.encodeFunctionData("initialize", initializerArgs);
    
    const proxy = await ProxyFactory.deploy(
      await implementation.getAddress(),
      initData,
      options.gasLimit ? { gasLimit: options.gasLimit } : {}
    );
    
    await proxy.waitForDeployment();
    const proxyAddress = await proxy.getAddress();

    // Update deployment record
    const deployment = this.deployments.get(contractName);
    if (deployment) {
      deployment.implementation = await implementation.getAddress();
      deployment.proxy = proxyAddress;
      this.deployments.set(contractName, deployment);
      this.saveDeployments();
    }

    console.log(`✅ ${contractName} proxy deployed to: ${proxyAddress}`);
    console.log(`   Implementation: ${await implementation.getAddress()}`);

    // Return proxy contract with implementation interface
    const proxyWithInterface = implementation.attach(proxyAddress);
    
    return { proxy: proxyWithInterface, implementation };
  }

  async verifyContract(
    contractName: string,
    address: string,
    constructorArgs: any[]
  ): Promise<void> {
    try {
      console.log(`\n🔍 Verifying ${contractName} at ${address}...`);
      
      await run("verify:verify", {
        address,
        constructorArguments: constructorArgs,
      });

      // Update deployment record
      const deployment = this.deployments.get(contractName);
      if (deployment) {
        deployment.verified = true;
        this.deployments.set(contractName, deployment);
        this.saveDeployments();
      }

      console.log(`✅ ${contractName} verified successfully`);
    } catch (error: any) {
      if (error.message.includes("Already Verified")) {
        console.log(`✅ ${contractName} already verified`);
        
        // Update deployment record
        const deployment = this.deployments.get(contractName);
        if (deployment) {
          deployment.verified = true;
          this.deployments.set(contractName, deployment);
          this.saveDeployments();
        }
      } else {
        console.error(`❌ Failed to verify ${contractName}:`, error.message);
      }
    }
  }

  getDeployment(contractName: string): ContractDeployment | undefined {
    return this.deployments.get(contractName);
  }

  getAllDeployments(): Map<string, ContractDeployment> {
    return this.deployments;
  }

  async getContract(contractName: string): Promise<Contract> {
    const deployment = this.getDeployment(contractName);
    if (!deployment) {
      throw new Error(`Contract ${contractName} not found in deployments`);
    }

    const ContractFactory = await ethers.getContractFactory(contractName);
    return ContractFactory.attach(deployment.address);
  }

  generateDeploymentSummary(): string {
    let summary = `\n📋 Deployment Summary for ${this.config.network}\n`;
    summary += "=".repeat(50) + "\n";

    for (const [name, deployment] of this.deployments) {
      summary += `\n${name}:\n`;
      summary += `  Address: ${deployment.address}\n`;
      summary += `  Transaction: ${deployment.txHash}\n`;
      summary += `  Block: ${deployment.blockNumber}\n`;
      summary += `  Verified: ${deployment.verified ? "✅" : "❌"}\n`;
      
      if (deployment.proxy) {
        summary += `  Proxy: ${deployment.proxy}\n`;
        summary += `  Implementation: ${deployment.implementation}\n`;
      }
    }

    return summary;
  }
}