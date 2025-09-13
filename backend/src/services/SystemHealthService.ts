import { EventEmitter } from 'events';
import { Logger } from '../utils/Logger';
import { 
  SystemStatus, 
  ChainStatusSummary, 
  ServiceStatus, 
  Incident, 
  ChainId 
} from '../types/errorHandling';

export interface HealthCheckConfig {
  checkIntervalMs: number;
  timeoutMs: number;
  retryAttempts: number;
  uptimeWindowHours: number;
}

export class SystemHealthService extends EventEmitter {
  private logger: Logger;
  private config: HealthCheckConfig;
  private chainStatuses: Map<ChainId, ChainStatusSummary> = new Map();
  private serviceStatuses: Map<string, ServiceStatus> = new Map();
  private incidents: Incident[] = [];
  private healthCheckInterval?: NodeJS.Timeout;
  private uptimeTracking: Map<string, boolean[]> = new Map();

  constructor(config: HealthCheckConfig) {
    super();
    this.config = config;
    this.logger = new Logger('SystemHealthService');
    this.initializeHealthChecks();
  }

  async startMonitoring(): Promise<void> {
    this.logger.info('Starting system health monitoring');
    
    // Initialize chain statuses
    this.initializeChainStatuses();
    this.initializeServiceStatuses();
    
    // Start periodic health checks
    this.healthCheckInterval = setInterval(
      () => this.performHealthChecks(),
      this.config.checkIntervalMs
    );
    
    // Perform initial health check
    await this.performHealthChecks();
  }

