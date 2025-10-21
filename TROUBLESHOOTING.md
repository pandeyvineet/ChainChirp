# ChainChirp Troubleshooting Guide

This guide helps resolve common installation and setup issues for ChainChirp.

## Common Installation Issues

### 1. Development Server Startup Issues

**Error:**
```
TSError: ⨯ Unable to compile TypeScript:
src/index.ts(37,21): error TS6133: 'req' is declared but its value is never read.
```

**Solution:**
Run the automated fix script:

```bash
npm run fix
```

This will fix TypeScript errors, dependency issues, and configuration problems.

### 2. Frontend ESBuild Import Syntax Error

**Error:**
```
ERROR: Expected ";" but found "with"
node_modules/@base-org/account/dist/core/constants.js:1:37:
import pkg from '../../package.json' with { type: 'json' };
```

**Solution:**
Update Vite configuration and dependencies:

```bash
# Run the fix script (recommended)
npm run fix

# Or manually update
cd frontend
npm update @vitejs/plugin-react vite
```

### 3. `slither-analyzer` Package Not Found

**Error:**
```
npm error 404 Not Found - GET https://registry.npmjs.org/slither-analyzer - Not found
```

**Solution:**
Slither is a Python package, not an npm package. Install it separately:

```bash
# Install Python first (if not installed)
# Download from: https://www.python.org/downloads/

# Install Slither
pip install slither-analyzer

# Or with Python3
pip3 install slither-analyzer

# Or with conda
conda install -c conda-forge slither-analyzer
```

### 2. Node.js Version Issues

**Error:**
```
npm WARN EBADENGINE Unsupported engine
```

**Solution:**
ChainChirp requires Node.js v18 or higher:

```bash
# Check your Node.js version
node --version

# If version is < 18, update Node.js
# Download from: https://nodejs.org/
```

### 3. Foundry Installation Issues

**Error:**
```
'forge' is not recognized as an internal or external command
```

**Solution:**

#### Windows:
```bash
# Option 1: Use Git Bash or WSL
curl -L https://foundry.paradigm.xyz | bash
foundryup

# Option 2: Use PowerShell (requires Rust)
# Install Rust first: https://rustup.rs/
cargo install --git https://github.com/foundry-rs/foundry foundry-cli anvil --bins --locked
```

#### macOS/Linux:
```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### 4. Python Path Issues

**Error:**
```
'python' is not recognized as an internal or external command
```

**Solution:**

#### Windows:
```bash
# Check if Python is installed
python --version
# or
python3 --version

# If not found, add Python to PATH or reinstall Python
# Make sure to check "Add Python to PATH" during installation
```

#### macOS:
```bash
# Use python3 instead of python
python3 --version

# Install via Homebrew
brew install python
```

### 5. Git Issues

**Error:**
```
'git' is not recognized as an internal or external command
```

**Solution:**
Install Git from: https://git-scm.com/downloads

For Windows, make sure to add Git to PATH during installation.

## Platform-Specific Setup

### Windows Setup

1. **Install Prerequisites:**
   ```bash
   # Install Node.js v18+ from https://nodejs.org/
   # Install Git from https://git-scm.com/
   # Install Python from https://www.python.org/
   ```

2. **Use PowerShell or Git Bash:**
   ```bash
   # Clone the repository
   git clone <repository-url>
   cd chainchirp

   # Run setup script
   npm run setup
   ```

3. **Install Optional Tools:**
   ```bash
   # Install Foundry (use Git Bash)
   curl -L https://foundry.paradigm.xyz | bash
   foundryup

   # Install Slither
   pip install slither-analyzer
   ```

### macOS Setup

1. **Install Prerequisites:**
   ```bash
   # Install Homebrew (if not installed)
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

   # Install Node.js
   brew install node

   # Install Python
   brew install python

   # Install Git (usually pre-installed)
   brew install git
   ```

2. **Setup ChainChirp:**
   ```bash
   git clone <repository-url>
   cd chainchirp
   npm run setup
   ```

3. **Install Optional Tools:**
   ```bash
   # Install Foundry
   curl -L https://foundry.paradigm.xyz | bash
   foundryup

   # Install Slither
   pip3 install slither-analyzer
   ```

### Linux Setup

1. **Install Prerequisites:**
   ```bash
   # Ubuntu/Debian
   sudo apt update
   sudo apt install nodejs npm git python3 python3-pip

   # CentOS/RHEL
   sudo yum install nodejs npm git python3 python3-pip

   # Arch Linux
   sudo pacman -S nodejs npm git python python-pip
   ```

2. **Setup ChainChirp:**
   ```bash
   git clone <repository-url>
   cd chainchirp
   npm run setup
   ```

3. **Install Optional Tools:**
   ```bash
   # Install Foundry
   curl -L https://foundry.paradigm.xyz | bash
   foundryup

   # Install Slither
   pip3 install slither-analyzer
   ```

## Development Environment Issues

### 1. Backend TypeScript Compilation Errors

**Error:**
```
TSError: ⨯ Unable to compile TypeScript:
src/index.ts(37,21): error TS6133: 'req' is declared but its value is never read.
```

**Solution:**
This is caused by unused parameters in Express route handlers. The issue has been fixed by prefixing unused parameters with underscore:

```typescript
// Before (causes error)
app.get('/health', (req, res) => { ... });

