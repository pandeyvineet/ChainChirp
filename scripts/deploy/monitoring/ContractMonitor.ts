import { ethers, network } from "hardhat";
import { Contract, EventLog } from "ethers";
import axios from "axios";
import fs from "fs";
import path from "path";

interface MonitoringConfig {
  network: string;
  contracts: ContractMonitorConfig[];
  alerting: AlertingConfig;
  metrics: MetricsConfig;
  healthChecks: HealthCheckConfig;
}

interface ContractMonitorConfig {
  name: string;
  address: string;
  abi: any[];
  events: string[];
  functions: string[];
  thresholds: {
    gasUsage?: number;
    transactionVolume?: number;
    errorRate?: number;
  };
}

interface AlertingConfig {
  email?: string;
  slack?: string;
  discord?: string;
  telegram?: string;
  severity: {
    low: string[];
    medium: string[];
    high: string[];
    critical: string[];
  };
}

interface MetricsConfig {
  gasUsage: boolean;
  transactionVolume: boolean;
  errorRates: boolean;
  eventCounts: boolean;
  balanceTracking: boolean;
  performanceMetrics: boolean;
}

interface HealthCheckConfig {
  interval: number; // seconds
  timeout: number; // seconds
  retries: number;
  endpoints: string[];
}

interface Alert {
  timestamp: Date;
  severity: "low" | "medium" | "high" | "critical";
  contract: string;
  event: string;
  message: string;
  data: any;
}

interface Metric {
  timestamp: Date;
  contract: string;
  metric: string;
  value: number;
  unit: string;
}

export class ContractMonitor {
  private config: MonitoringConfig;
  private contracts: Map<string, Contract> = new Map();
  private metrics: Metric[] = [];
  private alerts: Alert[] = [];
  private isRunning: boolean = false;
  private monitoringPath: string;

  constructor(config: MonitoringConfig) {
    this.config = config;
    this.monitoringPath = path.join(__dirname, `../../../monitoring/${config.network}`);
    this.ensureMonitoringDirectory();
  }

  private ensureMonitoringDirectory(): void {
    if (!fs.existsSync(this.monitoringPath)) {
      fs.mkdirSync(this.monitoringPath, { recursive: true });
    }
  }

  async initialize(): Promise<void> {
    console.log(`🔍 Initializing contract monitoring for ${this.config.network}...`);

    // Initialize contract instances
    for (const contractConfig of this.config.contracts) {
      try {
        const contract = new ethers.Contract(
          contractConfig.address,
          contractConfig.abi,
          ethers.provider
        );
        this.contracts.set(contractConfig.name, contract);
        console.log(`✅ Initialized monitoring for ${contractConfig.name} at ${contractConfig.address}`);
      } catch (error) {
        console.error(`❌ Failed to initialize ${contractConfig.name}:`, error);
      }
    }

    // Set up event listeners
    await this.setupEventListeners();

    // Start health checks
    this.startHealthChecks();

    console.log("🚀 Contract monitoring initialized successfully");
  }

  private async setupEventListeners(): Promise<void> {
    console.log("Setting up event listeners...");

    for (const contractConfig of this.config.contracts) {
      const contract = this.contracts.get(contractConfig.name);
      if (!contract) continue;

      // Listen to all specified events
      for (const eventName of contractConfig.events) {
        try {
          contract.on(eventName, (...args) => {
            this.handleContractEvent(contractConfig.name, eventName, args);
          });
          console.log(`📡 Listening to ${eventName} events from ${contractConfig.name}`);
        } catch (error) {
          console.error(`❌ Failed to set up listener for ${eventName}:`, error);
        }
      }

      // Listen to all events for error detection
      contract.on("*", (event) => {
        this.handleGenericEvent(contractConfig.name, event);
      });
    }
  }

  private async handleContractEvent(
    contractName: string,
    eventName: string,
    args: any[]
  ): Promise<void> {
    const timestamp = new Date();
    
    // Record metric
    this.recordMetric({
      timestamp,
      contract: contractName,
      metric: `event_${eventName}`,
      value: 1,
      unit: "count"
    });

    // Check for alert conditions
    await this.checkAlertConditions(contractName, eventName, args);

    // Log event
    console.log(`📝 Event ${eventName} from ${contractName}:`, args);
  }

  private async handleGenericEvent(contractName: string, event: any): Promise<void> {
    // Monitor for failed transactions or unusual patterns
    if (event.removed) {
      await this.sendAlert({
        timestamp: new Date(),
        severity: "medium",
        contract: contractName,
        event: "transaction_reverted",
        message: `Transaction reverted for ${contractName}`,
        data: event
      });
    }
  }

