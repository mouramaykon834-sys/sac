const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const admin = require('firebase-admin');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Inicializar Firebase Admin
const serviceAccount = require('../serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'omni-chat-seu-nome'
});

const db = admin.firestore();

// ⚡ Configuração como DISPOSITIVO ADICIONAL
// Isso é o mesmo que "Vincular dispositivo" no WhatsApp Business
const client = new Client({
  authStrategy: new LocalAuth({
    clientId: 'whatsapp-linked-device', // persistência da sessão
    dataPath: './.wwebjs_auth'
  }),
  puppeteer: {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--single-process',
      '--disable-gpu'
    ]
  }
});

// QR Code para vincular como dispositivo adicional
client.on('qr', (qr) => {
  console.log('\n========================================');
  console.log('📱 ESCANEIE ESTE QR CODE COM O WHATSAPP BUSINESS DO SEU CELULAR');
  console.log('========================================\n');
  console.log('Passos:');
  console.log('1. Abra o WhatsApp Business no seu celular');
  console.log('2. Toque em ⋮ (três pontos) > Dispositivos vinculados');
  console.log('3. Toque em "Vincular um dispositivo"');
  console.log('4. Escaneie o QR Code abaixo\n');
  qrcode.generate(qr, { small: false });
  console.log('\n========================================\n');
  
  // Salvar QR Code no Firestore
  db.collection('systemSettings').doc('whatsapp').set({
    qrCode: qr,
    status: 'awaiting_qr',
    phoneNumber: '',
    updatedAt: new Date().toISOString()
  }, { merge: true });
});

// Dispositivo vinculado com sucesso!
client.on('ready', async () => {
  console.log('\n✅ DISPOSITIVO VINCULADO COM SUCESSO!');
  console.log('✅ Agora o OmniChat está como um dispositivo adicional do seu WhatsApp Business\n');
  
  const info = client.info;
  console.log(`📞 Número conectado: ${info.wid.user}`);
  console.log(`📱 Nome do dispositivo: ${info.pushname}`);
  console.log(`🖥️ Plataforma: ${info.platform}\n`);
  
  await db.collection('systemSettings').doc('whatsapp').set({
    status: 'connected',
    phoneNumber: info.wid.user,
    deviceName: 'OmniChat Multiagent',
    qrCode: '',
    connectedAt: new Date().toISOString()
  }, { merge: true });
  
  console.log('📡 Servidor pronto para receber mensagens!');
});

// Mensagem recebida (cliente falando com o número da empresa)
client.on('message', async (message) => {
  console.log(`\n📩 Nova mensagem de: ${message.from}`);
  console.log(`💬 Conteúdo: ${message.body?.substring(0, 100) || '[mídia]'}`);
  
  const phone = message.from.replace('@c.us', '');
  const customerName = message._data.notifyName || message._data.pushName || phone;
  
  // 1. Buscar ou criar cliente
  let customerQuery = await db.collection('customers').where('phone', '==', phone).get();
  let customerId;
  
  if (customerQuery.empty) {
    const newCustomer = await db.collection('customers').add({
      phone: phone,
      name: customerName,
      firstContactAt: new Date().toISOString(),
      lastInteractionAt: new Date().toISOString()
    });
    customerId = newCustomer.id;
    console.log(`👤 Novo cliente criado: ${customerName} (${phone})`);
  } else {
    customerId = customerQuery.docs[0].id;
    await db.collection('customers').doc(customerId).update({
      lastInteractionAt: new Date().toISOString()
    });
  }
  
  // 2. Buscar conversa ativa
  let conversationQuery = await db.collection('conversations')
    .where('customerPhone', '==', phone)
    .where('status', 'in', ['waiting', 'active'])
    .get();
  
  let conversationId;
  
  if (conversationQuery.empty) {
    const newConversation = await db.collection('conversations').add({
      customerId: customerId,
      customerName: customerName,
      customerPhone: phone,
      lastMessage: message.body || '[arquivo]',
      lastMessageAt: new Date().toISOString(),
      status: 'waiting',  // aguardando operador assumir
      assignedTo: null,
      unreadCount: 1,
      channel: 'whatsapp',
      createdAt: new Date().toISOString()
    });
    conversationId = newConversation.id;
    console.log(`💬 Nova conversa criada: ${conversationId} (aguardando operador)`);
  } else {
    conversationId = conversationQuery.docs[0].id;
    await db.collection('conversations').doc(conversationId).update({
      lastMessage: message.body || '[arquivo]',
      lastMessageAt: new Date().toISOString(),
      unreadCount: admin.firestore.FieldValue.increment(1)
    });
    console.log(`💬 Mensagem adicionada à conversa existente: ${conversationId}`);
  }
  
  // 3. Salvar mensagem
  await db.collection('messages').add({
    conversationId: conversationId,
    senderType: 'customer',
    senderId: phone,
    senderName: customerName,
    content: message.body || '[arquivo]',
    type: message.type === 'text' ? 'text' : 'media',
    timestamp: new Date().toISOString(),
    status: 'received'
  });
  
  console.log(`✅ Mensagem salva no Firestore\n`);
});

// API para enviar mensagem (operador respondendo)
app.post('/api/send', async (req, res) => {
  const { to, message } = req.body;
  
  try {
    const chatId = `${to}@c.us`;
    await client.sendMessage(chatId, message);
    console.log(`📤 Mensagem enviada para ${to}: ${message.substring(0, 50)}`);
    
    // Salvar mensagem do operador
    const conversationQuery = await db.collection('conversations')
      .where('customerPhone', '==', to)
      .where('status', 'in', ['waiting', 'active'])
      .get();
    
    if (!conversationQuery.empty) {
      await db.collection('messages').add({
        conversationId: conversationQuery.docs[0].id,
        senderType: 'operator',
        content: message,
        type: 'text',
        timestamp: new Date().toISOString(),
        status: 'sent'
      });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Erro ao enviar:', error);
    res.status(500).json({ error: error.message });
  }
});

// Status da conexão
app.get('/api/status', (req, res) => {
  res.json({
    connected: client.info ? true : false,
    phoneNumber: client.info?.wid.user || null,
    deviceName: 'OmniChat Multiagent',
    platform: client.info?.platform || null,
    mode: 'Linked Device (Multiagent)'
  });
});

// API para listar conversas ativas
app.get('/api/conversations', async (req, res) => {
  try {
    const snapshot = await db.collection('conversations')
      .where('status', 'in', ['waiting', 'active'])
      .orderBy('lastMessageAt', 'desc')
      .get();
    
    const conversations = [];
    snapshot.forEach(doc => {
      conversations.push({ id: doc.id, ...doc.data() });
    });
    res.json(conversations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n🚀 OmniChat WhatsApp Multiagent rodando na porta ${PORT}`);
  console.log(`📍 Status: http://localhost:${PORT}/api/status`);
  console.log(`📍 Enviar mensagem: POST http://localhost:${PORT}/api/send`);
  console.log(`\n⚡ IMPORTANTE: Este serviço conecta como DISPOSITIVO ADICIONAL`);
  console.log(`⚡ Todos os operadores vêem as conversas em tempo real no dashboard\n`);
});

client.initialize();
