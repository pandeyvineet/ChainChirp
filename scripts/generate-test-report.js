const fs = require('fs');
const path = require('path');

/**
 * Comprehensive Test Report Generator
 * Aggregates results from all testing phases and generates detailed reports
 */
class TestReportGenerator {
  constructor() {
    this.artifactsDir = path.join(__dirname, '../artifacts');
    this.reportsDir = path.join(__dirname, '../reports');
    this.report = {
      timestamp: new Date().toISOString(),
      summary: {},
      unitTests: {},
      e2eTests: {},
      securityTests: {},
      performanceTests: {},
      loadTests: {},
      coverage: {},
      gasAnalysis: {},
      recommendations: []
    };
  }

  async generateReport() {
    console.log('Generating comprehensive test report...');
    
    // Ensure reports directory exists
    if (!fs.existsSync(this.reportsDir)) {
      fs.mkdirSync(this.reportsDir, { recursive: true });
    }

    // Collect all test results
    await this.collectUnitTestResults();
    await this.collectE2ETestResults();
    await this.collectSecurityTestResults();
    await this.collectPerformanceTestResults();
    await this.collectLoadTestResults();
    await this.collectCoverageResults();
    await this.collectGasAnalysis();
    
    // Generate summary
    this.generateSummary();
    
    // Generate recommendations
    this.generateRecommendations();
    
    // Write reports
    await this.writeJSONReport();
    await this.writeHTMLReport();
    
    console.log('Test report generation complete!');
  }

  async collectUnitTestResults() {
    try {
      const contractResults = this.readArtifact('test-results-contracts');
      const backendResults = this.readArtifact('test-results-backend');
      const frontendResults = this.readArtifact('test-results-frontend');
      
      this.report.unitTests = {
        contracts: contractResults || { passed: 0, failed: 0, total: 0 },
        backend: backendResults || { passed: 0, failed: 0, total: 0 },
        frontend: frontendResults || { passed: 0, failed: 0, total: 0 },
        overall: {
          passed: (contractResults?.passed || 0) + (backendResults?.passed || 0) + (frontendResults?.passed || 0),
          failed: (contractResults?.failed || 0) + (backendResults?.failed || 0) + (frontendResults?.failed || 0),
          total: (contractResults?.total || 0) + (backendResults?.total || 0) + (frontendResults?.total || 0)
        }
      };
    } catch (error) {
      console.warn('Could not collect unit test results:', error.message);
      this.report.unitTests = { overall: { passed: 0, failed: 0, total: 0 } };
    }
  }

  async collectE2ETestResults() {
    try {
      const e2eResults = this.readArtifact('e2e-results');
      
      this.report.e2eTests = e2eResults || {
        passed: 0,
        failed: 0,
        total: 0,
        scenarios: []
      };
    } catch (error) {
      console.warn('Could not collect E2E test results:', error.message);
      this.report.e2eTests = { passed: 0, failed: 0, total: 0, scenarios: [] };
    }
  }

  async collectSecurityTestResults() {
    try {
      const securityResults = this.readArtifact('security-results');
      
      this.report.securityTests = securityResults || {
        vulnerabilities: 0,
        riskScore: 0,
        contractsScanned: 0,
        recommendations: []
      };
    } catch (error) {
      console.warn('Could not collect security test results:', error.message);
      this.report.securityTests = { vulnerabilities: 0, riskScore: 0, contractsScanned: 0 };
    }
  }

  async collectPerformanceTestResults() {
    try {
      const performanceResults = this.readArtifact('benchmark-results');
      
      this.report.performanceTests = performanceResults || {
        benchmarks: [],
        passed: 0,
        failed: 0,
        averageThroughput: 0
      };
    } catch (error) {
      console.warn('Could not collect performance test results:', error.message);
      this.report.performanceTests = { benchmarks: [], passed: 0, failed: 0 };
    }
  }

  async collectLoadTestResults() {
    try {
      const loadResults = this.readArtifact('load-test-results');
      
      this.report.loadTests = loadResults || {
        maxUsers: 0,
        averageResponseTime: 0,
        errorRate: 0,
        throughput: 0
      };
    } catch (error) {
      console.warn('Could not collect load test results:', error.message);
      this.report.loadTests = { maxUsers: 0, averageResponseTime: 0, errorRate: 0 };
    }
  }

