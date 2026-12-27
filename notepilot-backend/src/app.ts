import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import path from 'path';


import aiRoutes from './routes/aiRoutes';
import authRoutes from './routes/authRoutes';
import documentRoutes from './routes/documentRoutes';


import { errorHandler, notFound } from './middlewares/errorHandler';


import { apiRateLimiter } from './middlewares/rateLimiter';

const app = express();

// Trust Render's reverse proxy so req.ip reflects the real client IP
app.set('trust proxy', 1);


app.use(helmet());

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));

// General middleware
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Rate limiting scoped ONLY to /api/* routes (never static files or SPA fallback)
app.use('/api', apiRateLimiter);

// Static files (for uploaded documents - in production, use cloud storage)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/documents', documentRoutes);


app.get('/api', (req, res) => {
  res.json({
    message: 'NotePilot API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      ai: '/api/ai',
      pdf: '/api/pdf',
      chat: '/api/chat',
      study: '/api/study'
    },
    documentation: 'https://github.com/your-repo/notepilot-backend'
  });
});

// Serve compiled React/Vite frontend static assets
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(frontendDistPath));

// SPA catch-all route so React Router routes work on page refresh
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

// Error handling
app.use(notFound);
app.use(errorHandler);

export default app;