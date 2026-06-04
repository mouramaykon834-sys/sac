'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { db, auth } from '@/lib/firebase';
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, addDoc } from 'firebase/firestore';

interface Conversation {
  id: string;
  customerName: string;
  customerPhone: string;
  lastMessage: string;
  lastMessageAt: string;
  status: 'waiting' | 'active' | 'closed';
  assignedTo: string | null;
  unreadCount: number;
}

interface ChatContextType {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  setActiveConversation: (conv: Conversation | null) => void;
  messages: any[];
  sendMessage: (text: string) => Promise<void>;
  assignConversation: (convId: string) => Promise<void>;
  closeConversation: (convId: string, rating?: number) => Promise<void>;
}

const ChatContext = createContext<ChatContextType>({} as any);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<any[]>([]);

  // Listar conversas em tempo real
  useEffect(() => {
    const q = query(
      collection(db, 'conversations'),
      orderBy('lastMessageAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const convs: Conversation[] = [];
      snapshot.forEach((doc) => {
        convs.push({ id: doc.id, ...doc.data() } as Conversation);
      });
      setConversations(convs);
    });
    
    return unsubscribe;
  }, []);

  // Buscar mensagens da conversa ativa
  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }
    
    const q = query(
      collection(db, 'messages'),
      where('conversationId', '==', activeConversation.id),
      orderBy('timestamp', 'asc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs: any[] = [];
      snapshot.forEach((doc) => {
        msgs.push({ id: doc.id, ...doc.data() });
      });
      setMessages(msgs);
      
      // Marcar como lidas
      if (activeConversation.unreadCount > 0 && activeConversation.assignedTo === auth.currentUser?.uid) {
        updateDoc(doc(db, 'conversations', activeConversation.id), {
          unreadCount: 0
        });
      }
    });
    
    return unsubscribe;
  }, [activeConversation]);

  const assignConversation = async (convId: string) => {
    await updateDoc(doc(db, 'conversations', convId), {
      assignedTo: auth.currentUser?.uid,
      status: 'active'
    });
  };

  const sendMessage = async (text: string) => {
    if (!activeConversation) return;
    
    await addDoc(collection(db, 'messages'), {
      conversationId: activeConversation.id,
      senderType: 'operator',
      senderId: auth.currentUser?.uid,
      content: text,
      type: 'text',
      timestamp: new Date().toISOString()
    });
    
    await updateDoc(doc(db, 'conversations', activeConversation.id), {
      lastMessage: text,
      lastMessageAt: new Date().toISOString()
    });
  };

  const closeConversation = async (convId: string, rating?: number) => {
    await updateDoc(doc(db, 'conversations', convId), {
      status: 'closed',
      rating: rating || null,
      closedAt: new Date().toISOString()
    });
    
    if (activeConversation?.id === convId) {
      setActiveConversation(null);
    }
  };

  return (
    <ChatContext.Provider value={{
      conversations,
      activeConversation,
      setActiveConversation,
      messages,
      sendMessage,
      assignConversation,
      closeConversation
    }}>
      {children}
    </ChatContext.Provider>
  );
}

export const useChat = () => useContext(ChatContext);
