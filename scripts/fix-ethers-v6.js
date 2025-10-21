#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const glob = require('glob');

console.log('🔧 Fixing ethers v5 to v6 compatibility issues...');

// Define the replacements needed for ethers v6
const replacements = [
  // Basic utils migrations
  { from: /ethers\.utils\.keccak256/g, to: 'ethers.keccak256' },
  { from: /ethers\.utils\.toUtf8Bytes/g, to: 'ethers.toUtf8Bytes' },
  { from: /ethers\.utils\.parseEther/g, to: 'ethers.parseEther' },
  { from: /ethers\.utils\.parseUnits/g, to: 'ethers.parseUnits' },
  { from: /ethers\.utils\.formatEther/g, to: 'ethers.formatEther' },
  { from: /ethers\.utils\.formatUnits/g, to: 'ethers.formatUnits' },
  { from: /ethers\.utils\.hexlify/g, to: 'ethers.hexlify' },
  { from: /ethers\.utils\.randomBytes/g, to: 'ethers.randomBytes' },
  { from: /ethers\.utils\.defaultAbiCoder/g, to: 'ethers.AbiCoder.defaultAbiCoder()' },
  { from: /ethers\.constants\.AddressZero/g, to: 'ethers.ZeroAddress' },
  { from: /ethers\.constants\.HashZero/g, to: 'ethers.ZeroHash' },
  { from: /ethers\.constants\.MaxUint256/g, to: 'ethers.MaxUint256' },
  
  // Contract factory and deployment
  { from: /\.deployed\(\)/g, to: '.waitForDeployment()' },
  
  // BigNumber migrations
  { from: /ethers\.BigNumber\.from/g, to: 'BigInt' },
  { from: /\.toNumber\(\)/g, to: '' },
  
  // Event filter migrations
  { from: /\.queryFilter\(/g, to: '.queryFilter(' },
];

// Function to process a single file
function processFile(filePath) {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let modified = false;
    
    replacements.forEach(replacement => {
      if (replacement.from.test(content)) {
        content = content.replace(replacement.from, replacement.to);
        modified = true;
      }
    });
    
    if (modified) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`✅ Fixed: ${filePath}`);
      return true;
    }
    
    return false;
  } catch (error) {
    console.error(`❌ Error processing ${filePath}:`, error.message);
    return false;
  }
}

// Find all TypeScript test files
const testFiles = glob.sync('test/**/*.ts', { cwd: process.cwd() });
const scriptFiles = glob.sync('scripts/**/*.ts', { cwd: process.cwd() });
const allFiles = [...testFiles, ...scriptFiles];

console.log(`📁 Found ${allFiles.length} files to process...`);

let fixedCount = 0;
allFiles.forEach(file => {
  if (processFile(file)) {
    fixedCount++;
  }
});

console.log(`🎉 Fixed ${fixedCount} files with ethers v6 compatibility issues!`);

// Additional manual fixes that need special handling
console.log('\n📝 Additional manual fixes may be needed for:');
console.log('- Contract deployment patterns (.deployed() -> .waitForDeployment())');
console.log('- BigNumber arithmetic (use BigInt instead)');
console.log('- Event filtering and parsing');
console.log('- Provider and signer patterns');

console.log('\n✅ Ethers v6 migration completed!');