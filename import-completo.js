const admin = require('firebase-admin');

const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'omni-chat-seu-nome'
});

const db = admin.firestore();

const data = {
  users: {
    placeholder: { temp: true, role: 'admin', email: 'admin@omnichat.com' }
  },
  conversations: {
    placeholder: { temp: true }
  },
  messages: {
    placeholder: { temp: true }
  },
  customers: {
    placeholder: { temp: true }
  },
  quickReplies: {
    placeholder: { temp: true }
  },
  chatbotFlows: {
    placeholder: { temp: true }
  },
  tags: {
    placeholder: { temp: true }
  },
  ratings: {
    placeholder: { temp: true }
  },
  auditLogs: {
    placeholder: { temp: true }
  },
  systemSettings: {
    whatsapp: { status: 'disconnected', qrCode: '', phoneNumber: '' },
    openai: { enabled: false, apiKey: '' },
    geral: { welcomeMessage: 'Olá! Digite 1 para Suporte, 2 para Vendas...' }
  }
};

async function importData() {
  console.log('🔥 Iniciando importação...\n');
  
  for (const [collection, docs] of Object.entries(data)) {
    for (const [docId, content] of Object.entries(docs)) {
      await db.collection(collection).doc(docId).set(content);
      console.log(`✅ ${collection}/${docId}`);
    }
  }
  
  console.log('\n🎉 Todas as coleções foram criadas com sucesso!');
}

importData().catch(err => {
  console.error('❌ Erro:', err);
});
