import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { STORE_COMING_SOON } from '../data/seedCatalog';
import { submitSupportInquiry } from '../lib/firestoreService';
import { Lang } from '../types/store';

interface ChatNowWidgetProps {
  lang: Lang;
  userUid: string | null;
  userName: string | null;
  userEmail: string | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const TELEGRAM_BOT_URL = 'https://t.me/AstroMtra_bot';

export const ChatNowWidget: React.FC<ChatNowWidgetProps> = ({
  lang,
  userUid,
  userName,
  userEmail,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}) => {
  const isAs = lang === 'as';
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) {
      onOpenChange(next);
    } else {
      setInternalOpen(next);
    }
  };
  const [tab, setTab] = useState<'assistant' | 'inquiry'>('assistant');

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: STORE_COMING_SOON
        ? isAs
          ? 'নমস্কাৰ! মই ব্লুমুন ক্ৰিষ্টেল হিলিং ষ্ট’ৰৰ সহায়ক। বৰ্তমান আমাৰ সকলো সামগ্ৰী প্ৰস্তুত কৰি থকা হৈছে (শীঘ্ৰে আহি আছে · Coming Soon) — স্ফটিক, ৰত্ন, ৰুদ্ৰাক্ষ বা অনুসন্ধানৰ বাবে যিকোনো প্ৰশ্ন সুধিব পাৰে।'
          : 'Welcome to Bluemoon Crystal Healing Store! Our products are currently being prepared (Coming Soon). Ask anything about our upcoming natural crystals, gemstones, Rudraksha, or inquiries.'
        : isAs
        ? 'নমস্কাৰ! মই ব্লুমুন ক্ৰিষ্টেল হিলিং ষ্ট’ৰৰ সহায়ক। স্ফটিক, ৰত্ন, ৰুদ্ৰাক্ষ, দাম, ডেলিভাৰী বা UPI পেমেণ্ট সম্পৰ্কে যিকোনো প্ৰশ্ন সুধিব পাৰে।'
        : 'Welcome to Bluemoon Crystal Healing Store! Ask anything about our natural crystals, gemstones, Rudraksha, prices, shipping, or UPI payment.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  // Customer -> Owner Telegram / Support Inquiry form
  const [inqName, setInqName] = useState(userName || '');
  const [inqPhone, setInqPhone] = useState('');
  const [inqEmail, setInqEmail] = useState(userEmail || '');
  const [inqMessage, setInqMessage] = useState('');
  const [inqSending, setInqSending] = useState(false);
  const [inqSent, setInqSent] = useState(false);
  const [inqError, setInqError] = useState('');

  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (userName && !inqName) setInqName(userName);
    if (userEmail && !inqEmail) setInqEmail(userEmail);
  }, [userName, userEmail, inqName, inqEmail]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const quickPrompts = STORE_COMING_SOON
    ? isAs
      ? [
          'আগন্তুক স্ফটিকসমূহ কি কি? (Coming Soon)',
          'সামগ্ৰীসমূহ কেতিয়া উপলব্ধ হ’ব?',
          'অসমত ডেলিভাৰী সেৱা থাকিবনে?',
          'ৰুদ্ৰাক্ষ আৰু মালাৰ তথ্য দিয়ক',
        ]
      : [
          'Show upcoming crystals (Coming Soon)',
          'When will items be available to order?',
          'Will Assam & India shipping be available?',
          'Tell me about Rudraksha & Malas',
        ]
    : isAs
    ? [
        'সকলো স্ফটিক আৰু দাম জনাওক',
        'UPI পেমেণ্ট কেনেকৈ কৰিম?',
        'অসমত ডেলিভাৰী চাৰ্জ কিমান?',
        'ৰুদ্ৰাক্ষ আৰু মালা কি কি আছে?',
      ]
    : [
        'Show available crystals & prices',
        'How do I pay via UPI QR?',
        'Shipping charges for Assam & India',
        'Tell me about Rudraksha & Malas',
      ];

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    setChatError('');
    if (!textOverride) setInput('');

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          messages: nextHistory
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json()) as { reply?: string; message?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.message || data.error || 'Assistant is currently unavailable.');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
        },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : isAs
          ? 'সহায়কৰ সৈতে সংযোগ কৰিব পৰা নগ’ল।'
          : 'Could not reach assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInqError('');
    if (!inqName.trim() || !inqMessage.trim()) return;
    const emailToUse = inqEmail.trim() || 'customer@bluemoonck.com';
    setInqSending(true);
    try {
      await submitSupportInquiry({
        id: `inq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ...(userUid ? { userId: userUid } : {}),
        name: inqName.trim(),
        email: emailToUse,
        ...(inqPhone.trim() ? { phone: inqPhone.trim() } : {}),
        subject: 'Live Chat Inquiry',
        message: inqMessage.trim(),
        status: 'open',
      });

      await fetch('/api/telegram/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'chat_inquiry',
          name: inqName.trim(),
          phone: inqPhone.trim(),
          email: inqEmail.trim(),
          subject: 'Website Chat Now Inquiry',
          message: inqMessage.trim(),
        }),
      }).catch(() => {});

      setInqSent(true);
      setInqMessage('');
    } catch (err) {
      setInqError(
        err instanceof Error
          ? err.message
          : isAs
          ? 'বাৰ্তা পঠিয়াব পৰা নগ’ল।'
          : 'Failed to submit inquiry.'
      );
    } finally {
      setInqSending(false);
    }
  };

  return (
    <div className="no-print">
      {/* Floating Chat Now Trigger */}
      {!open && !hideTrigger && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isAs ? 'Chat Now খোলক' : 'Open Chat Now'}
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-xl bg-[#0B1936] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg border border-[#D4AF37]/50 hover:bg-[#132954] transition-transform active:scale-[0.98]"
        >
          <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
          <span className="whitespace-nowrap">
            {isAs ? 'এতিয়াই কথা পাতক · Chat Now' : 'Chat Now'}
          </span>
        </button>
      )}

      {/* Slide-up Chat Drawer */}
      {open && (
        <section
          aria-label={isAs ? 'গ্ৰাহক সহায় চেট' : 'Customer Support Chat'}
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[390px] max-h-[82vh] flex flex-col rounded-2xl bg-white border border-[#DCE4F0] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#0B1936] text-white px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {isAs ? 'ব্লুমুন গ্ৰাহক সহায়ক' : 'Bluemoon Store Assistant'}
              </div>
              <div className="text-[11px] text-[#D4AF37] truncate">
                Telegram: @AstroMtra_bot · {isAs ? 'তাৎক্ষণিক উত্তৰ' : 'Instant Support'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={isAs ? 'বন্ধ কৰক' : 'Close chat'}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1.5 bg-[#EEF3FA] border-b border-[#DCE4F0]">
            <button
              type="button"
              onClick={() => setTab('assistant')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors ${
                tab === 'assistant'
                  ? 'bg-white text-[#0B1936] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B1936]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B88933]" />
              <span>{isAs ? 'প্ৰশ্ন সোধক' : 'Ask Assistant'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('inquiry');
                setInqSent(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors ${
                tab === 'inquiry'
                  ? 'bg-white text-[#0B1936] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B1936]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-[#B88933]" />
              <span>{isAs ? 'মালিকলৈ বাৰ্তা' : 'Message Owner'}</span>
            </button>
          </div>

          {tab === 'assistant' ? (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F9FC] min-h-[240px] max-h-[46vh]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[#0B1936] text-white'
                          : 'bg-white text-[#0B1936] border border-[#DCE4F0]'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="rounded-xl px-3.5 py-2 text-xs bg-white border border-[#DCE4F0] text-slate-500">
                      {isAs ? 'উত্তৰ লিখি থকা হৈছে...' : 'Typing reply...'}
                    </div>
                  </div>
                )}
                {chatError && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                    {chatError}
                  </div>
                )}
                <div ref={listEndRef} />
              </div>

              {/* Quick Suggestions */}
              <div className="px-3 py-2 bg-white border-t border-[#DCE4F0] flex gap-1.5 overflow-x-auto">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    disabled={loading}
                    onClick={() => sendMessage(qp)}
                    className="shrink-0 rounded-lg border border-[#DCE4F0] bg-[#F7F9FC] px-2.5 py-1 text-[11px] font-medium text-[#0B1936] hover:bg-[#EEF3FA] whitespace-nowrap"
                  >
                    {qp}
                  </button>
                ))}
              </div>

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="p-3 bg-white border-t border-[#DCE4F0] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    isAs ? 'আপোনাৰ প্ৰশ্ন লিখক...' : 'Type your question...'
                  }
                  className="flex-1 rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs focus:outline-none focus:border-[#0B1936]"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label={isAs ? 'পঠিয়াওক' : 'Send'}
                  className="inline-flex items-center justify-center rounded-lg bg-[#0B1936] px-3 py-2 text-white hover:bg-[#132954] disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 bg-[#F7F9FC]">
              {inqSent ? (
                <div className="py-8 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" />
                  <p className="text-xs font-medium text-[#0B1936] leading-relaxed">
                    {isAs
                      ? 'আপোনাৰ বাৰ্তা সংৰক্ষিত হৈছে আৰু টেলিগ্ৰাম বটৰ জৰিয়তে আমাৰ দললৈ পঠিওৱা হৈছে।'
                      : 'Your message has been saved and forwarded to our team via Telegram.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setInqSent(false)}
                    className="rounded-lg border border-[#DCE4F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0B1936]"
                  >
                    {isAs ? 'আন এটা বাৰ্তা পঠিয়াওক' : 'Send Another'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="space-y-3 text-xs">
                  <p className="text-slate-600 leading-relaxed">
                    {isAs
                      ? 'আপোনাৰ নাম, ফোন আৰু প্ৰশ্ন পঠিয়াওক — আমি টেলিগ্ৰাম বট (@AstroMtra_bot) আৰু ডেশ্বব’ৰ্ডত তৎক্ষণাৎ গম পাম।'
                      : 'Leave your details and question — we receive it immediately via Telegram (@AstroMtra_bot) and our support desk.'}
                  </p>
                  <input
                    type="text"
                    required
                    value={inqName}
                    onChange={(e) => setInqName(e.target.value)}
                    placeholder={isAs ? 'আপোনাৰ নাম *' : 'Your Name *'}
                    className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2"
                  />
                  <input
                    type="tel"
                    value={inqPhone}
                    onChange={(e) => setInqPhone(e.target.value)}
                    placeholder={isAs ? 'মোবাইল / WhatsApp নম্বৰ' : 'Phone / WhatsApp Number'}
                    className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 font-mono-num"
                  />
                  <input
                    type="email"
                    value={inqEmail}
                    onChange={(e) => setInqEmail(e.target.value)}
                    placeholder={isAs ? 'ইমেইল (বৈকল্পিক)' : 'Email (Optional)'}
                    className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2"
                  />
                  <textarea
                    required
                    rows={3}
                    value={inqMessage}
                    onChange={(e) => setInqMessage(e.target.value)}
                    placeholder={isAs ? 'আপোনাৰ বাৰ্তা বা প্ৰশ্ন *' : 'Your message or question *'}
                    className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2"
                  />
                  {inqError && (
                    <div className="rounded-lg bg-rose-50 border border-rose-200 p-2 text-rose-700">
                      {inqError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={inqSending}
                    className="w-full rounded-lg bg-[#0B1936] py-2.5 font-semibold text-white hover:bg-[#132954] disabled:opacity-50"
                  >
                    {inqSending
                      ? isAs
                        ? 'পঠিওৱা হৈছে...'
                        : 'Sending...'
                      : isAs
                      ? 'টেলিগ্ৰাম / সমৰ্থনলৈ পঠিয়াওক'
                      : 'Send to Telegram & Support'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Direct Telegram Bot Link Footer */}
          <div className="px-4 py-2.5 bg-white border-t border-[#DCE4F0] flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 truncate">
              {isAs ? 'টেলিগ্ৰামত পোনপটীয়া বট:' : 'Direct Telegram Bot:'}
            </span>
            <a
              href={TELEGRAM_BOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#EEF3FA] px-2.5 py-1 text-[11px] font-semibold text-[#0B1936] hover:bg-[#DCE4F0] whitespace-nowrap shrink-0"
            >
              <span>@AstroMtra_bot</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </section>
      )}
    </div>
  );
};
