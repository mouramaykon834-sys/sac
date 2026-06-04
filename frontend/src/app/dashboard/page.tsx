'use client';

import { useEffect, useState } from 'react';
import { auth } from '@/lib/firebase';
import { useRouter } from 'next/navigation';
import { ChatProvider, useChat } from '@/contexts/ChatContext';
import { Menu, LogOut, MessageCircle, Users, Settings, Send, CheckCircle, XCircle, Star } from 'lucide-react';

function ChatPanel() {
  const { conversations, activeConversation, setActiveConversation, messages, sendMessage, assignConversation, closeConversation } = useChat();
  const [inputText, setInputText] = useState('');
  const [showRating, setShowRating] = useState(false);
  const [selectedRating, setSelectedRating] = useState(0);
  const user = auth.currentUser;

  const handleSend = async () => {
    if (!inputText.trim()) return;
    await sendMessage(inputText);
    setInputText('');
  };

  const handleAssign = async () => {
    if (activeConversation && activeConversation.status === 'waiting') {
      await assignConversation(activeConversation.id);
    }
  };

  const handleClose = () => {
    setShowRating(true);
  };

  const handleRate = async (rating: number) => {
    if (activeConversation) {
      await closeConversation(activeConversation.id, rating);
      setShowRating(false);
      setSelectedRating(0);
    }
  };

  return (
    <div className="flex h-screen bg-gray-100 dark:bg-gray-900">
      {/* Sidebar */}
      <aside className="w-64 bg-white dark:bg-gray-800 shadow-lg flex flex-col">
        <div className="p-4 border-b dark:border-gray-700">
          <h2 className="font-bold text-lg text-gray-800 dark:text-white">OmniChat</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">{user?.email}</p>
        </div>
        
        <nav className="flex-1">
          <a href="/dashboard" className="flex items-center px-4 py-3 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700">
            <MessageCircle className="w-5 h-5" />
            <span className="ml-3">Conversas</span>
          </a>
          <a href="#" className="flex items-center px-4 py-3 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700">
            <Users className="w-5 h-5" />
            <span className="ml-3">Clientes</span>
          </a>
        </nav>
        
        <button
          onClick={() => auth.signOut()}
          className="flex items-center px-4 py-3 m-4 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
        >
          <LogOut className="w-5 h-5" />
          <span className="ml-3">Sair</span>
        </button>
      </aside>
      
      {/* Lista de Conversas */}
      <div className="w-80 bg-white dark:bg-gray-800 border-r dark:border-gray-700 flex flex-col">
        <div className="p-4 border-b dark:border-gray-700">
          <h3 className="font-semibold text-gray-800 dark:text-white">Conversas</h3>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => setActiveConversation(conv)}
              className={`p-4 border-b dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 ${
                activeConversation?.id === conv.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
              }`}
            >
              <div className="flex justify-between">
                <span className="font-medium text-gray-800 dark:text-white">
                  {conv.customerName || conv.customerPhone}
                </span>
                {conv.status === 'waiting' && (
                  <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">Aguardando</span>
                )}
                {conv.status === 'active' && conv.assignedTo === user?.uid && (
                  <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">Atendendo</span>
                )}
                {conv.unreadCount > 0 && conv.assignedTo !== user?.uid && (
                  <span className="text-xs bg-red-500 text-white px-2 py-1 rounded-full">{conv.unreadCount}</span>
                )}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 truncate mt-1">{conv.lastMessage}</p>
            </div>
          ))}
        </div>
      </div>
      
      {/* Área do Chat */}
      <div className="flex-1 flex flex-col">
        {activeConversation ? (
          <>
            {/* Header */}
            <div className="bg-white dark:bg-gray-800 p-4 border-b dark:border-gray-700 flex justify-between items-center">
              <div>
                <h3 className="font-semibold text-gray-800 dark:text-white">
                  {activeConversation.customerName || activeConversation.customerPhone}
                </h3>
                <p className="text-sm text-gray-500">{activeConversation.customerPhone}</p>
              </div>
              <div className="flex gap-2">
                {activeConversation.status === 'waiting' && (
                  <button
                    onClick={handleAssign}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                  >
                    Assumir Atendimento
                  </button>
                )}
                {activeConversation.status === 'active' && activeConversation.assignedTo === user?.uid && (
                  <button
                    onClick={handleClose}
                    className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                  >
                    Encerrar Atendimento
                  </button>
                )}
              </div>
            </div>
            
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.senderType === 'operator' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] p-3 rounded-lg ${
                      msg.senderType === 'operator'
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white'
                    }`}
                  >
                    <p>{msg.content}</p>
                    <span className="text-xs opacity-70 mt-1 block">
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            
            {/* Input */}
            <div className="bg-white dark:bg-gray-800 p-4 border-t dark:border-gray-700">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Digite sua mensagem..."
                  className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  disabled={activeConversation.status !== 'active' || activeConversation.assignedTo !== user?.uid}
                />
                <button
                  onClick={handleSend}
                  disabled={activeConversation.status !== 'active' || activeConversation.assignedTo !== user?.uid}
                  className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageCircle className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-500">Selecione uma conversa para começar</p>
            </div>
          </div>
        )}
      </div>
      
      {/* Modal de Avaliação */}
      {showRating && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">Avalie o atendimento</h3>
            <div className="flex justify-center gap-2 mb-6">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => handleRate(star)}
                  className="text-3xl focus:outline-none"
                >
                  <Star className={`w-8 h-8 ${star <= selectedRating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowRating(false)}
              className="w-full px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        router.push('/');
      }
    });
    return () => unsubscribe();
  }, [router]);

  return (
    <ChatProvider>
      <ChatPanel />
    </ChatProvider>
  );
}