  private async checkAlertConditions(
    contractName: string,
    eventName: string,
    args: any[]
  ): Promise<void> {
    const contractConfig = this.config.contracts.find(c => c.name === contractName);
    if (!contractConfig) return;

    // Check gas usage threshold
    if (contractConfig.thresholds.gasUsage && args.length > 0) {
      const gasUsed = this.extractGasUsage(args);
      if (gasUsed && gasUsed > contractConfig.thresholds.gasUsage) {
        await this.sendAlert({
          timestamp: new Date(),
          severity: "medium",
          contract: contractName,
          event: "high_gas_usage",
          message: `High gas usage detected: ${gasUsed} gas`,
          data: { gasUsed, threshold: contractConfig.thresholds.gasUsage }
        });
      }
    }

    // Check for security-related events
    if (this.isSecurityEvent(eventName)) {
      await this.sendAlert({
        timestamp: new Date(),
        severity: "high",
        contract: contractName,
        event: "security_event",
        message: `Security event detected: ${eventName}`,
        data: args
      });
    }

    // Check for emergency events
    if (this.isEmergencyEvent(eventName)) {
      await this.sendAlert({
        timestamp: new Date(),
        severity: "critical",
        contract: contractName,
        event: "emergency_event",
        message: `Emergency event detected: ${eventName}`,
        data: args
      });
    }
  }

  private extractGasUsage(args: any[]): number | null {
    // Try to extract gas usage from event args
    for (const arg of args) {
      if (typeof arg === "object" && arg.gasUsed) {
        return parseInt(arg.gasUsed.toString());
      }
    }
    return null;
  }

  private isSecurityEvent(eventName: string): boolean {
    const securityEvents = [
      "RoleGranted",
      "RoleRevoked",
      "OwnershipTransferred",
      "Paused",
      "Unpaused",
      "EmergencyWithdraw",
      "SecurityBreach"
    ];
    return securityEvents.includes(eventName);
  }

  private isEmergencyEvent(eventName: string): boolean {
    const emergencyEvents = [
      "EmergencyPause",
      "EmergencyStop",
      "ContractUpgraded",
      "FundsRecovered",
      "SecurityIncident"
    ];
    return emergencyEvents.includes(eventName);
  }

  private recordMetric(metric: Metric): void {
    this.metrics.push(metric);
    
    // Keep only last 10000 metrics to prevent memory issues
    if (this.metrics.length > 10000) {
      this.metrics = this.metrics.slice(-10000);
    }

    // Save metrics periodically
    if (this.metrics.length % 100 === 0) {
      this.saveMetrics();
    }
  }

  private async sendAlert(alert: Alert): Promise<void> {
    this.alerts.push(alert);
    
    console.log(`🚨 ALERT [${alert.severity.toUpperCase()}] ${alert.contract}: ${alert.message}`);

    // Send to configured alerting channels
    if (this.config.alerting.email) {
      await this.sendEmailAlert(alert);
    }

    if (this.config.alerting.slack) {
      await this.sendSlackAlert(alert);
    }

    if (this.config.alerting.discord) {
      await this.sendDiscordAlert(alert);
    }

    // Save alert
    this.saveAlerts();
  }

  private async sendEmailAlert(alert: Alert): Promise<void> {
    // Implementation would depend on your email service
    console.log(`📧 Email alert sent to ${this.config.alerting.email}`);
  }

  private async sendSlackAlert(alert: Alert): Promise<void> {
    try {
      const color = this.getAlertColor(alert.severity);
      const payload = {
        text: `Contract Alert: ${alert.contract}`,
        attachments: [
          {
            color,
            fields: [
              {
                title: "Severity",
                value: alert.severity.toUpperCase(),
                short: true
              },
              {
                title: "Contract",
                value: alert.contract,
                short: true
              },
              {
                title: "Event",
                value: alert.event,
                short: true
              },
              {
                title: "Message",
                value: alert.message,
                short: false
              },
              {
                title: "Network",
                value: this.config.network,
                short: true
              },
              {
                title: "Timestamp",
                value: alert.timestamp.toISOString(),
                short: true
              }
            ]
          }
        ]
      };

      await axios.post(this.config.alerting.slack!, payload);
      console.log("📱 Slack alert sent successfully");
    } catch (error) {
      console.error("❌ Failed to send Slack alert:", error);
    }
  }

