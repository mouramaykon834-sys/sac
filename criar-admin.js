const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'omni-chat-seu-nome'
});

const auth = admin.auth();
const db = admin.firestore();

async function criarAdmin() {
  try {
    const email = 'admin@omnichat.com';
    const password = 'Admin123456';
    const displayName = 'Administrador';
    
    // Criar usuário no Authentication
    const userRecord = await auth.createUser({
      email: email,
      password: password,
      displayName: displayName
    });
    
    console.log('✅ Usuário criado no Authentication:', userRecord.uid);
    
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
    });
    
    console.log('✅ Documento criado no Firestore');
    
    console.log('\n🎉 USUÁRIO ADMIN CRIADO COM SUCESSO!');
    console.log('📧 E-mail:', email);
    console.log('🔑 Senha:', password);
    
  } catch (error) {
    if (error.code === 'auth/email-already-exists') {
      console.log('⚠️ Usuário já existe. Tentando buscar...');
      
      const user = await auth.getUserByEmail('admin@omnichat.com');
      await auth.setCustomUserClaims(user.uid, { role: 'admin' });
      
      await db.collection('users').doc(user.uid).set({
        uid: user.uid,
        email: 'admin@omnichat.com',
        displayName: 'Administrador',
        role: 'admin',
        status: 'online',
        updatedAt: new Date().toISOString()
      }, { merge: true });
      
      console.log('✅ Role admin atribuída ao usuário existente');
    } else {
      console.error('❌ Erro:', error.message);
    }
  }
}

criarAdmin();
