#!/bin/bash

# Final System Validation Script
# This script runs comprehensive integration testing and system validation

set -e

echo "🚀 Starting Final System Validation"
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
print_status "Checking prerequisites..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js 18 or higher."
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    print_error "npm is not installed. Please install npm."
    exit 1
fi

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    print_error "Please run this script from the project root directory."
    exit 1
fi

print_success "Prerequisites check passed"

# Install dependencies if needed
print_status "Installing dependencies..."
npm install --silent
cd backend && npm install --silent && cd ..
cd frontend && npm install --silent && cd ..
print_success "Dependencies installed"

# Start local blockchain in background
print_status "Starting local blockchain..."
npx hardhat node > /dev/null 2>&1 &
HARDHAT_PID=$!
sleep 5

# Function to cleanup on exit
cleanup() {
    print_status "Cleaning up..."
    if [ ! -z "$HARDHAT_PID" ]; then
        kill $HARDHAT_PID 2>/dev/null || true
    fi
    # Kill any remaining hardhat processes
    pkill -f "hardhat node" 2>/dev/null || true
}

# Set trap to cleanup on script exit
trap cleanup EXIT

# Deploy contracts
print_status "Deploying contracts to local network..."
if npx hardhat run scripts/deploy/deploy-all.ts --network localhost > /dev/null 2>&1; then
    print_success "Contracts deployed successfully"
else
    print_error "Contract deployment failed"
    exit 1
fi

# Run integration tests
print_status "Running integration tests..."

# System Integration Tests
print_status "  Running System Integration Tests..."
if npx hardhat test test/integration/SystemIntegration.test.ts --network hardhat > system_integration.log 2>&1; then
    print_success "  System Integration Tests passed"
else
    print_error "  System Integration Tests failed"
    echo "Check system_integration.log for details"
fi

# Cross-Chain Validation Tests
print_status "  Running Cross-Chain Validation Tests..."
if npx hardhat test test/integration/CrossChainValidation.test.ts --network hardhat > crosschain_validation.log 2>&1; then
    print_success "  Cross-Chain Validation Tests passed"
else
    print_error "  Cross-Chain Validation Tests failed"
    echo "Check crosschain_validation.log for details"
fi

# Error Handling Integration Tests
print_status "  Running Error Handling Integration Tests..."
if cd backend && npm test -- test/integration/ErrorHandlingIntegration.test.ts > ../error_handling.log 2>&1 && cd ..; then
    print_success "  Error Handling Integration Tests passed"
else
    print_error "  Error Handling Integration Tests failed"
    echo "Check error_handling.log for details"
fi

# Final System Validation
print_status "  Running Final System Validation..."
if npx hardhat test test/integration/FinalSystemValidation.test.ts --network hardhat > final_validation.log 2>&1; then
    print_success "  Final System Validation passed"
else
    print_error "  Final System Validation failed"
    echo "Check final_validation.log for details"
fi

# Run comprehensive validation script
print_status "Running comprehensive validation analysis..."
if npx ts-node scripts/run-final-validation.ts > validation_analysis.log 2>&1; then
    print_success "Comprehensive va