import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { api } from '../api/client';

export default function SellerChatPanel({ token, active = true }) {
  const [conversations, setConversations] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesContainerRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const data = await api('/chat/conversations', { token });
      setConversations(data);
      setSelectedCustomerId((current) => current && data.some((entry) => String(entry.customerId) === String(current))
        ? current
        : data.length ? String(data[0].customerId) : '');
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token]);

  const loadMessages = useCallback(async () => {
    if (!selectedCustomerId) {
      setMessages([]);
      return;
    }
    try {
      const query = new URLSearchParams({ customerId: selectedCustomerId });
      setMessages(await api(`/chat/messages?${query}`, { token }));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [selectedCustomerId, token]);

  useEffect(() => {
    if (!active) return undefined;
    loadConversations();
    const timer = window.setInterval(loadConversations, 5000);
    return () => window.clearInterval(timer);
  }, [active, loadConversations]);

  useEffect(() => {
    if (!active) return undefined;
    loadMessages();
    if (!selectedCustomerId) return undefined;
    const timer = window.setInterval(loadMessages, 4000);
    return () => window.clearInterval(timer);
  }, [active, loadMessages, selectedCustomerId]);

  useEffect(() => {
    if (active && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [active, messages]);

  async function sendMessage(event) {
    event.preventDefault();
    const message = text.trim();
    if (!message || !selectedCustomerId || loading) return;
    setLoading(true);
    setError('');
    try {
      await api('/chat/messages', {
        method: 'POST',
        token,
        body: { customerId: Number(selectedCustomerId), message }
      });
      setText('');
      await loadMessages();
      await loadConversations();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-3"><MessageCircle className="text-rose" /><div><h2 className="font-display text-2xl font-semibold text-cocoa">Chat Pelanggan</h2><p className="mt-1 text-xs text-cocoa/55">Pesan diperbarui otomatis setiap beberapa detik.</p></div></div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-5 grid min-h-[25rem] gap-4 md:grid-cols-[minmax(12rem,.7fr)_1.3fr]">
        <div className="space-y-2 overflow-y-auto rounded-xl bg-cream p-2">
          {conversations.map((conversation) => <button key={conversation.customerId} type="button" onClick={() => setSelectedCustomerId(String(conversation.customerId))} className={`w-full rounded-lg p-3 text-left ${String(conversation.customerId) === selectedCustomerId ? 'bg-white shadow-sm ring-1 ring-rose/20' : 'hover:bg-white/70'}`}>
            <span className="flex items-center justify-between gap-2"><strong className="truncate text-sm text-cocoa">{conversation.customerName}</strong>{Number(conversation.unreadCount) > 0 && <span className="rounded-full bg-rose px-2 py-0.5 text-xs font-bold text-white">{conversation.unreadCount}</span>}</span>
            <span className="mt-1 block truncate text-xs text-cocoa/55">{conversation.lastMessage}</span>
          </button>)}
          {!conversations.length && <p className="p-4 text-center text-sm text-cocoa/55">Belum ada chat pelanggan.</p>}
        </div>
        <div className="flex min-h-[25rem] flex-col overflow-hidden rounded-xl border border-cocoa/10">
          <div ref={messagesContainerRef} aria-live="polite" className="max-h-[34rem] min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#fffaf4] p-4">
            {messages.map((message) => {
              const own = message.senderRole === 'penjual';
              return <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${own ? 'bg-cocoa text-white' : 'bg-white text-cocoa shadow-sm'}`}>
                  <p className={`text-xs font-semibold ${own ? 'text-white/70' : 'text-rose'}`}>{message.senderName}</p>
                  <p className="whitespace-pre-wrap break-words text-sm">{message.message}</p>
                  <p className={`mt-1 text-right text-xs ${own ? 'text-white/60' : 'text-cocoa/40'}`}>{new Date(message.createdAt).toLocaleString('id-ID')}</p>
                </div>
              </div>;
            })}
            {!messages.length && selectedCustomerId && <p className="py-8 text-center text-sm text-cocoa/55">Memuat percakapan...</p>}
          </div>
          <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-cocoa/10 p-3">
            <input maxLength="2000" value={text} onChange={(event) => setText(event.target.value)} disabled={!selectedCustomerId} placeholder="Balas pesan pelanggan..." className="min-w-0 flex-1 rounded-full border border-cocoa/15 px-4 py-2.5 text-sm outline-none focus:border-rose disabled:bg-cream" />
            <button type="submit" disabled={!text.trim() || loading || !selectedCustomerId} aria-label="Kirim balasan" className="rounded-full bg-rose p-3 text-white disabled:opacity-40"><Send size={16} /></button>
          </form>
        </div>
      </div>
    </section>
  );
}
