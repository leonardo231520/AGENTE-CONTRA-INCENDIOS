// Rate limiting específico para Gemini
const rateLimit = require('express-rate-limit');

// Límite para endpoints de Gemini (gratuito: 15 RPM)
const geminiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 15, // 15 requests por minuto (límite gratuito)
  message: {
    error: 'Límite de tasa excedido',
    message: 'Máximo 15 solicitudes por minuto (Plan Gratuito)',
    retryAfter: 60
  },
  standardHeaders: true,
  keyGenerator: (req) => {
    return req.ip; // Limitar por IP
  }
});

module.exports = { geminiLimiter };