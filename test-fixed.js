// test-fixed.js - VERSIÓN FINAL
const testFixedAPI = async () => {
    console.log('🧪 Probando API con modelos correctos...\n');
    
    const baseUrl = 'http://localhost:3000';
    
    try {
        // Test 1: Health Check
        console.log('1. Probando Health Check...');
        const healthResponse = await fetch(`${baseUrl}/health`);
        const healthData = await healthResponse.json();
        console.log('✅ Health Check:', healthData.status);
        console.log('   Modelo actual:', healthData.model.name);
        console.log('   Estado:', healthData.model.status);
        
        // Test 2: Verificar estado
        console.log('\n2. Verificando estado del modelo...');
        const verifyResponse = await fetch(`${baseUrl}/verify`);
        const verifyData = await verifyResponse.json();
        console.log('✅ Verify API:', verifyData.status);
        console.log('   Mensaje:', verifyData.message);
        
        // Test 3: Probar generación de contenido
        console.log('\n3. Probando generación de contenido...');
        const geminiResponse = await fetch(`${baseUrl}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: "Hola, ¿puedes explicarme brevemente sobre detección de incendios?",
                context: {
                    sensors: 5,
                    gasLevel: 300,
                    users: 2,
                    alerts: 1
                }
            })
        });
        
        const geminiData = await geminiResponse.json();
        console.log('✅ Response Status:', geminiResponse.status);
        console.log('   Éxito:', geminiData.success);
        
        if (geminiData.success) {
            console.log('   🎉 ¡FUNCIONA! Modelo:', geminiData.model);
            console.log('   Longitud respuesta:', geminiData.response.length);
            console.log('   Respuesta preview:', geminiData.response.substring(0, 200) + '...');
            console.log('   Contexto usado:', geminiData.contextUsed);
        } else {
            console.log('   Error:', geminiData.error);
            console.log('   Mensaje:', geminiData.message);
            
            // Intentar recargar el modelo si falla
            console.log('\n4. Intentando recargar modelo...');
            const reloadResponse = await fetch(`${baseUrl}/reload`, { method: 'POST' });
            const reloadData = await reloadResponse.json();
            console.log('   Recarga:', reloadData.success ? '✅' : '❌');
        }
        
        console.log('\n🎉 Pruebas completadas!');
        
    } catch (error) {
        console.error('❌ Error en las pruebas:', error.message);
    }
};

// Ejecutar pruebas
testFixedAPI();