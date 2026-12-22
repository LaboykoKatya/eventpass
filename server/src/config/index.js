import 'dotenv/config';

// Єдине місце, де читаються змінні оточення.
// Якщо змінна не задана, використовується безпечне для розробки значення.
const config = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/eventpass',
  jwtSecret: process.env.JWT_SECRET || 'dev-jwt-secret',
  jwtExpiresIn: '7d',
  qrSecret: process.env.QR_SECRET || 'dev-qr-secret',
  holdMinutes: Number(process.env.HOLD_MINUTES) || 10,
  maxSeatsPerOrder: 6,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  aiAllowSamples: process.env.AI_ALLOW_SAMPLES === 'true',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  isProduction: process.env.NODE_ENV === 'production',
};

export default config;
