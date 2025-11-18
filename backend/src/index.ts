import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import ierRoutes from './routes/ierRoutes';
import repairRequestRoutes from './routes/repairRequestRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import maintenanceRoutes from './routes/maintenanceRoutes';
import auditLogRoutes from './routes/auditLogRoutes';
import userRoutes from './routes/userRoutes';
import taskRoutes from './routes/taskRoutes';
import { getErrorMessage } from './utils/errors';
// Import models
import RepairRequest from './models/RepairRequest';
import inventoryRoutes from './routes/inventoryRoutes';
import devRoutes from './routes/devRoutes'

const app = express();
const port = Number(process.env.PORT) || 5000;
const enableDevRoutes = process.env.ENABLE_DEV_ROUTES === 'true';

// Middleware
app.use(cors());
// Increase body size limits to support base64 PDF uploads and larger payloads
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Static serving for uploaded files
const uploadsDir = path.resolve(__dirname, '..', 'uploads');
try { if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true }); } catch {}
app.use('/uploads', express.static(uploadsDir));

// Root endpoint
app.get('/', (req, res) => {
  res.json({ message: 'Medical Task Management API is running' });
});

// Routes
app.use('/api/ier', ierRoutes);
app.use('/api/repair', repairRequestRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/inventory', inventoryRoutes);
// Equipment routes
import equipmentRoutes from './routes/equipmentRoutes';
app.use('/api/equipment', equipmentRoutes);

if (process.env.NODE_ENV !== 'production' && enableDevRoutes) {
  app.use('/api/dev', devRoutes);
}

// Test MongoDB endpoint
app.post('/api/test', async (req, res) => {
  try {
    const TestModel = mongoose.model('Test', new mongoose.Schema({ 
      message: String,
      timestamp: { type: Date, default: Date.now }
    }));
    
    const testData = new TestModel({ message: 'Test data' });
    await testData.save();
    
    const allTests = await TestModel.find();
    res.json({ 
      success: true,
      message: 'Test data created',
      testData: allTests
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      message: 'Failed to create test data',
      error: getErrorMessage(error) 
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  const mongoStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({ 
    status: 'ok',
    mongodb: mongoStatus,
    timestamp: new Date().toISOString()
  });
});

// Connect to MongoDB
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medical-task-management';

mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    // Ensure RepairRequest collection indexes align with schema and drop stale ones
    (async () => {
      try {
        await RepairRequest.syncIndexes();
        const indexes = await RepairRequest.collection.indexes();
        const hasIdIndex = indexes.some((idx: any) => idx.name === 'id_1');
        if (hasIdIndex) {
          await RepairRequest.collection.dropIndex('id_1');
          console.log('Removed stale index id_1 from repairrequests');
        }
      } catch (idxErr) {
        console.warn('Index synchronization warning for RepairRequest:', idxErr);
      }
    })();
    
    // Only start the server after successfully connecting to MongoDB
    app.listen(port, '0.0.0.0', () => {
      console.log(`Server is running on port ${port}`);
      console.log(`Try accessing:`);
      console.log(`- http://localhost:${port}`);
      console.log(`- http://localhost:${port}/health`);
      console.log(`- POST http://localhost:${port}/api/test (to test MongoDB)`);
      if (process.env.NODE_ENV !== 'production' && enableDevRoutes) {
        console.log(`- POST http://localhost:${port}/api/dev/seed/minimal (dev seed endpoint; set ENABLE_DEV_ROUTES=true to enable)`);
      }
    });
  })
  .catch((error) => {
    console.error('MongoDB connection error:', error);
    process.exit(1); // Exit if MongoDB connection fails
  });

// Routes (duplicate registrations removed)
app.use('/api/repair-requests', repairRequestRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ 
    status: 'error',
    message: 'Something broke!',
    error: process.env.NODE_ENV === 'development' ? getErrorMessage(err) : undefined
  });
});