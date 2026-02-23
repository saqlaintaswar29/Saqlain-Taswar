import { useState, useEffect, useRef, useContext } from 'react';
import { useParams } from 'react-router-dom';
import { AuthContext } from '../AuthContext';

const Chat = ({ friendId }: { friendId: string }) => {
  const { user } = useContext(AuthContext);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const ws = useRef<WebSocket | null>(null);

  const fetchMessages = async () => {
    try {
      const response = await fetch(`/api/messages/${friendId}`);
      const data = await response.json();
      setMessages(data);
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  useEffect(() => {
    fetchMessages();

    const wsUrl = `ws://${window.location.host}`;
    ws.current = new WebSocket(wsUrl);

    ws.current.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (
        (message.receiverId === parseInt(friendId || '0') && message.senderId === user?.id) ||
        (message.senderId === parseInt(friendId || '0') && message.receiverId === user?.id)
      ) {
        // Only add if it's relevant to this chat
        setMessages((prevMessages) => {
            // Avoid duplicates if we already added it optimistically
            if (prevMessages.find(m => m.id === message.id)) return prevMessages;
            return [...prevMessages, message];
        });
      }
    };

    return () => {
      ws.current?.close();
    };
  }, [friendId, user]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user) return;

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiverId: friendId, content: newMessage }),
      });
      const data = await response.json();
      if (response.ok) {
        const messageToSend = {
          id: data.messageId,
          sender_id: user.id,
          receiverId: parseInt(friendId),
          senderId: user.id,
          content: newMessage,
          created_at: new Date().toISOString(),
        };
        ws.current?.send(JSON.stringify(messageToSend));
        setMessages((prevMessages) => [...prevMessages, messageToSend]);
        setNewMessage('');
      }
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  return (
    <div>
      <div className="bg-white p-4 rounded-lg shadow h-96 overflow-y-auto mb-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`mb-2 ${msg.sender_id === user?.id ? 'text-right' : ''}`}>
            <div className={`inline-block p-2 rounded-lg ${msg.sender_id === user?.id ? 'bg-amber-200' : 'bg-gray-200'}`}>
              <p>{msg.content}</p>
              <p className="text-xs text-gray-500">{new Date(msg.created_at).toLocaleTimeString()}</p>
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={handleSendMessage} className="flex">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type a message..."
          className="w-full p-2 border rounded-l-lg"
        />
        <button type="submit" className="bg-amber-500 text-white px-4 rounded-r-lg hover:bg-amber-600">Send</button>
      </form>
    </div>
  );
}

const Plans = ({ friendId }: { friendId: string }) => {
  const [plans, setPlans] = useState<any[]>([]);
  const [newPlan, setNewPlan] = useState('');

  const fetchPlans = async () => {
    try {
      const response = await fetch(`/api/plans/${friendId}`);
      const data = await response.json();
      setPlans(data);
    } catch (error) {
      console.error('Error fetching plans:', error);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, [friendId]);

  const handleAddPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendId, title: newPlan }),
      });
      setNewPlan('');
      fetchPlans();
    } catch (error) {
      console.error('Error adding plan:', error);
    }
  };

  const handleCompletePlan = async (planId: number) => {
    try {
      await fetch(`/api/plans/${planId}/complete`, { method: 'PUT' });
      fetchPlans();
    } catch (error) {
      console.error('Error completing plan:', error);
    }
  };

  return (
    <div>
      <form onSubmit={handleAddPlan} className="flex mb-4">
        <input
          type="text"
          value={newPlan}
          onChange={(e) => setNewPlan(e.target.value)}
          placeholder="New plan..."
          className="w-full p-2 border rounded-l-lg"
        />
        <button type="submit" className="bg-amber-500 text-white px-4 rounded-r-lg hover:bg-amber-600">Add</button>
      </form>
      <div>
        {plans.map((plan) => (
          <div key={plan.id} className={`flex justify-between items-center p-2 rounded ${plan.is_completed ? 'bg-green-100' : ''}`}>
            <p className={plan.is_completed ? 'line-through' : ''}>{plan.title}</p>
            {!plan.is_completed && <button onClick={() => handleCompletePlan(plan.id)} className="text-xs bg-gray-200 px-2 py-1 rounded">Complete</button>}
          </div>
        ))}
      </div>
    </div>
  );
};

