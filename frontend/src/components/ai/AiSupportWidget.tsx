import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Send, Mic, Volume2 } from 'lucide-react';
import { askAiSupport } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import { FR_EASE } from '../ui/MotionPrimitives';

interface Msg {
  id: number;
  role: 'user' | 'ai';
  text: string;
}

export function AiSupportWidget() {
  const { lang } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 1,
      role: 'ai',
      text: 'Hi! I am FUELRESQ AI Support. Ask about Fuel Assist, Roadside Help, or Safety.',
    },
  ]);

  const send = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', text: q }]);
    if (!textOverride) setInput('');
    setLoading(true);
    const res = await askAiSupport(q, lang);
    setLoading(false);
    setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'ai', text: res.reply }]);
  };

  const voiceLocale = lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';

  const speakLast = () => {
    const lastAi = [...messages].reverse().find((m) => m.role === 'ai');
    if (lastAi && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(lastAi.text);
      utter.lang = voiceLocale;
      window.speechSynthesis.speak(utter);
    }
  };

  const startVoice = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => { lang: string; onresult: (e: { results: { transcript: string }[][] }) => void; start: () => void };
      webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { transcript: string }[][] }) => void; start: () => void };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      void send('Voice input unavailable in this browser; please explain Fuel Assist.');
      return;
    }
    const rec = new Rec();
    rec.lang = voiceLocale;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) void send(transcript);
    };
    rec.start();
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Open AI Support"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-2xl fr-cta-gradient text-xs font-semibold text-white shadow-glow"
      >
        <Sparkles className="w-4 h-4" />
        AI Support
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: FR_EASE }}
            className="fixed bottom-20 right-5 z-50 w-[340px] max-w-[calc(100vw-2.5rem)] rounded-2xl fr-glass overflow-hidden flex flex-col max-h-[460px]"
          >
            <div className="p-3.5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-300" />
                <span className="text-xs font-bold text-white">FUELRESQ AI Support</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={speakLast}
                  aria-label="Read aloud"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close AI Support"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-electric-500 text-white'
                        : 'bg-white/10 text-slate-100 border border-white/10'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {loading && <p className="text-[11px] text-cyan-300">Thinking...</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="p-2.5 border-t border-white/10 flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={startVoice}
                aria-label="Voice input"
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-cyan-300"
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask in English or Hindi..."
                className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                aria-label="Send AI message"
                className="p-2 rounded-xl fr-cta-gradient text-white"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
