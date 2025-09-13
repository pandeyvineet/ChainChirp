import { EventEmitter } from 'events';
import { SystemStatus, ChainId } from '../types/errorHandling';

export class SystemHealthService extends EventEmitter {
  private baseUrl: string;
  private eventSource?: EventSource;

  constructor(baseUrl: string = '/api') {
    super();
    this.baseUrl = baseUrl;
  }

  async getSystemStatus(): Promise<SystemStatus> {
    const response = await fetch(`${this.baseUrl}/system/status`);
    if (!response.ok) {
      throw new Error(`Failed to fetch system status: ${response.statusText}`);
    }
    return response.json();
  }

  async getChainStatus(chainId: ChainId): Promise<any> {
    const response = await fetch(`${this.baseUrl}/system/chains/${chainId}/status`);
    if (!response.ok) {
      throw new Error(`Failed to fetch chain status: ${response.statusText}`);
    }
    return response.json();
  }

  async reportIncident(incident: {
    title: string;
    description: string;
    severity: 'minor' | 'major' | 'critical';
    affectedServices: string[];
  }): Promise<string> {
    const response = await fetch(`${this.baseUrl}/system/incidents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(incident),
    });

    if (!response.ok) {
      throw new Error(`Failed to report incident: ${response.statusText}`);
    }

    const result = await response.json();
    return result.incidentId;
  }

  startRealtimeUpdates(): void {
    if (this.eventSource) {
      this.eventSource.close();
    }

    this.eventSource = new EventSource(`${this.baseUrl}/system/status/stream`);

    this.eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.emit('health-update', data);
      } catch (error) {
        console.error('Failed to parse health update:', error);
      }
    };

    this.eventSource.addEventListener('chain-status-changed', (event) => {
      try {
        const data = JSON.parse(event.data);
        this.emit('chain-status-changed', data);
      } catch (error) {
        console.error('Failed to parse chain status change:', error);
      }
    });

    this.eventSource.addEventListener('incident-created', (event) => {
      try {
        const data = JSON.parse(event.data);
        this.emit('incident-created', data);
      } catch (error) {
        console.error('Failed to parse incident creation:', error);
      }
    });

    this.eventSource.addEventListener('incident-updated', (event) => {
      try {
        const data = JSON.parse(event.data);
        this.emit('incident-updated', data);
      } catch (error) {
        console.error('Failed to parse incident update:', error);
      }
    });

    this.eventSource.onerror = (error) => {
      console.error('EventSource error:', error);
      this.emit('connection-error', error);
      
      // Attempt to reconnect after a delay
      setTimeout(() => {
        if (this.eventSource?.readyState === EventSource.CLOSED) {
          this.startRealtimeUpdates();
        }
      }, 5000);
    };
  }

  stopRealtimeUpdates(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = undefined;
    }
  }

  async testChainConnectivity(chainId: ChainId): Promise<{
    isConnected: boolean;
    responseTime: number;
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      const response = await fetch(`${this.baseUrl}/system/chains/${chainId}/test`, {
        method: 'POST',
      });
      
      const responseTime = Date.now() - startTime;
      
      if (!response.ok) {
        const errorData = await response.json();
        return {
          isConnected: false,
          responseTime,
          error: errorData.message || 'Connection test failed'
        };
      }
      
      return {
        isConnected: true,
        responseTime
      };
    } catch (error) {
      return {
        isConnected: false,
        responseTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getSystemMetrics(): Promise<{
    uptime: number;
    totalRequests: number;
    errorRate: number;
    averageResponseTime: number;
    activeUsers: number;
  }> {
    const response = await fetch(`${this.baseUrl}/system/metrics`);
    if (!response.ok) {
      throw new Error(`Failed to fetch system metrics: ${response.statusText}`);
    }
    return response.json();
  }
}