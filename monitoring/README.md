# Decentralized Social Platform - Monitoring & Analytics System

A comprehensive monitoring and analytics system designed for the decentralized social media platform. This system provides real-time monitoring, alerting, analytics, and automated reporting capabilities.

## Features

### 🔍 **System Monitoring**
- Real-time system health metrics (CPU, memory, disk, network)
- Cross-chain blockchain monitoring (Ethereum, Polygon, BSC, Arbitrum, etc.)
- Performance tracking and optimization insights
- Error tracking and analysis

### 📊 **Analytics Engine**
- User engagement analytics and behavior insights
- Platform growth metrics and trends
- Content performance analysis
- Revenue and marketplace analytics
- Cross-chain activity tracking

### 🚨 **Intelligent Alerting**
- Configurable alert rules with multiple severity levels
- Multi-channel notifications (Email, Slack, Webhooks)
- Rate limiting and cooldown periods
- Alert acknowledgment and resolution tracking

### 📈 **Dashboard & Visualization**
- Real-time monitoring dashboard
- Interactive charts and graphs
- System health status indicators
- Performance metrics visualization

### 📋 **Automated Reporting**
- Scheduled report generation
- Multiple report types (Platform Overview, User Engagement, Growth Analysis, etc.)
- Export formats (JSON, CSV, PDF)
- Email delivery and webhook notifications

## Installation

```bash
npm install @decentral-social/monitoring
```

## Quick Start

```typescript
import { MonitoringSystem, createDefaultConfig } from '@decentral-social/monitoring';

// Create monitoring system with default configuration
const config = createDefaultConfig();
const monitoringSystem = new MonitoringSystem(config);

// Initialize the system
await monitoringSystem.initialize();

// Get dashboard instance
const dashboard = monitoringSystem.getDashboard();

// Record user engagement
dashboard.recordUserEngagement('user123', {
  postsCreated: 1,
  engagements: 5,
  tokensEarned: '100'
});

// Get system status
const status = await monitoringSystem.getSystemStatus();
console.log('System Status:', status);
```

## Configuration

### Basic Configuration

```typescript
import { MonitoringSystemConfig } from '@decentral-social/monitoring';

const config: MonitoringSystemConfig = {
  dashboard: {
    refreshIntervalMs: 30000,
    maxDataPoints: 1000,
    enableRealTimeUpdates: true,
    alertingConfig: {
      enableEmailAlerts: true,
      enableSlackAlerts: true,
      emailRecipients: ['admin@example.com'],
      slackWebhookUrl: 'https://hooks.slack.com/...',
      maxAlertsPerHour: 10
    }
  },
  reporting: {
    enabled: true,
    defaultReports: [
      {
        type: 'platform-overview',
        config: {
          schedule: 'daily',
          recipients: ['team@example.com'],
          format: 'html'
        }
      }
    ]
  }
};
```

### Advanced Configuration

```typescript
const advancedConfig: MonitoringSystemConfig = {
  dashboard: {
    refreshIntervalMs: 15000,
    maxDataPoints: 2000,
    enableRealTimeUpdates: true,
    alertingConfig: {
      enableEmailAlerts: true,
      enableSlackAlerts: true,
      enableWebhookAlerts: true,
      emailRecipients: ['admin@example.com', 'devops@example.com'],
      slackWebhookUrl: 'https://hooks.slack.com/services/...',
      webhookUrl: 'https://api.example.com/alerts',
      maxAlertsPerHour: 20
    }
  },
  reporting: {
    enabled: true,
    defaultReports: [
      {
        type: 'platform-overview',
        config: {
          schedule: 'daily',
          recipients: ['management@example.com'],
          format: 'pdf',
          includeCharts: true
        }
      },
      {
        type: 'user-engagement',
        config: {
          schedule: 'weekly',
          recipients: ['product@example.com'],
          format: 'html'
        }
      },
      {
        type: 'security-report',
        config: {
          schedule: 'daily',
          recipients: ['security@example.com'],
          format: 'json'
        }
      }
    ]
  },
  storage: {
    type: 'redis',
    connectionString: 'redis://localhost:6379'
  }
};
```

## API Reference

### MonitoringSystem

#### Methods

