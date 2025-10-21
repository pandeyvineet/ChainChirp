import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;

// Security middleware
app.use(helmet());
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// General middleware
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'ChainChirp Backend is running',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        requestId: req.ip || 'unknown'
    });
});

// API routes
app.get('/api/status', (req, res) => {
    res.json({
        message: 'ChainChirp API is running',
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        requestTime: new Date().toISOString()
    });
});

// Import and use route modules (when they exist)
// app.use('/api/auth', authRoutes);
// app.use('/api/content', contentRoutes);
// app.use('/api/rewards', rewardRoutes);
// app.use('/api/staking', stakingRoutes);
// app.use('/api/marketplace', marketplaceRoutes);
// app.use('/api/bridge', bridgeRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Error:', err);
    console.error('Request URL:', req.url);
    res.status(err.status || 500).json({
        error: {
            message: err.message || 'Internal Server Error',
            status: err.status || 500,
            timestamp: new Date().toISOString(),
            path: req.url
        }
    });
    next();
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: {
            message: 'Route not found',
            status: 404,
            path: req.originalUrl,
            timestamp: new Date().toISOString()
        }
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 ChainChirp Backend server running on port ${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
    console.log(`🔗 API status: http://localhost:${PORT}/api/status`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;