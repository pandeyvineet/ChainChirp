import { chromium, FullConfig } from '@playwright/test';
import { ethers } from 'ethers';

async function globalSetup(config: FullConfig) {
  console.log('🚀 Starting global E2E test setup...');
  
  // Start local blockchain if not already running
  await startLocalBlockchain();
  
  // Deploy contracts
  await deployContracts();
  
  // Setup test data
  await setupTestData();
  
  // Warm up services
  await warmupServices();
  
  console.log('✅ Global E2E test setup complete');
}

async function startLocalBlockchain() {
  console.log('Starting local blockchain...');
  
  try {
    // Check if blockchain is already running
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:8545');
    await provider.getNetwork();
    console.log('Local blockchain already running');
  } catch (error) {
    console.log('Starting new blockchain instance...');
    // In a real setup, you might spawn a hardhat node process here
    // For now, we assume it's handled by the CI pipeline
  }
}

async function deployContracts() {
  console.log('Deploying contracts for E2E tests...');
  
  try {
    // Deploy contracts using hardhat
    const { spawn } = require('child_process');
    
    return new Promise((resolve, reject) => {
      const deployProcess = spawn('npx', ['hardhat', 'run', 'scripts/deploy/deploy-all.ts', '--network', 'localhost'], {
        stdio: 'inherit'
      });
      
      deployProcess.on('close', (code) => {
        if (code === 0) {
          console.log('Contracts deployed successfully');
          resolve(void 0);
        } else {
          reject(new Error(`Contract deployment failed with code ${code}`));
        }
      });
    });
  } catch (error) {
    console.error('Failed to deploy contracts:', error);
    throw error;
  }
}

async function setupTestData() {
  console.log('Setting up test data...');
  
  // Create test users with tokens and NFTs
  const provider = new ethers.providers.JsonRpcProvider('http://localhost:8545');
  const signers = await ethers.getSigners();
  
  // Setup test accounts with initial balances
  for (let i = 0; i < 10; i++) {
    const signer = signers[i];
    console.log(`Setting up test account ${i}: ${signer.address}`);
    
    // In a real setup, you would mint tokens, create posts, etc.
    // This is handled by individual test setup
  }
}

async function warmupServices() {
  console.log('Warming up services...');
  
  // Warm up frontend
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  try {
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    console.log('Frontend warmed up');
  } catch (error) {
    console.warn('Could not warm up frontend:', error.message);
  }
  
  // Warm up backend
  try {
    const response = await fetch('http://localhost:8000/health');
    if (response.ok) {
      console.log('Backend warmed up');
    }
  } catch (error) {
    console.warn('Could not warm up backend:', error.message);
  }
  
  await browser.close();
}

export default globalSetup;