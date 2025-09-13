import { Router } from 'express';
import { ErrorHandlingController } from '../controllers/ErrorHandlingController';
import { SystemHealthController } from '../controllers/SystemHealthController';

const router = Router();
const errorController = new ErrorHandlingController();
const healthController = new SystemHealthController();

// Error reporting and management
router.post('/errors', errorController.reportError);
router.get('/errors', errorController.getErrorHistory);
router.get('/errors/:errorId', errorController.getErrorDetails);

// System health and status
router.get('/system/status', healthController.getSystemStatus);
router.get('/system/status/stream', healthController.getStatusStream);
router.get('/system/chains/:chainId/status', healthController.getChainStatus);
router.post('/system/chains/:chainId/test', healthController.testChainConnectivity);
router.get('/system/metrics', healthController.getSystemMetrics);

// Incident management
router.post('/system/incidents', healthController.reportIncident);
router.get('/system/incidents', healthController.getIncidents);
router.put('/system/incidents/:incidentId', healthController.updateIncident);

// Recovery operations
router.post('/recovery/retry/:operationId', errorController.retryOperation);
router.post('/recovery/fallback', errorController.activateFallback);

export default router;