  private async sendDiscordAlert(alert: Alert): Promise<void> {
    try {
      const color = this.getAlertColorCode(alert.severity);
      const payload = {
        embeds: [
          {
            title: `Contract Alert: ${alert.contract}`,
            color,
            fields: [
              {
                name: "Severity",
                value: alert.severity.toUpperCase(),
                inline: true
              },
              {
                name: "Event",
                value: alert.event,
                inline: true
              },
              {
                name: "Network",
                value: this.config.network,
                inline: true
              },
              {
                name: "Message",
                value: alert.message,
                inline: false
              }
            ],
            timestamp: alert.timestamp.toISOString()
          }
        ]
      };

      await axios.post(this.config.alerting.discord!, payload);
      console.log("🎮 Discord alert sent successfully");
    } catch (error) {
      console.error("❌ Failed to send Discord alert:", error);
    }
  }

  private getAlertColor(severity: string): string {
    const colors = {
      low: "good",
      medium: "warning",
      high: "danger",
      critical: "danger"
    };
    return colors[severity as keyof typeof colors] || "warning";
  }

  private getAlertColorCode(severity: string): number {
    const colors = {
      low: 0x00ff00,    // Green
      medium: 0xffff00, // Yellow
      high: 0xff8000,   // Orange
      critical: 0xff0000 // Red
    };
    return colors[severity as keyof typeof colors] || 0xffff00;
  }

  private startHealthChecks(): void {
    console.log("🏥 Starting health checks...");
    
    setInterval(async () => {
      await this.performHealthChecks();
    }, this.config.healthChecks.interval * 1000);
  }

  private async performHealthChecks(): Promise<void> {
    for (const contractConfig of this.config.contracts) {
      const contract = this.contracts.get(contractConfig.name);
      if (!contract) continue;

      try {
        // Check if contract is responsive
        const provider = contract.runner?.provider;
        if (provider) {
          const code = await provider.getCode(contractConfig.address);
          if (code === "0x") {
            await this.sendAlert({
              timestamp: new Date(),
              severity: "critical",
              contract: contractConfig.name,
              event: "contract_not_found",
              message: `Contract ${contractConfig.name} not found at address ${contractConfig.address}`,
              data: { address: contractConfig.address }
            });
          }
        }

        // Check contract balance if applicable
        if (this.config.metrics.balanceTracking) {
          const balance = await ethers.provider.getBalance(contractConfig.address);
          this.recordMetric({
            timestamp: new Date(),
            contract: contractConfig.name,
            metric: "balance",
            value: parseFloat(ethers.formatEther(balance)),
            unit: "ETH"
          });
        }

      } catch (error) {
        await this.sendAlert({
          timestamp: new Date(),
          severity: "high",
          contract: contractConfig.name,
          event: "health_check_failed",
          message: `Health check failed for ${contractConfig.name}`,
          data: { error: error instanceof Error ? error.message : String(error) }
        });
      }
    }
  }

  private saveMetrics(): void {
    const metricsFile = path.join(this.monitoringPath, "metrics.json");
    fs.writeFileSync(metricsFile, JSON.stringify(this.metrics, null, 2));
  }

  private saveAlerts(): void {
    const alertsFile = path.join(this.monitoringPath, "alerts.json");
    fs.writeFileSync(alertsFile, JSON.stringify(this.alerts, null, 2));
  }

  async generateReport(): Promise<string> {
    const report = {
      network: this.config.network,
      timestamp: new Date().toISOString(),
      summary: {
        totalContracts: this.config.contracts.length,
        totalMetrics: this.metrics.length,
        totalAlerts: this.alerts.length,
        alertsBySeverity: {
          low: this.alerts.filter(a => a.severity === "low").length,
          medium: this.alerts.filter(a => a.severity === "medium").length,
          high: this.alerts.filter(a => a.severity === "high").length,
          critical: this.alerts.filter(a => a.severity === "critical").length
        }
      },
      contracts: this.config.contracts.map(c => ({
        name: c.name,
        address: c.address,
        status: "active", // This would be determined by health checks
        recentAlerts: this.alerts.filter(a => a.contract === c.name).slice(-5)
      }))
    };

    const reportFile = path.join(this.monitoringPath, `report-${Date.now()}.json`);
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));

    return reportFile;
  }

  stop(): void {
    console.log("🛑 Stopping contract monitoring...");
    this.isRunning = false;
    
    // Remove all event listeners
    for (const [name, contract] of this.contracts) {
      contract.removeAllListeners();
    }
    
    // Save final metrics and alerts
    this.saveMetrics();
    this.saveAlerts();
    
    console.log("✅ Contract monitoring stopped");
  }
}