  async collectCoverageResults() {
    try {
      // Read coverage reports from different components
      const contractsCoverage = this.readCoverageReport('contracts');
      const backendCoverage = this.readCoverageReport('backend');
      const frontendCoverage = this.readCoverageReport('frontend');
      
      this.report.coverage = {
        contracts: contractsCoverage,
        backend: backendCoverage,
        frontend: frontendCoverage,
        overall: this.calculateOverallCoverage([contractsCoverage, backendCoverage, frontendCoverage])
      };
    } catch (error) {
      console.warn('Could not collect coverage results:', error.message);
      this.report.coverage = { overall: 0 };
    }
  }

  async collectGasAnalysis() {
    try {
      const gasResults = this.readArtifact('gas-analysis');
      
      this.report.gasAnalysis = gasResults || {
        averageGasUsage: 0,
        highGasFunctions: [],
        optimizationOpportunities: []
      };
    } catch (error) {
      console.warn('Could not collect gas analysis results:', error.message);
      this.report.gasAnalysis = { averageGasUsage: 0, highGasFunctions: [] };
    }
  }

  generateSummary() {
    const unitTestsPassRate = this.report.unitTests.overall.total > 0 ? 
      (this.report.unitTests.overall.passed / this.report.unitTests.overall.total) * 100 : 0;
    
    const e2eTestsPassRate = this.report.e2eTests.total > 0 ? 
      (this.report.e2eTests.passed / this.report.e2eTests.total) * 100 : 0;
    
    const performancePassRate = this.report.performanceTests.benchmarks?.length > 0 ? 
      (this.report.performanceTests.passed / this.report.performanceTests.benchmarks.length) * 100 : 0;

    this.report.summary = {
      overallHealth: this.calculateOverallHealth(),
      unitTestsPassRate: Math.round(unitTestsPassRate),
      e2eTestsPassRate: Math.round(e2eTestsPassRate),
      performancePassRate: Math.round(performancePassRate),
      securityRiskLevel: this.getSecurityRiskLevel(),
      coveragePercentage: Math.round(this.report.coverage.overall || 0),
      loadTestStatus: this.getLoadTestStatus(),
      gasEfficiency: this.getGasEfficiencyRating()
    };
  }

  generateRecommendations() {
    const recommendations = [];

    // Unit test recommendations
    if (this.report.summary.unitTestsPassRate < 95) {
      recommendations.push({
        category: 'Unit Tests',
        priority: 'HIGH',
        message: 'Unit test pass rate is below 95%. Review and fix failing tests.',
        action: 'Fix failing unit tests and improve test coverage'
      });
    }

    // E2E test recommendations
    if (this.report.summary.e2eTestsPassRate < 90) {
      recommendations.push({
        category: 'E2E Tests',
        priority: 'HIGH',
        message: 'E2E test pass rate is below 90%. Critical user journeys may be broken.',
        action: 'Investigate and fix failing E2E tests'
      });
    }

    // Security recommendations
    if (this.report.securityTests.vulnerabilities > 0) {
      recommendations.push({
        category: 'Security',
        priority: this.report.securityTests.riskScore > 20 ? 'CRITICAL' : 'HIGH',
        message: `${this.report.securityTests.vulnerabilities} security vulnerabilities found.`,
        action: 'Address security vulnerabilities before deployment'
      });
    }

    // Performance recommendations
    if (this.report.summary.performancePassRate < 80) {
      recommendations.push({
        category: 'Performance',
        priority: 'MEDIUM',
        message: 'Performance benchmarks are below target. System may be slow under load.',
        action: 'Optimize slow operations and improve performance'
      });
    }

    // Coverage recommendations
    if (this.report.summary.coveragePercentage < 80) {
      recommendations.push({
        category: 'Coverage',
        priority: 'MEDIUM',
        message: 'Code coverage is below 80%. Increase test coverage.',
        action: 'Add tests for uncovered code paths'
      });
    }

    // Gas efficiency recommendations
    if (this.report.summary.gasEfficiency === 'Poor') {
      recommendations.push({
        category: 'Gas Optimization',
        priority: 'MEDIUM',
        message: 'High gas usage detected in smart contracts.',
        action: 'Optimize smart contracts to reduce gas consumption'
      });
    }

    this.report.recommendations = recommendations;
  }

  calculateOverallHealth() {
    const weights = {
      unitTests: 0.25,
      e2eTests: 0.20,
      security: 0.25,
      performance: 0.15,
      coverage: 0.15
    };

    let score = 0;
    score += (this.report.summary.unitTestsPassRate / 100) * weights.unitTests;
    score += (this.report.summary.e2eTestsPassRate / 100) * weights.e2eTests;
    score += (this.report.securityTests.vulnerabilities === 0 ? 1 : 0.5) * weights.security;
    score += (this.report.summary.performancePassRate / 100) * weights.performance;
    score += (this.report.summary.coveragePercentage / 100) * weights.coverage;

    const percentage = Math.round(score * 100);
    
    if (percentage >= 90) return 'Excellent';
    if (percentage >= 80) return 'Good';
    if (percentage >= 70) return 'Fair';
    return 'Poor';
  }

