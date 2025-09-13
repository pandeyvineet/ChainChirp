import { Request, Response } from 'express';
import { SystemHealthService } from '../services/SystemHealthService';
import { ChainId } from '../types/errorHandling';
import { Logger } from '../utils/Logger';

export class SystemHealthController {
  private healthService: SystemHealthService;
  private logger: Logger;

  constructor() {
    this.healthService = new SystemHealthService({
      checkIntervalMs: 30000,
      timeoutMs: 10000,
      retryAttempts: 3,
      uptimeWindowHours: 24
    });
    this.logger = new Logger('SystemHealthController');
    
    // Start monitoring when controller is created
    this.healthService.startMonitoring();
  }

  getSystemStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const systemStatus = await this.healthService.getSystemStatus();
      
      res.json({
        success: true,
        status: systemStatus
      });
    } catch (error) {
      this.logger.error('Failed to get system status', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get system status'
      });
    }
  };

  getStatusStream = (req: Request, res: Response): void => {
    // Set up Server-Sent Events
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });

    // Send initial status
    this.healthService.getSystemStatus().then(status => {
      res.write(`data: ${JSON.stringify(status)}\n\n`);
    });

    // Set up event listeners
    const handleHealthUpdate = (status: any) => {
      res.write(`data: ${JSON.stringify(status)}\n\n`);
    };

    const handleChainStatusChange = (event: any) => {
      res.write(`event: chain-status-changed\ndata: ${JSON.stringify(event)}\n\n`);
    };

    const handleIncidentCreated = (incident: any) => {
      res.write(`event: incident-created\ndata: ${JSON.stringify(incident)}\n\n`);
    };

    const handleIncidentUpdated = (incident: any) => {
      res.write(`event: incident-updated\ndata: ${JSON.stringify(incident)}\n\n`);
    };

    this.healthService.on('health-update', handleHealthUpdate);
    this.healthService.on('chain-status-changed', handleChainStatusChange);
    this.healthService.on('incident-created', handleIncidentCreated);
    this.healthService.on('incident-updated', handleIncidentUpdated);

    // Clean up on client disconnect
    req.on('close', () => {
      this.healthService.off('health-update', handleHealthUpdate);
      this.healthService.off('chain-status-changed', handleChainStatusChange);
      this.healthService.off('incident-created', handleIncidentCreated);
      this.healthService.off('incident-updated', handleIncidentUpdated);
    });

    // Send periodic heartbeat
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 30000);

    req.on('close', () => {
      clearInterval(heartbeat);
    });
  };

  getChainStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const chainId = parseInt(req.params.chainId) as ChainId;
      const chainStatus = this.healthService.getChainStatus(chainId);

      if (!chainStatus) {
        res.status(404).json({
          success: false,
          message: 'Chain not found'
        });
        return;
      }

      res.json({
        success: true,
        chainStatus
      });
    } catch (error) {
      this.logger.error('Failed to get chain status', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get chain status'
      });
    }
  };

  testChainConnectivity = async (req: Request, res: Response): Promise<void> => {
    try {
      const chainId = parseInt(req.params.chainId) as ChainId;
      const startTime = Date.now();

      // Simulate chain connectivity test
      const delay = Math.random() * 2000; // 0-2 seconds
      await new Promise(resolve => setTimeout(resolve, delay));

      const responseTime = Date.now() - startTime;
      const isConnected = Math.random() > 0.1; // 90% success rate

      if (!isConnected) {
        res.status(400).json({
          success: false,
          isConnected: false,
          responseTime,
          error: 'Connection timeout'
        });
        return;
      }

      res.json({
        success: true,
        isConnected: true,
        responseTime,
        chainId
      });
    } catch (error) {
      this.logger.error('Failed to test chain connectivity', error);
      res.status(500).json({
        success: false,
        message: 'Failed to test chain connectivity'
      });
    }
  };

  getSystemMetrics = async (req: Request, res: Response): Promise<void> => {
    try {
      // In a real implementation, this would gather actual metrics
      const metrics = {
        uptime: 99.9,
        totalRequests: 1234567,
        errorRate: 0.1,
        averageResponseTime: 250,
        activeUsers: 5432,
        chainMetrics: {
          [ChainId.ETHEREUM]: {
            blockHeight: 18500000,
            gasPrice: '20 gwei',
            transactionCount: 1500000,
            successRate: 99.5,
            averageConfirmationTime: 15000
          },
          [ChainId.POLYGON]: {
            blockHeight: 48000000,
            gasPrice: '30 gwei',
            transactionCount: 2000000,
            successRate: 99.8,
            averageConfirmationTime: 2000
          }
        }
      };

      res.json({
        success: true,
        metrics
      });
    } catch (error) {
      this.logger.error('Failed to get system metrics', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get system metrics'
      });
    }
  };

  reportIncident = async (req: Request, res: Response): Promise<void> => {
    try {
      const { title, description, severity, affectedServices } = req.body;

      const incidentId = await this.healthService.reportIncident({
        title,
        description,
        severity,
        status: 'investigating',
        affectedServices
      });

      res.json({
        success: true,
        incidentId,
        message: 'Incident reported successfully'
      });
    } catch (error) {
      this.logger.error('Failed to report incident', error);
      res.status(500).json({
        success: false,
        message: 'Failed to report incident'
      });
    }
  };

  getIncidents = async (req: Request, res: Response): Promise<void> => {
    try {
      const status = req.query.status as string;
      const limit = parseInt(req.query.limit as string) || 50;

      const allIncidents = this.healthService.getAllIncidents();
      let filteredIncidents = allIncidents;

      if (status) {
        filteredIncidents = allIncidents.filter(incident => incident.status === status);
      }

      const paginatedIncidents = filteredIncidents.slice(0, limit);

      res.json({
        success: true,
        incidents: paginatedIncidents,
        total: filteredIncidents.length
      });
    } catch (error) {
      this.logger.error('Failed to get incidents', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get incidents'
      });
    }
  };

  updateIncident = async (req: Request, res: Response): Promise<void> => {
    try {
      const { incidentId } = req.params;
      const { status, message } = req.body;

      await this.healthService.updateIncident(incidentId, status, message);

      res.json({
        success: true,
        message: 'Incident updated successfully'
      });
    } catch (error) {
      this.logger.error('Failed to update incident', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update incident'
      });
    }
  };
}