const Jar = ({ friendId }: { friendId: string }) => {
  const [jar, setJar] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [type, setType] = useState<'lent' | 'returned'>('lent');
  const [capacity, setCapacity] = useState('1000');

  const fetchJar = async () => {
    try {
      const response = await fetch(`/api/jars/${friendId}`);
      const data = await response.json();
      setJar(data);
    } catch (error) {
      console.error('Error fetching jar:', error);
    }
  };

  useEffect(() => {
    fetchJar();
  }, [friendId]);

  const handleCreateJar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/jars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendId, capacity: parseFloat(capacity) }),
      });
      fetchJar();
    } catch (error) {
      console.error('Error creating jar:', error);
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch(`/api/jars/${jar.id}/transaction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parseFloat(amount), type, note }),
      });
      setAmount('');
      setNote('');
      fetchJar();
    } catch (error) {
      console.error('Error making transaction:', error);
    }
  };

  if (!jar) return (
    <div className="text-center p-4">
      <p className="mb-4 text-gray-600">No jar exists for this friendship yet.</p>
      <form onSubmit={handleCreateJar} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Jar Capacity ($)</label>
          <input
            type="number"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            className="mt-1 block w-full p-2 border rounded-md"
          />
        </div>
        <button type="submit" className="w-full bg-amber-500 text-white py-2 rounded-md hover:bg-amber-600">
          Create Jar
        </button>
      </form>
    </div>
  );

  return (
    <div>
      <div className="text-center mb-4">
        <p className="text-lg">Balance</p>
        <p className="text-3xl font-bold">${jar.current_balance.toFixed(2)}</p>
        <p className="text-sm text-gray-500">/ ${jar.capacity.toFixed(2)}</p>
      </div>
      <form onSubmit={handleTransaction} className="mb-4">
        <div className="flex mb-2">
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" className="w-full p-2 border rounded-l-lg" />
          <select value={type} onChange={(e) => setType(e.target.value as any)} className="p-2 border-t border-b">
            <option value="lent">I Lent</option>
            <option value="returned">Got Back</option>
          </select>
          <button type="submit" className="bg-amber-500 text-white px-4 rounded-r-lg">Save</button>
        </div>
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="w-full p-2 border rounded-lg" />
      </form>
      <div className="max-h-48 overflow-y-auto">
        <h3 className="font-bold mb-2">History</h3>
        {jar.transactions.map((tx: any, index: number) => (
          <div key={index} className="flex justify-between items-center text-sm mb-1 border-b pb-1">
            <div>
              <p className="font-medium">{tx.note || (tx.type === 'lent' ? 'Lent' : 'Returned')}</p>
              <p className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleDateString()}</p>
            </div>
            <p className={tx.type === 'lent' ? 'text-red-500' : 'text-green-500'}>
              {tx.type === 'lent' ? '-' : '+'}${tx.amount.toFixed(2)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function FriendSpace() {
  const { friendId } = useParams<{ friendId: string }>();
  const [activeTab, setActiveTab] = useState('chat');
  const [isJarOpen, setIsJarOpen] = useState(false);

  return (
    <div className="relative">
      <div className="flex border-b mb-4">
        <button onClick={() => setActiveTab('chat')} className={`px-4 py-2 ${activeTab === 'chat' ? 'border-b-2 border-amber-500 font-bold' : ''}`}>Chat</button>
        <button onClick={() => setActiveTab('plans')} className={`px-4 py-2 ${activeTab === 'plans' ? 'border-b-2 border-amber-500 font-bold' : ''}`}>Plans</button>
      </div>

      {activeTab === 'chat' && <Chat friendId={friendId!} />}
      {activeTab === 'plans' && <Plans friendId={friendId!} />}

      <button onClick={() => setIsJarOpen(true)} className="fixed bottom-8 right-8 bg-amber-500 text-white w-16 h-16 rounded-full shadow-lg flex items-center justify-center text-3xl hover:scale-110 transition-transform">🫙</button>

      {isJarOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-md">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h2 className="text-2xl font-bold text-amber-600">🫙 Shared Jar</h2>
              <button onClick={() => setIsJarOpen(false)} className="text-2xl text-gray-400 hover:text-gray-600">&times;</button>
            </div>
            <Jar friendId={friendId!} />
          </div>
        </div>
      )}
    </div>
  );
}
