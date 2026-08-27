require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const vehicleRoutes = require('./routes/vehicles');
const driverRoutes = require('./routes/drivers');
const usageRoutes = require('./routes/usages');
const maintenanceRoutes = require('./routes/maintenance');
const fineRoutes = require('./routes/fines');
const reportRoutes = require('./routes/reports');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, cb) {
    // Allow same-origin/non-browser requests (no Origin header) and anything in the list.
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error('Origem não permitida pelo CORS: ' + origin));
  },
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));

app.get('/health', (req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/usages', usageRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/fines', fineRoutes);
app.use('/api/reports', reportRoutes);

// Centralized error handler — keeps route handlers free of repetitive try/catch noise
// and avoids leaking stack traces to the client.
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ error: err.publicMessage || 'Erro interno do servidor.' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Central da Frota API rodando na porta ${PORT}`);
});
