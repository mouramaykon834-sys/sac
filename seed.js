const admin = require('firebase-admin');

// Inicializa usando variáveis de ambiente (dispensa arquivo de credencial)
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: 'omni-chat-seu-nome'
  });
}

const db = admin.firestore();

async function seed() {
  try {
    console.log('🔥 Iniciando seed do Firestore...');
    
    await db.collection('users').doc('placeholder').set({ temp: true, role: 'admin', email: 'admin@omnichat.com' });
    await db.collection('conversations').doc('placeholder').set({ temp: true });
    await db.collection('messages').doc('placeholder').set({ temp: true });
    await db.collection('customers').doc('placeholder').set({ temp: true });
    await db.collection('quickReplies').doc('placeholder').set({ temp: true });
    await db.collection('chatbotFlows').doc('placeholder').set({ temp: true });
    await db.collection('tags').doc('placeholder').set({ temp: true });
    await db.collection('ratings').doc('placeholder').set({ temp: true });
    await db.collection('auditLogs').doc('placeholder').set({ temp: true });
    
    await db.collection('systemSettings').doc('whatsapp').set({ status: 'disconnected', qrCode: '', phoneNumber: '' });
    await db.collection('systemSettings').doc('openai').set({ enabled: false, apiKey: '' });
    await db.collection('systemSettings').doc('geral').set({ welcomeMessage: 'Olá! Digite 1 para Suporte, 2 para Vendas...' });
    
    console.log('✅ Seed concluído com sucesso!');
  } catch (error) {
    console.error('❌ Erro no seed:', error.message);
  }
}

seed();
