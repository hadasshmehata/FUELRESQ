import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, X, ShieldCheck } from 'lucide-react';
import { FR_EASE } from '../ui/MotionPrimitives';
import { sendChatMessageRpc } from '../../lib/db';
import { isSupabaseConfigured } from '../../lib/supabase';

interface ChatMsg {
  id: number;
  sender: 'customer' | 'partner';
  text: string;
  time: string;
}

export function ChatDrawer({
  open,
  partnerName,
  requestId = 'FRQ-DEMO-8421',
  onClose,
}: {
  open: boolean;
  partnerName: string;
  requestId?: string;
  onClose: () => void;
}) {
  const [input, setInput] = useState('');
  const [chatErr, setChatErr] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 1,
      sender: 'partner',
      text: 'Hi, this is your DEMO assigned partner. I am on the simulated route to your pin.',
      time: 'Now',
    },
  ]);

  const sendMsg = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setChatErr('');
    try {
      await sendChatMessageRpc(requestId, trimmed);
      const nextId = Date.now();
      setMessages((prev) => [
        ...prev,
        { id: nextId, sender: 'customer', text: trimmed, time: 'Just now' },
        ...(!isSupabaseConfigured
          ? [
              {
                id: nextId + 1,
                sender: 'partner' as const,
                text: '[DEMO AUTO-REPLY]: Message recorded locally. Connect Supabase Realtime for live two-way chat.',
                time: 'Just now',
              },
            ]
          : []),
      ]);
      setInput('');
    } catch (err) {
      setChatErr(err instanceof Error ? err.message : 'Failed to send message.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: FR_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#070D1F] border-l border-white/10 flex flex-col"
          >
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">{partnerName}</h3>
                <p className="text-[11px] text-cyan-300 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Privacy-protected simulated chat
                </p>
              </div>
              <button
                aria-label="Close chat"
                onClick={onClose}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.sender === 'customer' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      m.sender === 'customer'
                        ? 'bg-electric-500 text-white rounded-br-sm'
                        : 'bg-white/10 text-slate-100 rounded-bl-sm border border-white/10'
                    }`}
                  >
                    {m.text}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1">{m.time}</span>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMsg();
              }}
              className="p-3 border-t border-white/10 space-y-2"
            >
              {chatErr && <p className="text-[11px] text-rose-400">{chatErr}</p>}
              <div className="flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="p-2.5 rounded-xl fr-cta-gradient text-white"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