  getSecurityRiskLevel() {
    const riskScore = this.report.securityTests.riskScore || 0;
    if (riskScore === 0) return 'Low';
    if (riskScore < 10) return 'Medium';
    if (riskScore < 20) return 'High';
    return 'Critical';
  }

  getLoadTestStatus() {
    const errorRate = this.report.loadTests.errorRate || 0;
    if (errorRate < 0.01) return 'Excellent';
    if (errorRate < 0.05) return 'Good';
    if (errorRate < 0.10) return 'Fair';
    return 'Poor';
  }

  getGasEfficiencyRating() {
    const avgGas = this.report.gasAnalysis.averageGasUsage || 0;
    if (avgGas < 100000) return 'Excellent';
    if (avgGas < 300000) return 'Good';
    if (avgGas < 500000) return 'Fair';
    return 'Poor';
  }

  readArtifact(artifactName) {
    try {
      const artifactPath = path.join(this.artifactsDir, artifactName);
      if (fs.existsSync(artifactPath)) {
        const files = fs.readdirSync(artifactPath);
        const jsonFile = files.find(f => f.endsWith('.json'));
        if (jsonFile) {
          const content = fs.readFileSync(path.join(artifactPath, jsonFile), 'utf8');
          return JSON.parse(content);
        }
      }
    } catch (error) {
      console.warn(`Could not read artifact ${artifactName}:`, error.message);
    }
    return null;
  }

  readCoverageReport(component) {
    try {
      const coveragePath = path.join(__dirname, `../${component}/coverage/coverage-summary.json`);
      if (fs.existsSync(coveragePath)) {
        const coverage = JSON.parse(fs.readFileSync(coveragePath, 'utf8'));
        return coverage.total?.lines?.pct || 0;
      }
    } catch (error) {
      console.warn(`Could not read coverage for ${component}:`, error.message);
    }
    return 0;
  }

  calculateOverallCoverage(coverages) {
    const validCoverages = coverages.filter(c => c > 0);
    if (validCoverages.length === 0) return 0;
    return validCoverages.reduce((sum, c) => sum + c, 0) / validCoverages.length;
  }

