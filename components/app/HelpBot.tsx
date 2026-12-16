'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, MessageCircle, RotateCcw, Send, X } from 'lucide-react';
import { NEW_CTX, respond, START_CHIPS, WHATSAPP, type BotCtx, type BotLink } from '@/lib/help-bot';
import { IMAGES } from '@/lib/images';
import RemoteImg from '@/components/ui/RemoteImg';

type Msg = { from: 'bot' | 'user'; text: string; at: number; links?: BotLink[]; chips?: string[] };
const KEY = 'promise-helpbot-v2';
const time = (t: number) => new Date(t).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });

export default function HelpBot({ name, defaultOpen = false }: { name?: string; defaultOpen?: boolean }) {
  const first = (name || '').trim().split(/\s+/)[0];
  const welcome = useCallback((): Msg[] => [{ from: 'bot', at: Date.now(), text: `Hi${first ? ' ' + first : ''}! I'm your Promise helper. Ask me about your wallet, orders or services, or just tell me what went wrong.`, chips: START_CHIPS }], [first]);
  const [open, setOpen] = useState(defaultOpen);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [seen, setSeen] = useState(true);
  const [msgs, setMsgs] = useState<Msg[]>(welcome);
  const ctx = useRef<BotCtx>(NEW_CTX);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore this tab's conversation (it clears when the tab closes; nothing is sent anywhere).
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); if (Array.isArray(s.msgs) && s.msgs.length) { setMsgs(s.msgs); ctx.current = s.ctx || NEW_CTX; } }
      setSeen(sessionStorage.getItem(KEY + ':seen') === '1');
    } catch { /* storage unavailable: fine */ }
  }, []);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify({ msgs: msgs.slice(-40), ctx: ctx.current })); } catch { /* ignore */ } }, [msgs]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, typing, open]);
  useEffect(() => { if (open) { setSeen(true); try { sessionStorage.setItem(KEY + ':seen', '1'); } catch { /* ignore */ } setTimeout(() => input.current?.focus(), 120); } }, [open]);
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function send(raw: string) {
    const q = raw.trim(); if (!q || typing) return;
    const { reply, ctx: next } = respond(q, ctx.current);
    ctx.current = next;
    setMsgs(m => [...m.map(x => ({ ...x, chips: undefined })), { from: 'user', text: q, at: Date.now() }]);
    setText(''); setTyping(true);
    // A short, length-aware pause feels natural and lets the person see their own message first.
    timer.current = setTimeout(() => { setMsgs(m => [...m, { from: 'bot', at: Date.now(), text: reply.text, links: reply.links, chips: reply.chips }]); setTyping(false); }, 350 + Math.min(750, reply.text.length * 3));
  }

  function reset() { if (timer.current) clearTimeout(timer.current); setTyping(false); ctx.current = NEW_CTX; setMsgs(welcome()); }

  return (
    <div className="print:hidden">
      {open && (
        <div role="dialog" aria-label="Help chat" className="bot-pop glass-strong fixed inset-x-2 bottom-40 z-50 flex h-[70vh] max-h-[600px] flex-col overflow-hidden rounded-[28px] sm:inset-x-auto sm:right-6 sm:w-[24rem] lg:bottom-40">
          {/* header: photo + gradient, with a frosted avatar */}
          <div className="relative shrink-0 overflow-hidden bg-gradient-to-r from-[#0757d5] to-[#0b1730] text-white">
            <RemoteImg src={IMAGES.support} className="absolute inset-0 h-full w-full object-cover opacity-40" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0757d5]/85 via-[#0b1730]/70 to-[#0b1730]/55" />
            <div className="relative flex items-center gap-3 px-4 py-3.5">
              <span className="relative grid h-10 w-10 place-items-center rounded-full border border-white/40 bg-white/20 backdrop-blur"><Headphones size={19} /><i className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0b1730] bg-emerald-400" /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-black leading-tight">Promise Helper</p><p className="text-[11px] text-blue-100">Online · instant answers, 24/7</p></div>
              <button onClick={reset} aria-label="Start a new chat" title="New chat" className="rounded-lg p-1.5 hover:bg-white/15"><RotateCcw size={16} /></button>
              <button onClick={() => setOpen(false)} aria-label="Close chat" className="rounded-lg p-1.5 hover:bg-white/15"><X size={18} /></button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-gradient-to-b from-white/30 to-blue-50/30 p-3" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={'bot-msg flex flex-col ' + (m.from === 'user' ? 'items-end' : 'items-start')}>
                <div className={'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ' + (m.from === 'user' ? 'rounded-br-md bg-gradient-to-br from-[#0757d5] to-[#0a3f9e] text-white shadow-lg shadow-blue-600/25' : 'rounded-bl-md border border-white/80 bg-white/75 text-slate-800 shadow-sm backdrop-blur-md')}>
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  {m.links && <div className="mt-2.5 flex flex-col gap-1.5">{m.links.map(l => l.external
                    ? <a key={l.label + l.href} href={l.href} target="_blank" rel="noreferrer" className="rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-3 py-2 text-xs font-bold text-emerald-700 backdrop-blur transition hover:bg-emerald-100">{l.label} →</a>
                    : <Link key={l.label + l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-xl border border-blue-200/70 bg-blue-50/80 px-3 py-2 text-xs font-bold text-[#0757d5] backdrop-blur transition hover:bg-blue-100">{l.label} →</Link>)}</div>}
                </div>
                <span className="mt-0.5 px-1 text-[10px] text-slate-400">{time(m.at)}</span>
                {m.chips && i === msgs.length - 1 && <div className="mt-1.5 flex flex-wrap gap-1.5">{m.chips.map(c => <button key={c} onClick={() => send(c)} className="rounded-full border border-white/80 bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur transition hover:border-[#0757d5] hover:text-[#0757d5]">{c}</button>)}</div>}
              </div>))}
            {typing && <div className="bot-msg flex"><div className="rounded-2xl rounded-bl-md border border-white/80 bg-white/75 px-4 py-3 shadow-sm backdrop-blur-md"><span className="inline-flex gap-1" aria-label="Typing"><i className="h-2 w-2 animate-bounce rounded-full bg-slate-400" /><i className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:.15s]" /><i className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:.3s]" /></span></div></div>}
            <div ref={end} />
          </div>

          <form onSubmit={e => { e.preventDefault(); send(text); }} className="flex items-center gap-2 border-t border-white/60 bg-white/50 p-2.5 backdrop-blur-xl">
            <input ref={input} value={text} onChange={e => setText(e.target.value)} maxLength={500} placeholder="Type your question…" aria-label="Your question" autoComplete="off" className="min-w-0 flex-1 rounded-xl border border-white/80 bg-white/80 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#0757d5] focus:ring-2 focus:ring-[#0757d5]/20" />
            <button aria-label="Send" className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#0757d5] to-[#0a3f9e] text-white shadow-md shadow-blue-600/30 transition active:scale-95 disabled:opacity-50" disabled={!text.trim() || typing}><Send size={17} /></button>
          </form>
          <a href={WHATSAPP} target="_blank" rel="noreferrer" className="border-t border-white/60 bg-emerald-50/70 py-2 text-center text-xs font-bold text-emerald-700 backdrop-blur-xl hover:bg-emerald-100/80">Prefer a person? Chat on WhatsApp</a>
        </div>)}

      <button onClick={() => setOpen(o => !o)} aria-label={open ? 'Close help chat' : 'Open help chat'} className="fixed bottom-24 right-4 z-50 grid h-14 w-14 place-items-center rounded-full border border-white/60 bg-gradient-to-br from-[#2f7bff] to-[#0757d5] text-white shadow-xl shadow-blue-600/40 ring-4 ring-white/50 backdrop-blur transition hover:scale-105 sm:right-6 lg:bottom-24">
        {!open && !seen && <i className="bot-ping absolute inset-0 rounded-full bg-[#0757d5]/50" />}
        {!open && !seen && <i className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-red-500" />}
        <span className="relative">{open ? <X size={24} /> : <MessageCircle size={26} />}</span>
      </button>
    </div>
  );
}
