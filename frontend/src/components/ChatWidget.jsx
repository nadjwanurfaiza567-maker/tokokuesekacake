import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ChatWidget() {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [storeId, setStoreId] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const messagesContainerRef = useRef(null);

  useEffect(() => {
    api('/stores')
      .then((stores) => { if (stores.length) setStoreId(String(stores[0].id)); })
      .catch((requestError) => setError(requestError.message));
  }, []);

  const loadMessages = useCallback(async () => {
    if (!storeId) return;
    try {
      const data = await api(`/chat/messages?storeId=${encodeURIComponent(storeId)}`, { token });
      setMessages(data);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [storeId, token]);

  useEffect(() => {
    if (!open || !storeId) return undefined;
    loadMessages();
    const timer = window.setInterval(loadMessages, 4000);
    return () => window.clearInterval(timer);
  }, [loadMessages, open, storeId]);

  useEffect(() => {
    if (open && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendMessage(event) {
    event.preventDefault();
    const message = text.trim();
    if (!message || !storeId || sending) return;
    setSending(true);
    setError('');
    try {
      await api('/chat/messages', { method: 'POST', token, body: { storeId: Number(storeId), message } });
      setText('');
      await loadMessages();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[1050]">
      {open && (
        <section role="dialog" aria-label="Chat Penjual" className="mb-3 flex h-[min(34rem,75vh)] w-[min(23rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-cocoa/10 bg-white shadow-2xl">
          <header className="flex items-center justify-between bg-cocoa px-4 py-3 text-white">
            <div><h2 className="font-semibold">Chat Penjual</h2><p className="text-xs text-white/65">Konsultasi langsung dengan Seka Cake</p></div>
            <button type="button" aria-label="Tutup chat" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-white/10"><X size={18} /></button>
          </header>
          <div ref={messagesContainerRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-[#fffaf4] p-4">
            {!messages.length && !error && <p className="mt-8 text-center text-sm text-cocoa/55">Belum ada pesan. Silakan mulai percakapan dengan penjual.</p>}
            {messages.map((message) => {
              const own = message.senderRole === 'pelanggan';
              return <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${own ? 'bg-rose text-white' : 'bg-white text-cocoa shadow-sm'}`}>
                  <p className={`text-xs font-semibold ${own ? 'text-white/75' : 'text-rose'}`}>{own ? 'Anda' : message.senderName}</p>
                  <p className="whitespace-pre-wrap break-words text-sm">{message.message}</p>
                  <p className={`mt-1 text-right text-xs ${own ? 'text-white/65' : 'text-cocoa/40'}`}>{new Date(message.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>;
            })}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p>}
          </div>
          <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-cocoa/10 p-3">
            <input maxLength="2000" value={text} onChange={(event) => setText(event.target.value)} placeholder="Tulis pesan..." className="min-w-0 flex-1 rounded-full border border-cocoa/15 px-4 py-2.5 text-sm outline-none focus:border-rose" />
            <button type="submit" disabled={!text.trim() || sending || !storeId} aria-label="Kirim pesan" className="rounded-full bg-rose p-3 text-white disabled:opacity-40"><Send size={16} /></button>
          </form>
        </section>
      )}
      <button type="button" onClick={() => setOpen((value) => !value)} className="ml-auto flex items-center gap-2 rounded-full bg-rose px-5 py-3 font-semibold text-white shadow-lg transition hover:bg-cocoa">
        {open ? <X size={18} /> : <MessageCircle size={18} />} {open ? 'Tutup chat' : 'Chat Penjual'}
      </button>
    </div>
  );
}
