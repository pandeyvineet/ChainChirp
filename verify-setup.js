const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying project setup...\n');

// Check main directories
const requiredDirs = [
  'contracts/interfaces',
  'contracts/core',
  'contracts/utils',
  'frontend/src/components',
  'frontend/src/services',
  'frontend/src/hooks',
  'backend/src/services',
  'backend/src/controllers',
  'backend/src/models',
  'test/contracts',
  'test/foundry',
  'scripts/deploy'
];

console.log('📁 Checking directory structure:');
requiredDirs.forEach(dir => {
  if (fs.existsSync(dir)) {
    console.log(`✅ ${dir}`);
  } else {
    console.log(`❌ ${dir}`);
  }
});

// Check main configuration files
const requiredFiles = [
  'package.json',
  'hardhat.config.ts',
  'foundry.toml',
  'tsconfig.json',
  'frontend/package.json',
  'frontend/tsconfig.json',
  'frontend/vite.config.ts',
  'backend/package.json',
  'backend/tsconfig.json',
  '.env.example',
  '.gitignore',
  'README.md'
];

console.log('\n📄 Checking configuration files:');
requiredFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file}`);
  }
});

// Check smart contract interfaces
const contractInterfaces = [
  'contracts/interfaces/ISocialPlatform.sol',
  'contracts/interfaces/IPlatformToken.sol',
  'contracts/interfaces/IContentNFT.sol',
  'contracts/interfaces/IStakingManager.sol',
  'contracts/interfaces/IContentMarketplace.sol'
];

console.log('\n🔗 Checking smart contract interfaces:');
contractInterfaces.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file}`);
  }
});

console.log('\n🎉 Project setup verification complete!');
console.log('\n📋 Next steps:');
console.log('1. Copy .env.example to .env and configure your environment variables');
console.log('2. Install Foundry (optional) for additional testing: https://getfoundry.sh/');
console.log('3. Start implementing smart contracts in the contracts/core directory');
console.log('4. Run "npm run compile" to compile smart contracts');
console.log('5. Run "npm run test" to run tests');
console.log('6. Run "npm start" to start both frontend and backend in development mode');