// After (fixed)
app.get('/health', (_req, res) => { ... });
```

### 2. PostCSS Configuration Error

**Error:**
```
[ERROR] Expected ";" but found "with"
SyntaxError: Unexpected token 'export'
```

**Solution:**
This is caused by mixing ES module and CommonJS syntax. Ensure `tailwind.config.js` uses CommonJS:

```javascript
// Correct format
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  // ... rest of config
};
```

### 3. Port Already in Use

**Error:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Solution:**
```bash
# Find and kill the process using the port
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# macOS/Linux
lsof -ti:3000 | xargs kill -9

# Or use different ports
npm run dev:frontend -- --port 3001
npm run dev:backend -- --port 8001
```

### 2. Environment Variables Not Loading

**Error:**
```
Error: Missing required environment variables
```

**Solution:**
```bash
# Copy example environment file
cp .env.example .env

# Edit .env file with your configuration
# Required variables:
PRIVATE_KEY=your_wallet_private_key
INFURA_API_KEY=your_infura_key
POLYGON_RPC_URL=https://polygon-rpc.com
```

### 3. Smart Contract Compilation Errors

**Error:**
```
Error: Cannot resolve dependency
```

**Solution:**
```bash
# Clean and reinstall dependencies
npm run clean
rm -rf node_modules package-lock.json
npm install

# Compile contracts
npm run compile
```

### 4. Test Failures

**Error:**
```
Error: VM Exception while processing transaction
```

**Solution:**
```bash
# Start local blockchain
npm run node

# In another terminal, run tests
npm run test

# For specific test files
npm run test test/contracts/SocialPlatform.test.ts
```

## Network and Deployment Issues

### 1. RPC Connection Errors

**Error:**
```
Error: could not detect network
```

**Solution:**
```bash
# Check your RPC URLs in hardhat.config.ts
# Use reliable RPC providers:
# - Infura: https://infura.io/
# - Alchemy: https://www.alchemy.com/
# - QuickNode: https://www.quicknode.com/
```

### 2. Gas Estimation Errors

**Error:**
```
Error: cannot estimate gas
```

**Solution:**
```bash
# Check your account has sufficient funds
# Use gas estimation tools
# Adjust gas settings in hardhat.config.ts
```

### 3. Contract Verification Errors

**Error:**
```
Error: Contract verification failed
```

**Solution:**
```bash
# Make sure you have the correct API keys
# Check the contract address and network
# Verify manually on block explorer
```

## Performance Issues

### 1. Slow Installation

**Solution:**
```bash
# Use npm cache
npm cache clean --force

# Use yarn instead of npm
npm install -g yarn
yarn install

# Use different registry
npm install --registry https://registry.npmjs.org/
```

### 2. High Memory Usage

**Solution:**
```bash
# Increase Node.js memory limit
export NODE_OPTIONS="--max-old-space-size=4096"

# Or on Windows
set NODE_OPTIONS=--max-old-space-size=4096
```

## Getting Help

If you're still experiencing issues:

1. **Check the logs:** Look for detailed error messages in the console output
2. **Search existing issues:** Check the GitHub repository for similar problems
3. **Create an issue:** Provide detailed information about your environment and the error
4. **Join the community:** Connect with other developers in our Discord/Telegram

## Useful Commands

```bash
# Development
npm run setup           # Initial setup
npm run compile         # Compile contracts
npm run test           # Run all tests
npm start              # Start development servers
npm run clean          # Clean build artifacts

# Deployment
npm run deploy:local    # Deploy to local network
npm run deploy:testnet  # Deploy to testnet
npm run deploy:mainnet  # Deploy to mainnet

# Security
npm run security:scan   # Run security analysis
npm run security:slither # Run Slither analysis

# Utilities
npm run format         # Format code
npm run lint           # Lint code
npm run coverage       # Generate coverage report
```

## Environment Requirements

- **Node.js:** v18.0.0 or higher
- **npm:** v8.0.0 or higher
- **Git:** v2.0.0 or higher
- **Python:** v3.8.0 or higher (for Slither)
- **Foundry:** Latest version (optional)

## Supported Platforms

- ✅ Windows 10/11
- ✅ macOS 10.15+
- ✅ Ubuntu 18.04+
- ✅ Debian 10+
- ✅ CentOS 7+
- ✅ Arch Linux
- ✅ WSL2 (Windows Subsystem for Linux)

---

For more detailed information, see:
- [README.md](./README.md)
- [ChainChirp Complete Guide](./CHAINCHIRP_COMPLETE_GUIDE.md)
- [Investor Pitch](./INVESTOR_PITCH.md)