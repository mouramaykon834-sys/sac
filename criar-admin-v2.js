const admin = require('firebase-admin');

// Verificar se o arquivo existe
const serviceAccount = require('./serviceAccountKey.json');

// Inicializar com a configuração correta
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id
  });
}

const auth = admin.auth();
const db = admin.firestore();

async function criarAdmin() {
  try {
    const email = 'admin@omnichat.com';
    const password = 'Admin123456';
    const displayName = 'Administrador';
    
    console.log('🔧 Criando usuário:', email);
    
    // Tentar criar usuário
    let userRecord;
    try {
      userRecord = await auth.createUser({
        email: email,
        password: password,
        displayName: displayName
      });
      console.log('✅ Usuário criado no Authentication:', userRecord.uid);
    } catch (error) {
      if (error.code === 'auth/email-already-exists') {
        console.log('⚠️ Usuário já existe, buscando...');
        userRecord = await auth.getUserByEmail(email);
        console.log('✅ Usuário encontrado:', userRecord.uid);
      } else {
        throw error;
      }
    }
    
    // Adicionar custom claim (role admin)
    await auth.setCustomUserClaims(userRecord.uid, { role: 'admin' });
    console.log('✅ Role "admin" atribuída');
    
    // Criar documento no Firestore
    await db.collection('users').doc(userRecord.uid).set({
      uid: userRecord.uid,
      email: email,
      displayName: displayName,
      role: 'admin',
      status: 'online',
      createdAt: new Date().toISOString()
    }, { merge: true });
    
    console.log('✅ Documento criado no Firestore');
    
    console.log('\n🎉 USUÁRIO ADMIN CRIADO COM SUCESSO!');
    console.log('📧 E-mail:', email);
    console.log('🔑 Senha:', password);
    
  } catch (error) {
    console.error('❌ Erro detalhado:', error.code, error.message);
  }
}

criarAdmin();
