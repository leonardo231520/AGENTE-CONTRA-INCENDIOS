const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const router = express.Router();

// Inicializar Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Modelo Gemini Pro (gratuito)
const model = genAI.getGenerativeModel({ 
  model: "gemini-pro",
  generationConfig: {
    temperature: 0.7,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 1024,
  }
});

// Endpoint para generación de texto
router.post('/generate', async (req, res) => {
  try {
    const { prompt, context } = req.body;

    if (!prompt) {
      return res.status(400).json({
        error: 'Prompt es requerido',
        example: { "prompt": "Hola, ¿cómo estás?" }
      });
    }

    console.log('📥 Received prompt:', prompt.substring(0, 100) + '...');

    // Crear prompt contextualizado para FireMonitor
    const fullPrompt = context ? `
Eres FireMonitor AI, un asistente especializado en seguridad contra incendios.

CONTEXTO DEL SISTEMA:
${JSON.stringify(context, null, 2)}

PREGUNTA DEL USUARIO: "${prompt}"

Responde de manera concisa y útil en español, enfocándote en seguridad contra incendios y los datos proporcionados.
    `.trim() : prompt;

    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    const text = response.text();

    console.log('✅ Response generated successfully');

    res.json({
      success: true,
      response: text,
      model: 'gemini-pro',
      timestamp: new Date().toISOString(),
      usage: {
        prompt_tokens: fullPrompt.length / 4, // Estimación
        completion_tokens: text.length / 4,
        total_tokens: (fullPrompt.length + text.length) / 4
      }
    });

  } catch (error) {
    console.error('❌ Gemini API Error:', error);
    
    // Manejo específico de errores de Gemini
    if (error.message.includes('API key')) {
      return res.status(401).json({
        error: 'API key inválida o no configurada',
        message: 'Verifica tu GEMINI_API_KEY en las variables de entorno'
      });
    }

    if (error.message.includes('quota')) {
      return res.status(429).json({
        error: 'Límite de cuota excedido',
        message: 'Has alcanzado el límite gratuito de Gemini. Intenta más tarde.'
      });
    }

    res.status(500).json({
      error: 'Error al generar respuesta',
      message: error.message
    });
  }
});

// Endpoint para chat conversacional
router.post('/chat', async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message) {
      return res.status(400).json({
        error: 'Message es requerido'
      });
    }

    // Crear historial de conversación
    const chat = model.startChat({
      history: history.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.content }]
      })),
      generationConfig: {
        maxOutputTokens: 1000,
      },
    });

    const result = await chat.sendMessage(message);
    const response = await result.response;
    const text = response.text();

    res.json({
      success: true,
      response: text,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Chat error:', error);
    res.status(500).json({
      error: 'Error en el chat',
      message: error.message
    });
  }
});

// Endpoint para verificar la API key
router.get('/verify', async (req, res) => {
  try {
    // Intentar una solicitud simple para verificar la API key
    const result = await model.generateContent("Responde con 'OK' si estás funcionando.");
    const response = await result.response;
    
    res.json({
      status: 'active',
      model: 'gemini-pro',
      message: 'API key válida y funcionando'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'API key inválida o error de conexión',
      error: error.message
    });
  }
});

module.exports = router;