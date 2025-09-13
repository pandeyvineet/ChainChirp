import { FullConfig } from '@playwright/test';

async function globalTeardown(config: FullConfig) {
  console.log('🧹 Starting global E2E test teardown...');
  
  // Clean up test data
  await cleanupTestData();
  
  // Generate test artifacts
  await generateTestArtifacts();
  
  // Stop services if needed
  await stopServices();
  
  console.log('✅ Global E2E test teardown complete');
}

async function cleanupTestData() {
  console.log('Cleaning up test data...');
  
  // Clean up any temporary files, databases, etc.
  // This depends on your specific setup
  
  try {
    const fs = require('fs');
    const path = require('path');
    
    // Clean up temporary test files
    const tempDir = path.join(__dirname, '../../temp');
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    
    console.log('Test data cleaned up');
  } catch (error) {
    console.warn('Error cleaning up test data:', error.message);
  }
}

async function generateTestArtifacts() {
  console.log('Generating test artifacts...');
  
  try {
    const fs = require('fs');
    const path = require('path');
    
    // Ensure reports directory exists
    const reportsDir = path.join(__dirname, '../../reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    
    // Generate E2E test summary
    const testResults = {
      timestamp: new Date().toISOString(),
      environment: {
        baseURL: process.env.BASE_URL || 'http://localhost:3000',
        apiURL: process.env.API_URL || 'http://localhost:8000',
        nodeVersion: process.version,
        platform: process.platform
      },
      summary: {
        totalTests: 0,
        passed: 0,
        failed: 0,
        skipped: 0
      }
    };
    
    // Try to read Playwright results
    const resultsPath = path.join(__dirname, '../../test-results/e2e-results.json');
    if (fs.existsSync(resultsPath)) {
      const playwrightResults = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
      
      testResults.summary = {
        totalTests: playwrightResults.stats?.total || 0,
        passed: playwrightResults.stats?.passed || 0,
        failed: playwrightResults.stats?.failed || 0,
        skipped: playwrightResults.stats?.skipped || 0
      };
    }
    
    fs.writeFileSync(
      path.join(reportsDir, 'e2e-test-summary.json'),
      JSON.stringify(testResults, null, 2)
    );
    
    console.log('Test artifacts generated');
  } catch (error) {
    console.warn('Error generating test artifacts:', error.message);
  }
}

async function stopServices() {
  console.log('Stopping services...');
  
  // In a real setup, you might need to stop services that were started for testing
  // For now, we assume services are managed externally
  
  console.log('Services stopped');
}

export default globalTeardown;