  async writeJSONReport() {
    const reportPath = path.join(this.reportsDir, 'comprehensive-test-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(this.report, null, 2));
    console.log(`JSON report written to: ${reportPath}`);
  }

  async writeHTMLReport() {
    const htmlContent = this.generateHTMLReport();
    const reportPath = path.join(this.reportsDir, 'comprehensive-test-report.html');
    fs.writeFileSync(reportPath, htmlContent);
    console.log(`HTML report written to: ${reportPath}`);
  }

  generateHTMLReport() {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Comprehensive Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background-color: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .metric { background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: center; }
        .metric h3 { margin: 0 0 10px 0; color: #333; }
        .metric .value { font-size: 24px; font-weight: bold; }
        .excellent { color: #28a745; }
        .good { color: #17a2b8; }
        .fair { color: #ffc107; }
        .poor { color: #dc3545; }
        .section { margin-bottom: 30px; }
        .section h2 { border-bottom: 2px solid #007bff; padding-bottom: 10px; }
        .recommendations { background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 15px; }
        .recommendation { margin-bottom: 10px; padding: 10px; border-left: 4px solid #007bff; background: white; }
        .priority-high { border-left-color: #dc3545; }
        .priority-critical { border-left-color: #721c24; }
        table { width: 100%; border-collapse: collapse; margin-top: 15px; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
        th { background-color: #f8f9fa; }
        .pass { color: #28a745; }
        .fail { color: #dc3545; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🧪 Comprehensive Test Report</h1>
            <p>Generated on ${new Date(this.report.timestamp).toLocaleString()}</p>
        </div>

        <div class="summary">
            <div class="metric">
                <h3>Overall Health</h3>
                <div class="value ${this.report.summary.overallHealth.toLowerCase()}">${this.report.summary.overallHealth}</div>
            </div>
            <div class="metric">
                <h3>Unit Tests</h3>
                <div class="value">${this.report.summary.unitTestsPassRate}%</div>
                <small>${this.report.unitTests.overall.passed}/${this.report.unitTests.overall.total} passed</small>
            </div>
            <div class="metric">
                <h3>E2E Tests</h3>
                <div class="value">${this.report.summary.e2eTestsPassRate}%</div>
                <small>${this.report.e2eTests.passed}/${this.report.e2eTests.total} passed</small>
            </div>
            <div class="metric">
                <h3>Security</h3>
                <div class="value ${this.report.summary.securityRiskLevel.toLowerCase()}">${this.report.summary.securityRiskLevel}</div>
                <small>${this.report.securityTests.vulnerabilities} vulnerabilities</small>
            </div>
            <div class="metric">
                <h3>Coverage</h3>
                <div class="value">${this.report.summary.coveragePercentage}%</div>
            </div>
            <div class="metric">
                <h3>Performance</h3>
                <div class="value">${this.report.summary.performancePassRate}%</div>
                <small>benchmarks passed</small>
            </div>
        </div>

        ${this.report.recommendations.length > 0 ? `
        <div class="section">
            <h2>🚨 Recommendations</h2>
            <div class="recommendations">
                ${this.report.recommendations.map(rec => `
                    <div class="recommendation priority-${rec.priority.toLowerCase()}">
                        <strong>${rec.category} (${rec.priority})</strong><br>
                        ${rec.message}<br>
                        <em>Action: ${rec.action}</em>
                    </div>
                `).join('')}
            </div>
        </div>
        ` : ''}

        <div class="section">
            <h2>📊 Detailed Results</h2>
            
            <h3>Unit Tests Breakdown</h3>
            <table>
                <tr><th>Component</th><th>Passed</th><th>Failed</th><th>Total</th><th>Pass Rate</th></tr>
                <tr><td>Contracts</td><td>${this.report.unitTests.contracts?.passed || 0}</td><td>${this.report.unitTests.contracts?.failed || 0}</td><td>${this.report.unitTests.contracts?.total || 0}</td><td>${this.report.unitTests.contracts?.total ? Math.round((this.report.unitTests.contracts.passed / this.report.unitTests.contracts.total) * 100) : 0}%</td></tr>
                <tr><td>Backend</td><td>${this.report.unitTests.backend?.passed || 0}</td><td>${this.report.unitTests.backend?.failed || 0}</td><td>${this.report.unitTests.backend?.total || 0}</td><td>${this.report.unitTests.backend?.total ? Math.round((this.report.unitTests.backend.passed / this.report.unitTests.backend.total) * 100) : 0}%</td></tr>
                <tr><td>Frontend</td><td>${this.report.unitTests.frontend?.passed || 0}</td><td>${this.report.unitTests.frontend?.failed || 0}</td><td>${this.report.unitTests.frontend?.total || 0}</td><td>${this.report.unitTests.frontend?.total ? Math.round((this.report.unitTests.frontend.passed / this.report.unitTests.frontend.total) * 100) : 0}%</td></tr>
            </table>

            ${this.report.performanceTests.benchmarks?.length > 0 ? `
            <h3>Performance Benchmarks</h3>
            <table>
                <tr><th>Operation</th><th>Average Time</th><th>Target</th><th>Status</th><th>Throughput</th></tr>
                ${this.report.performanceTests.benchmarks.map(b => `
                    <tr>
                        <td>${b.operation}</td>
                        <td>${b.averageTime}ms</td>
                        <td>${b.target}ms</td>
                        <td class="${b.passed ? 'pass' : 'fail'}">${b.passed ? '✅ PASS' : '❌ FAIL'}</td>
                        <td>${b.throughput.toFixed(2)} ops/sec</td>
                    </tr>
                `).join('')}
            </table>
            ` : ''}
        </div>

        <div class="section">
            <h2>📈 Trends and Insights</h2>
            <p>This report provides a comprehensive overview of the platform's testing status. Regular monitoring of these metrics helps ensure system reliability and performance.</p>
            
            <h3>Key Insights:</h3>
            <ul>
                <li>Overall system health is <strong>${this.report.summary.overallHealth}</strong></li>
                <li>Security risk level is <strong>${this.report.summary.securityRiskLevel}</strong></li>
                <li>Load testing shows <strong>${this.report.summary.loadTestStatus}</strong> performance under stress</li>
                <li>Gas efficiency is rated as <strong>${this.report.summary.gasEfficiency}</strong></li>
            </ul>
        </div>
    </div>
</body>
</html>
    `;
  }
}

// Run the report generator
if (require.main === module) {
  const generator = new TestReportGenerator();
  generator.generateReport().catch(console.error);
}

module.exports = TestReportGenerator;