- `initialize()`: Initialize the monitoring system
- `getDashboard()`: Get the monitoring dashboard instance
- `getReportGenerator()`: Get the report generator instance
- `getSystemStatus()`: Get current system status
- `generateHealthCheck()`: Generate comprehensive health check
- `exportMetrics(format, timeRange?)`: Export metrics in various formats
- `destroy()`: Clean up resources

### MonitoringDashboard

#### Methods

- `getDashboardData()`: Get complete dashboard data
- `getSystemHealth()`: Get system health metrics
- `getChainHealth(chainId?)`: Get blockchain health metrics
- `getPlatformMetrics()`: Get platform usage metrics
- `getInsights()`: Get platform insights
- `getAlerts(filter?)`: Get alerts with optional filtering
- `recordUserEngagement(userId, engagement)`: Record user engagement
- `recordError(error)`: Record error occurrence
- `recordPerformance(performance)`: Record performance metrics

### ReportGenerator

#### Methods

- `generateReport(type, timeRange, config?)`: Generate a specific report
- `scheduleReport(type, config)`: Schedule recurring report
- `cancelScheduledReport(scheduleId)`: Cancel scheduled report
- `getScheduledReports()`: Get list of scheduled reports

## Usage Examples

### Recording Metrics

```typescript
// Record system metrics
const systemMetrics = await dashboard.collectSystemMetrics();

// Record chain metrics
const chainMetrics = await dashboard.collectChainMetrics(1); // Ethereum

// Record user engagement
dashboard.recordUserEngagement('user123', {
  postsCreated: 1,
  engagements: 3,
  tokensEarned: '50',
  nftsMinted: 1
});

// Record error
dashboard.recordError({
  errorType: 'ValidationError',
  errorMessage: 'Invalid input data',
  stackTrace: error.stack,
  severity: 'medium',
  resolved: false,
  userId: 'user123'
});

// Record performance
dashboard.recordPerformance({
  endpoint: '/api/posts',
  method: 'GET',
  responseTime: 150,
  statusCode: 200,
  userAgent: 'Mozilla/5.0...'
});
```

### Alert Management

```typescript
// Get active alerts
const activeAlerts = dashboard.getAlerts({ active: true });

// Get critical alerts
const criticalAlerts = dashboard.getAlerts({ severity: 'critical' });

// Acknowledge alert
dashboard.acknowledgeAlert('alert123', 'admin@example.com');

// Resolve alert
dashboard.resolveAlert('alert123', 'admin@example.com');

// Add custom alert rule
dashboard.addAlertRule({
  id: 'custom-rule',
  name: 'High Token Distribution',
  description: 'Token distribution rate is too high',
  metric: 'tokenDistributionRate',
  threshold: 1000,
  operator: 'gt',
  severity: 'warning',
  enabled: true,
  cooldownPeriod: 30
});
```

### Analytics Queries

```typescript
// Execute custom analytics query
const result = await dashboard.executeAnalyticsQuery({
  metric: 'user.engagements',
  timeRange: {
    start: new Date('2024-01-01'),
    end: new Date('2024-01-31')
  },
  groupBy: 'day',
  aggregation: 'sum'
});

// Get user behavior insights
const userInsights = await dashboard.getUserInsights('user123');

// Get platform insights
const platformInsights = dashboard.getInsights();
```

### Report Generation

```typescript
// Generate platform overview report
const report = await reportGenerator.generateReport(
  'platform-overview',
  {
    start: new Date('2024-01-01'),
    end: new Date('2024-01-31')
  }
);

// Schedule weekly user engagement report
const scheduleId = reportGenerator.scheduleReport('user-engagement', {
  schedule: 'weekly',
  recipients: ['product@example.com'],
  format: 'html',
  includeCharts: true
});

// Generate growth analysis report
const growthReport = await reportGenerator.generateReport(
  'growth-analysis',
  {
    start: new Date('2024-01-01'),
    end: new Date('2024-02-01')
  },
  {
    format: 'pdf',
    includeCharts: true
  }
);
```

## Integration with Express.js

