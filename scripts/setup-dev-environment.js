#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Setting up ChainChirp development environment...\n');

// Check if we're on Windows
const isWindows = process.platform === 'win32';

function runCommand(command, description) {
    console.log(`📦 ${description}...`);
    try {
        execSync(command, { stdio: 'inherit' });
        console.log(`✅ ${description} completed\n`);
    } catch (error) {
        console.log(`❌ ${description} failed: ${error.message}\n`);
        return false;
    }
    return true;
}

function checkCommand(command, name) {
    try {
        execSync(command, { stdio: 'ignore' });
        console.log(`✅ ${name} is installed`);
        return true;
    } catch (error) {
        console.log(`❌ ${name} is not installed`);
        return false;
    }
}

// Check prerequisites
console.log('🔍 Checking prerequisites...\n');

const nodeInstalled = checkCommand('node --version', 'Node.js');
const npmInstalled = checkCommand('npm --version', 'npm');
const gitInstalled = checkCommand('git --version', 'Git');

if (!nodeInstalled || !npmInstalled || !gitInstalled) {
    console.log('\n❌ Missing prerequisites. Please install:');
    if (!nodeInstalled) console.log('  - Node.js (v18+): https://nodejs.org/');
    if (!npmInstalled) console.log('  - npm (comes with Node.js)');
    if (!gitInstalled) console.log('  - Git: https://git-scm.com/');
    process.exit(1);
}

// Check optional tools
console.log('\n🔍 Checking optional tools...\n');

const pythonInstalled = checkCommand('python --version', 'Python') || checkCommand('python3 --version', 'Python3');
const foundryInstalled = checkCommand('forge --version', 'Foundry');

// Install npm dependencies
console.log('\n📦 Installing dependencies...\n');

if (!runCommand('npm install', 'Installing root dependencies')) {
    process.exit(1);
}

// Install frontend dependencies
if (fs.existsSync('frontend')) {
    if (!runCommand('cd frontend && npm install', 'Installing frontend dependencies')) {
        process.exit(1);
    }
    
    // Copy frontend environment file
    if (!fs.existsSync('frontend/.env') && fs.existsSync('frontend/.env.example')) {
        fs.copyFileSync('frontend/.env.example', 'frontend/.env');
        console.log('✅ Created frontend/.env file from frontend/.env.example');
    }
}

// Install backend dependencies
if (fs.existsSync('backend')) {
    if (!runCommand('cd backend && npm install', 'Installing backend dependencies')) {
        process.exit(1);
    }
    
    // Copy backend environment file
    if (!fs.existsSync('backend/.env') && fs.existsSync('backend/.env.example')) {
        fs.copyFileSync('backend/.env.example', 'backend/.env');
        console.log('✅ Created backend/.env file from backend/.env.example');
    }
}

// Setup environment file
if (!fs.existsSync('.env')) {
    if (fs.existsSync('.env.example')) {
        fs.copyFileSync('.env.example', '.env');
        console.log('✅ Created .env file from .env.example');
        console.log('⚠️  Please edit .env file with your configuration\n');
    }
}

// Compile contracts
console.log('🔨 Compiling smart contracts...\n');
runCommand('npm run compile', 'Compiling contracts');

// Optional installations
console.log('\n🔧 Optional tool installation instructions:\n');

if (!foundryInstalled) {
    console.log('📋 To install Foundry (for advanced testing):');
    if (isWindows) {
        console.log('  1. Install Git Bash or WSL');
        console.log('  2. Run: curl -L https://foundry.paradigm.xyz | bash');
        console.log('  3. Run: foundryup');
    } else {
        console.log('  Run: curl -L https://foundry.paradigm.xyz | bash && foundryup');
    }
    console.log('');
}

if (!pythonInstalled) {
    console.log('📋 To install Python (for Slither security analysis):');
    console.log('  Download from: https://www.python.org/downloads/');
    console.log('  Then run: pip install slither-analyzer');
    console.log('');
}

// Success message
console.log('🎉 Development environment setup complete!\n');

console.log('🚀 Quick start commands:');
console.log('  npm run compile     - Compile smart contracts');
console.log('  npm run test        - Run contract tests');
console.log('  npm run node        - Start local blockchain');
console.log('  npm start           - Start frontend and backend');
console.log('  npm run deploy:local - Deploy to local network');
console.log('');

console.log('📚 For more information, check:');
console.log('  - README.md');
console.log('  - CHAINCHIRP_COMPLETE_GUIDE.md');
console.log('');

console.log('Happy coding! 🎯');