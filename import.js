const { Firestore } = require('@google-cloud/firestore');

const db = new Firestore({
  projectId: 'omni-chat-seu-nome'
});

async function importData() {
  const data = require('./data.json');
  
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
  console.error('❌ Erro:', err.message);
});
