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

// Configuração do WhatsApp Client com todas as opções para Codespace
const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: './.wwebjs_auth'
  }),
  puppeteer: {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--disable-gpu',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-breakpad',
      '--disable-crash-reporter',
      '--disable-logging',
      '--log-level=3'
    ]
  }
});

// Gerar QR Code
client.on('qr', (qr) => {
  console.log('📱 Escaneie o QR Code abaixo com o WhatsApp:');
  qrcode.generate(qr, { small: true });
  
  db.collection('systemSettings').doc('whatsapp').update({
    qrCode: qr,
    status: 'awaiting_qr'
  }).catch(() => {
    db.collection('systemSettings').doc('whatsapp').set({
      qrCode: qr,
      status: 'awaiting_qr',
      phoneNumber: ''
    });
  });
});

// Cliente pronto
client.on('ready', async () => {
  console.log('✅ WhatsApp conectado com sucesso!');
  const info = client.info;
  
  await db.collection('systemSettings').doc('whatsapp').set({
    status: 'connected',
    phoneNumber: info.wid.user,
    qrCode: '',
    connectedAt: new Date().toISOString()
  }, { merge: true });
  
  console.log(`📞 Número conectado: ${info.wid.user}`);
});

// Cliente autenticado
client.on('authenticated', () => {
  console.log('🔐 Cliente autenticado!');
});

// Cliente desconectado
client.on('disconnected', (reason) => {
  console.log('⚠️ WhatsApp desconectado:', reason);
  db.collection('systemSettings').doc('whatsapp').update({
    status: 'disconnected',
    lastDisconnect: new Date().toISOString()
  });
});

// Receber mensagem
client.on('message', async (message) => {
  console.log(`📩 Mensagem de ${message.from}: ${message.body.substring(0, 50)}`);
  
  const phone = message.from.replace('@c.us', '');
  
  let customerQuery = await db.collection('customers').where('phone', '==', phone).get();
  let customerId;
  let customerName = message._data.notifyName || message._data.pushName || phone;
  
  if (customerQuery.empty) {
    const newCustomer = await db.collection('customers').add({
      phone: phone,
      name: customerName,
      createdAt: new Date().toISOString(),
      lastInteractionAt: new Date().toISOString()
    });
    customerId = newCustomer.id;
    console.log(`✅ Novo cliente: ${customerName} (${phone})`);
  } else {
    customerId = customerQuery.docs[0].id;
    await db.collection('customers').doc(customerId).update({
      lastInteractionAt: new Date().toISOString()
    });
  }
  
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
      lastMessage: message.body,
      lastMessageAt: new Date().toISOString(),
      status: 'waiting',
      assignedTo: null,
      unreadCount: 1,
      createdAt: new Date().toISOString()
    });
    conversationId = newConversation.id;
    console.log(`💬 Nova conversa criada: ${conversationId}`);
  } else {
    conversationId = conversationQuery.docs[0].id;
    await db.collection('conversations').doc(conversationId).update({
      lastMessage: message.body,
      lastMessageAt: new Date().toISOString(),
      unreadCount: admin.firestore.FieldValue.increment(1)
    });
  }
  
  await db.collection('messages').add({
    conversationId: conversationId,
    senderType: 'customer',
    senderId: phone,
    content: message.body,
    type: 'text',
    timestamp: new Date().toISOString(),
    status: 'received'
  });
  
  console.log(`💾 Mensagem salva no Firestore`);
});

// API para enviar mensagem
app.post('/api/send', async (req, res) => {
  const { to, message } = req.body;
  
  try {
    const chatId = `${to}@c.us`;
    await client.sendMessage(chatId, message);
    console.log(`📤 Mensagem enviada para ${to}: ${message.substring(0, 50)}`);
    res.json({ success: true });
  } catch (error) {
    console.error('Erro ao enviar:', error);
    res.status(500).json({ error: error.message });
  }
});

// API para verificar status
app.get('/api/status', (req, res) => {
  res.json({
    connected: client.info ? true : false,
    phoneNumber: client.info?.wid.user || null,
    ready: client.info ? true : false
  });
});

// API para desconectar
app.post('/api/logout', async (req, res) => {
  try {
    await client.logout();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Servidor WhatsApp rodando na porta ${PORT}`);
  console.log(`📍 API de envio: POST http://localhost:${PORT}/api/send`);
  console.log(`📍 Status: GET http://localhost:${PORT}/api/status`);
});

client.initialize();