  async stopMonitoring(): Promise<void> {
    this.logger.info('Stopping system health monitoring');
    
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = undefined;
    }
  }

  async getSystemStatus(): Promise<SystemStatus> {
    const overall = this.calculateOverallStatus();
    
    return {
      timestamp: new Date(),
      overall,
      chains: Array.from(this.chainStatuses.values()),
      services: Array.from(this.serviceStatuses.values()),
      incidents: this.getActiveIncidents()
    };
  }

  async reportIncident(incident: Omit<Incident, 'id' | 'startTime' | 'updates'>): Promise<string> {
    const newIncident: Incident = {
      ...incident,
      id: `incident-${Date.now()}`,
      startTime: new Date(),
      updates: [{
        timestamp: new Date(),
        status: 'investigating',
        message: 'Incident reported and investigation started'
      }]
    };

    this.incidents.push(newIncident);
    this.logger.warn('New incident reported', newIncident);
    this.emit('incident-created', newIncident);
    
    return newIncident.id;
  }

  async updateIncident(
    incidentId: string, 
    status: string, 
    message: string
  ): Promise<void> {
    const incident = this.incidents.find(i => i.id === incidentId);
    if (!incident) {
      throw new Error(`Incident ${incidentId} not found`);
    }

    incident.updates.push({
      timestamp: new Date(),
      status,
      message
    });

    if (status === 'resolved') {
      incident.resolvedTime = new Date();
      incident.status = 'resolved';
    }

    this.logger.info('Incident updated', { incidentId, status, message });
    this.emit('incident-updated', incident);
  }

  private initializeHealthChecks(): void {
    // Initialize uptime tracking windows
    const windowSize = Math.ceil(this.config.uptimeWindowHours * 60 / (this.config.checkIntervalMs / 60000));
    
    Object.values(ChainId).forEach(chainId => {
      if (typeof chainId === 'number') {
        this.uptimeTracking.set(`chain-${chainId}`, new Array(windowSize).fill(true));
      }
    });

    ['content-aggregator', 'bridge-manager', 'reward-distributor', 'authentication'].forEach(service => {
      this.uptimeTracking.set(`service-${service}`, new Array(windowSize).fill(true));
    });
  }

  private initializeChainStatuses(): void {
    const chains = [
      { id: ChainId.ETHEREUM, name: 'Ethereum' },
      { id: ChainId.BSC, name: 'Binance Smart Chain' },
      { id: ChainId.POLYGON, name: 'Polygon' },
      { id: ChainId.ARBITRUM, name: 'Arbitrum' },
      { id: ChainId.SOLANA, name: 'Solana' }
    ];

    chains.forEach(chain => {
      this.chainStatuses.set(chain.id, {
        chainId: chain.id,
        name: chain.name,
        status: 'operational',
        responseTime: 0,
        uptime: 100,
        lastIncident: undefined
      });
    });
  }

  private initializeServiceStatuses(): void {
    const services = [
      { name: 'content-aggregator', dependencies: ['ethereum', 'bsc', 'polygon'] },
      { name: 'bridge-manager', dependencies: ['chainlink-ccip', 'portal-bridge'] },
      { name: 'reward-distributor', dependencies: ['polygon'] },
      { name: 'authentication', dependencies: [] },
      { name: 'marketplace', dependencies: ['polygon', 'ipfs'] },
      { name: 'staking', dependencies: ['polygon'] }
    ];

    services.forEach(service => {
      this.serviceStatuses.set(service.name, {
        name: service.name,
        status: 'operational',
        uptime: 100,
        lastChecked: new Date(),
        dependencies: service.dependencies
      });
    });
  }

  private async performHealthChecks(): Promise<void> {
    this.logger.debug('Performing health checks');

    // Check chain health
    await Promise.all(
      Array.from(this.chainStatuses.keys()).map(chainId => 
        this.checkChainHealth(chainId)
      )
    );

    // Check service health
    await Promise.all(
      Array.from(this.serviceStatuses.keys()).map(serviceName => 
        this.checkServiceHealth(serviceName)
      )
    );

    // Update overall status
    const systemStatus = await this.getSystemStatus();
    this.emit('health-update', systemStatus);
  }

  private async checkChainHealth(chainId: ChainId): Promise<void> {
    const startTime = Date.now();
    let isHealthy = false;
    let responseTime = 0;

    try {
      // Simulate chain health check - in real implementation, this would make RPC calls
      await this.simulateChainCheck(chainId);
      responseTime = Date.now() - startTime;
      isHealthy = responseTime < this.config.timeoutMs;
    } catch (error) {
      this.logger.error(`Chain ${chainId} health check failed`, { chainId, error });
      responseTime = this.config.timeoutMs;
    }

    // Update chain status
    const chainStatus = this.chainStatuses.get(chainId)!;
    const previousStatus = chainStatus.status;
    
    chainStatus.responseTime = responseTime;
    chainStatus.status = this.determineChainStatus(responseTime, isHealthy);
    chainStatus.uptime = this.calculateUptime(`chain-${chainId}`, isHealthy);

    // Track uptime
    this.updateUptimeTracking(`chain-${chainId}`, isHealthy);

    // Emit status change events
    if (previousStatus !== chainStatus.status) {
      this.emit('chain-status-changed', {
        chainId,
        previousStatus,
        currentStatus: chainStatus.status,
        timestamp: new Date()
      });

      if (chainStatus.status === 'outage') {
        await this.reportIncident({
          title: `Chain ${chainId} Outage`,
          description: `Chain ${chainId} is experiencing connectivity issues`,
          severity: 'major',
          status: 'investigating',
          affectedServices: [`chain-${chainId}`]
        });
      }
    }
  }

  private async checkServiceHealth(serviceName: string): Promise<void> {
    let isHealthy = false;

    try {
      // Simulate service health check
      isHealthy = await this.simulateServiceCheck(serviceName);
    } catch (error) {
      this.logger.error(`Service ${serviceName} health check failed`, { serviceName, error });
    }

    // Update service status
    const serviceStatus = this.serviceStatuses.get(serviceName)!;
    const previousStatus = serviceStatus.status;
    
    serviceStatus.status = isHealthy ? 'operational' : 'outage';
    serviceStatus.lastChecked = new Date();
    serviceStatus.uptime = this.calculateUptime(`service-${serviceName}`, isHealthy);

    // Track uptime
    this.updateUptimeTracking(`service-${serviceName}`, isHealthy);

    // Emit status change events
    if (previousStatus !== serviceStatus.status) {
      this.emit('service-status-changed', {
        serviceName,
        previousStatus,
        currentStatus: serviceStatus.status,
        timestamp: new Date()
      });
    }
  }

  private async simulateChainCheck(chainId: ChainId): Promise<void> {
    // Simulate network delay
    const delay = Math.random() * 1000; // 0-1000ms
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Simulate occasional failures
    if (Math.random() < 0.05) { // 5% failure rate
      throw new Error('Simulated chain failure');
    }
  }

  private async simulateServiceCheck(serviceName: string): Promise<boolean> {
    // Simulate service check delay
    const delay = Math.random() * 500; // 0-500ms
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Simulate occasional failures
    return Math.random() > 0.02; // 2% failure rate
  }

  private determineChainStatus(
    responseTime: number, 
    isHealthy: boolean
  ): 'operational' | 'degraded' | 'outage' {
    if (!isHealthy) {
      return 'outage';
    }
    
    if (responseTime > this.config.timeoutMs * 0.8) {
      return 'degraded';
    }
    
    return 'operational';
  }

  private updateUptimeTracking(key: string, isHealthy: boolean): void {
    const tracking = this.uptimeTracking.get(key);
    if (tracking) {
      tracking.shift(); // Remove oldest entry
      tracking.push(isHealthy); // Add newest entry
    }
  }

  private calculateUptime(key: string, currentStatus: boolean): number {
    const tracking = this.uptimeTracking.get(key);
    if (!tracking) return 100;
    
    const healthyCount = tracking.filter(status => status).length;
    return (healthyCount / tracking.length) * 100;
  }

  private calculateOverallStatus(): 'operational' | 'degraded' | 'major_outage' {
    const chainStatuses = Array.from(this.chainStatuses.values());
    const serviceStatuses = Array.from(this.serviceStatuses.values());
    
    const criticalOutages = [
      ...chainStatuses.filter(c => c.status === 'outage'),
      ...serviceStatuses.filter(s => s.status === 'outage')
    ];
    
    const degradedServices = [
      ...chainStatuses.filter(c => c.status === 'degraded'),
      ...serviceStatuses.filter(s => s.status === 'degraded')
    ];

    if (criticalOutages.length > 0) {
      return 'major_outage';
    }
    
    if (degradedServices.length > 0) {
      return 'degraded';
    }
    
    return 'operational';
  }

  private getActiveIncidents(): Incident[] {
    return this.incidents.filter(incident => incident.status !== 'resolved');
  }

  getChainStatus(chainId: ChainId): ChainStatusSummary | undefined {
    return this.chainStatuses.get(chainId);
  }

  getServiceStatus(serviceName: string): ServiceStatus | undefined {
    return this.serviceStatuses.get(serviceName);
  }

  getAllIncidents(): Incident[] {
    return [...this.incidents];
  }
}