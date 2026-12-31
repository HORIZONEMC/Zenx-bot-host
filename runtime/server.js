import express from 'express';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.ZENX_RUNTIME_KEY;
const ALLOWED_ORIGINS = new Set([
  'https://zenx-bot-host.web.app',
  'https://zenx-bot-host.firebaseapp.com'
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/', (_req, res) => res.json({
  service: 'ZENX Bot Host Runtime',
  status: 'online',
  mode: 'control-plane-prototype'
}));

app.get('/health', (_req, res) => res.json({
  ok: true,
  service: 'zenx-runtime'
}));

app.get('/api/capabilities', (_req, res) => res.json({
  runtime: 'online',
  projectFiles: 'stored-in-firestore',
  nodeExecution: false,
  pythonExecution: false,
  startStop: false,
  liveLogs: false,
  reason: 'Secure isolated runner is not deployed yet'
}));

app.get('/api/status', (req, res) => {
  if (!API_KEY || req.get('authorization') !== `Bearer ${API_KEY}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.json({
    runtime: 'ready',
    botExecution: 'disabled_pending_isolated_runner'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ZENX runtime listening on ${PORT}`);
});
