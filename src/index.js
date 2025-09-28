const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const PORT = process.env.PORT || 3000;

// Configurar Gemini con tu API Key
const genAI = new GoogleGenerativeAI('AIzaSyB379zQ-IGuleliot6pjKaLBCbh0v1Gw0I');

// MODELOS DISPONIBLES CON TU API KEY (los que detectamos)
const AVAILABLE_MODELS = [
    'models/gemini-2.5-flash',      // Más rápido, ideal para tu caso
    'models/gemini-2.0-flash',      // Alternativa rápida
    'models/gemini-2.0-flash-001',  // Versión específica
    'models/gemini-2.5-pro',        // Más potente pero más lento
    'gemini-pro'                    // Por si acaso
];

// Función para encontrar el modelo correcto
const getAvailableModel = async () => {
    for (const modelName of AVAILABLE_MODELS) {
        try {
            console.log(`🔍 Probando modelo: ${modelName}`);
            
            const model = genAI.getGenerativeModel({ 
                model: modelName,
                generationConfig: {
                    temperature: 0.7,
                    topK: 40,
                    topP: 0.95,
                    maxOutputTokens: 1024,
                }
            });
            
            // Probar el modelo con una solicitud simple y rápida
            const result = await model.generateContent("Responde con 'OK'");
            const response = await result.response;
            const text = response.text();
            
            console.log(`✅ Modelo funcionando: ${modelName}`);
            return { model, name: modelName };
        } catch (error) {
            console.log(`❌ Modelo no disponible: ${modelName} - ${error.message}`);
        }
    }
    throw new Error('No se pudo inicializar ningún modelo');
};

// Middleware de seguridad
app.use(helmet());
app.use(cors({
    origin: ['*'],
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 15,
    message: {
        error: 'Límite de tasa alcanzado',
        message: 'Máximo 15 solicitudes por minuto'
    }
});

app.use(limiter);
app.use(express.json({ limit: '1mb' }));

// Variable global para el modelo
let generativeModel = null;
let currentModelName = 'none';

// Inicializar el modelo al iniciar el servidor
const initializeModel = async () => {
    try {
        console.log('🚀 Inicializando modelo Gemini...');
        const modelInfo = await getAvailableModel();
        generativeModel = modelInfo.model;
        currentModelName = modelInfo.name;
        console.log(`✅ Modelo inicializado: ${currentModelName}`);
        return true;
    } catch (error) {
        console.error('❌ Error inicializando modelo:', error.message);
        generativeModel = null;
        currentModelName = 'none';
        return false;
    }
};

// Endpoint principal MEJORADO
app.post('/api/generate', async (req, res) => {
    try {
        const { message, context = {} } = req.body;

        if (!message || message.trim() === '') {
            return res.status(400).json({
                success: false,
                error: 'El mensaje es requerido',
                example: { "message": "Hola, ¿cómo están los sensores?" }
            });
        }

        console.log('📥 Mensaje recibido:', message.substring(0, 100) + '...');

        // Verificar y reinicializar el modelo si es necesario
        if (!generativeModel) {
            const initialized = await initializeModel();
            if (!initialized) {
                return res.status(503).json({
                    success: false,
                    error: 'Servicio de IA no disponible',
                    message: 'No se pudo conectar con Gemini. Intenta más tarde.'
                });
            }
        }

        // Crear prompt optimizado para FireMonitor
        const fireMonitorPrompt = `Eres FireMonitor AI, especialista en seguridad contra incendios.

CONTEXTO:
- Sensores: ${context.sensors || 0}
- Usuarios: ${context.users || 0} 
- Alertas: ${context.alerts || 0}
- Gas: ${context.gasLevel || 0}ppm
- Llama: ${context.flameDetection || 0}

Responde en español de manera concisa y útil. Enfócate en prevención de incendios.

PREGUNTA: "${message}"

RESPUESTA:`.trim();

        console.log('🤖 Enviando a Gemini...');
        
        const result = await generativeModel.generateContent(fireMonitorPrompt);
        const response = await result.response;
        const text = response.text();

        console.log('✅ Respuesta generada exitosamente');

        res.json({
            success: true,
            response: text,
            model: currentModelName,
            timestamp: new Date().toISOString(),
            contextUsed: {
                sensors: context.sensors || 0,
                users: context.users || 0,
                alerts: context.alerts || 0,
                gasLevel: context.gasLevel || 0
            }
        });

    } catch (error) {
        console.error('❌ Error con Gemini:', error.message);
        
        // Reinicializar el modelo en caso de error
        generativeModel = null;

        if (error.message.includes('QUOTA_EXCEEDED')) {
            return res.status(429).json({
                success: false,
                error: 'Límite de cuota excedido',
                message: 'Límite gratuito alcanzado. Espera 1 minuto.'
            });
        }

        if (error.message.includes('API_KEY') || error.message.includes('401')) {
            return res.status(401).json({
                success: false,
                error: 'API Key inválida',
                message: 'Verifica tu API Key de Google AI Studio'
            });
        }

        res.status(500).json({
            success: false,
            error: 'Error procesando la solicitud',
            message: error.message
        });
    }
});

// Endpoint de salud MEJORADO
app.get('/health', async (req, res) => {
    const modelStatus = generativeModel ? 'active' : 'inactive';
    
    res.json({
        status: 'OK',
        service: 'FireMonitor Gemini API',
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        model: {
            status: modelStatus,
            name: currentModelName,
            available: AVAILABLE_MODELS.slice(0, 3) // Mostrar solo 3
        },
        limits: '15 requests/minute'
    });
});

// Endpoint SIMPLIFICADO para verificar
app.get('/verify', async (req, res) => {
    try {
        if (generativeModel) {
            res.json({
                status: 'active',
                message: 'Modelo cargado y funcionando',
                currentModel: currentModelName
            });
        } else {
            res.json({
                status: 'inactive',
                message: 'Modelo no inicializado'
            });
        }
    } catch (error) {
        res.status(500).json({
            status: 'error',
            message: error.message
        });
    }
});

// Endpoint para forzar reinicialización
app.post('/reload', async (req, res) => {
    try {
        generativeModel = null;
        const success = await initializeModel();
        
        res.json({
            success: success,
            message: success ? 'Modelo reinicializado' : 'Error reinicializando',
            model: currentModelName
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Endpoint raíz
app.get('/', (req, res) => {
    res.json({
        message: '🔥 FireMonitor Gemini API - FUNCIONANDO',
        endpoints: {
            health: '/health',
            generate: '/api/generate (POST)',
            verify: '/verify',
            reload: '/reload (POST)'
        },
        project: 'agente-incendios',
        currentModel: currentModelName,
        status: generativeModel ? 'active' : 'inactive'
    });
});

// Inicializar y iniciar servidor
const startServer = async () => {
    console.log('🚀 Iniciando FireMonitor Gemini API...');
    console.log('🔑 Proyecto: agente-incendios');
    console.log('🔍 Modelos a probar:', AVAILABLE_MODELS.slice(0, 3));
    
    await initializeModel();
    
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`📡 Servidor ejecutándose en puerto ${PORT}`);
        console.log(`✅ Health check: http://localhost:${PORT}/health`);
        console.log(`🤖 Modelo actual: ${currentModelName}`);
        console.log(`🎯 Listo para recibir requests!`);
    });
};

startServer().catch(error => {
    console.error('❌ Error iniciando servidor:', error);
    process.exit(1);
});