```typescript
import express from 'express';
import { MonitoringSystem, createDefaultConfig } from '@decentral-social/monitoring';
import { createMonitoringMiddleware } from './middleware/monitoring';
import { createMonitoringRoutes } from './routes/monitoring';

const app = express();
const monitoringSystem = new MonitoringSystem(createDefaultConfig());

// Initialize monitoring
await monitoringSystem.initialize();

// Add monitoring middleware
const middleware = createMonitoringMiddleware({
  monitoringSystem,
  enablePerformanceTracking: true,
  enableErrorTracking: true,
  enableUserTracking: true
});

app.use(middleware.performance);
app.use(middleware.userEngagement);
app.use(middleware.error);

// Add monitoring routes
app.use('/monitoring', createMonitoringRoutes(monitoringSystem));

// Health check endpoint
app.get('/health', middleware.healthCheck);

// Metrics endpoint (Prometheus compatible)
app.get('/metrics', middleware.metrics);
```

## Supported Metrics

### System Health Metrics
- CPU Usage (%)
- Memory Usage (%)
- Disk Usage (%)
- Network Latency (ms)
- Active Connections
- Error Rate
- Response Time (ms)

### Chain Health Metrics
- Block Height
- Gas Price
- Health Status
- RPC Latency (ms)
- Transaction Count
- Failed Transactions

### Platform Usage Metrics
- Daily Active Users
- Monthly Active Users
- Total Posts
- Total Engagements
- Total Tokens Distributed
- Total NFTs Minted
- Total Staked Amount
- Bridge Volume
- Marketplace Volume

### User Engagement Metrics
- Session Duration
- Posts Created
- Engagements Made
- Tokens Earned
- NFTs Minted
- Staking Activity
- Bridge Transactions
- Marketplace Activity

## Report Types

1. **Platform Overview**: Comprehensive platform statistics and health
2. **User Engagement**: User behavior analysis and engagement metrics
3. **Growth Analysis**: Platform growth trends and projections
4. **Performance Summary**: System performance and optimization insights
5. **Security Report**: Security incidents and vulnerability analysis
6. **Revenue Analysis**: Revenue streams and financial metrics
7. **Cross-Chain Activity**: Multi-chain usage and bridge analytics

## Alert Severity Levels

- **Low**: Minor issues that don't affect functionality
- **Medium**: Issues that may impact performance
- **High**: Significant issues requiring attention
- **Critical**: Severe issues requiring immediate action

## Export Formats

- **JSON**: Structured data format for programmatic access
- **CSV**: Spreadsheet-compatible format for analysis
- **Prometheus**: Metrics format for Prometheus monitoring
- **HTML**: Human-readable reports with charts
- **PDF**: Professional reports for sharing

## Best Practices

### Performance Optimization
- Use appropriate refresh intervals based on your needs
- Limit historical data retention to manage memory usage
- Enable real-time updates only when necessary
- Use filtering to reduce data processing overhead

### Alert Configuration
- Set appropriate thresholds based on your system capacity
- Use cooldown periods to prevent alert spam
- Configure multiple notification channels for redundancy
- Regularly review and update alert rules

### Security Considerations
- Secure monitoring endpoints with authentication
- Use HTTPS for webhook notifications
- Sanitize user data before recording metrics
- Implement rate limiting on monitoring endpoints

### Scalability
- Use external storage (Redis/Database) for large deployments
- Implement data archiving for long-term storage
- Consider horizontal scaling for high-traffic scenarios
- Monitor the monitoring system itself

## Troubleshooting

### Common Issues

**High Memory Usage**
- Reduce `maxDataPoints` in configuration
- Decrease `refreshIntervalMs` for less frequent updates
- Enable data archiving to external storage

**Missing Metrics**
- Check if real-time collection is enabled
- Verify middleware is properly configured
- Ensure proper error handling in metric collection

**Alert Spam**
- Increase cooldown periods
- Adjust alert thresholds
- Enable rate limiting
- Review alert rule conditions

**Performance Issues**
- Optimize database queries if using external storage
- Reduce metric collection frequency
- Implement caching for frequently accessed data
- Use asynchronous processing for heavy operations

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For support and questions:
- GitHub Issues: [Create an issue](https://github.com/decentralized-social/platform/issues)
- Documentation: [Full documentation](https://docs.decentralized-social.com/monitoring)
- Community: [Discord server](https://discord.gg/decentralized-social)