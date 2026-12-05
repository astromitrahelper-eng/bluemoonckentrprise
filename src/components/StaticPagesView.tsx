import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle, Send, ShieldCheck } from 'lucide-react';
import { translations } from '../i18n/translations';
import { submitSupportInquiry } from '../lib/firestoreService';
import { Lang, StoreSettings } from '../types/store';

export const AboutView: React.FC<{ lang: Lang; settings: StoreSettings }> = ({
  lang,
  settings,
}) => {
  const t = translations[lang];
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-4 border-b border-[#DCE4F0] pb-8">
        <div className="text-xs font-semibold text-[#B88933]">{t.parentCompany}</div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0B1936]">
          {t.brandFull}
        </h1>
        <p className="text-base text-slate-700 leading-relaxed">
          {lang === 'as' ? settings.aboutAs : settings.aboutEn}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-3">
          <h2 className="text-lg font-semibold text-[#0B1936]">
            {lang === 'as' ? 'স্বচ্ছতা আৰু মানদণ্ড' : 'Material Transparency'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {lang === 'as'
              ? 'আমাৰ প্ৰতিটো স্ফটিক, ৰত্ন আৰু ৰুদ্ৰাক্ষত সঠিক ওজন, আকাৰ, উপাদান আৰু প্ৰকৃত মজুতৰ তথ্য প্ৰদৰ্শন কৰা হয়। প্ৰমাণপত্ৰ কেৱল য’ত উপলব্ধ তাতেই উল্লেখ কৰা হয়।'
              : 'Every listing states verified weight, dimensions, mineral material, and live stock availability. Certification is noted strictly where an official certificate is issued.'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-3">
          <h2 className="text-lg font-semibold text-[#0B1936]">{t.product.disclaimerTitle}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{t.product.disclaimerBody}</p>
        </div>
      </div>
    </div>
  );
};

export const ContactView: React.FC<{
  lang: Lang;
  settings: StoreSettings;
  userUid: string | null;
}> = ({ lang, settings, userUid }) => {
  const t = translations[lang];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const whatsappDigits = (settings.whatsappNumber || '').replace(/\D/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await submitSupportInquiry({
        id: `inq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ...(userUid ? { userId: userUid } : {}),
        name: name.trim(),
        email: email.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        subject: subject.trim(),
        message: message.trim(),
        status: 'open',
      });
      await fetch('/api/telegram/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'contact_inquiry',
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      }).catch(() => {});
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-6">
        <h1 className="font-display text-4xl font-semibold text-[#0B1936]">{t.contact.title}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">{t.contact.subtitle}</p>

        <div className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-4 text-sm">
          {settings.supportEmail && (
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#B88933] mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-[#0B1936]">Email</div>
                <div className="text-slate-600">{settings.supportEmail}</div>
              </div>
            </div>
          )}
          {settings.businessAddress && (
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#B88933] mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-[#0B1936]">{t.parentCompany}</div>
                <div className="text-slate-600">{settings.businessAddress}</div>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <a
              href="https://t.me/AstroMtra_bot"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1936] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#132954]"
            >
              <Send className="w-4 h-4 text-[#D4AF37]" />
              <span>
                {lang === 'as'
                  ? 'টেলিগ্ৰাম বটত কথা পাতক (@AstroMtra_bot)'
                  : 'Chat on Telegram (@AstroMtra_bot)'}
              </span>
            </a>
            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.contact.whatsappBtn}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" />
              <p className="text-sm text-[#0B1936] font-medium">{t.contact.sentSuccess}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">{t.contact.name}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">{t.contact.email}</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">{t.contact.phone}</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">{t.contact.subject}</label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">{t.contact.message}</label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="rounded-lg bg-[#0B1936] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#132954]"
              >
                {t.contact.send}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const PoliciesView: React.FC<{ lang: Lang }> = ({ lang }) => {
  const isAs = lang === 'as';
  const sections = [
    {
      title: isAs ? 'প্ৰেৰণ আৰু ডেলিভাৰী নীতি' : 'Shipping & Dispatch Policy',
      body: isAs
        ? 'সকলো অৰ্ডাৰ আমাৰ সুৰক্ষিত পেকিং কেন্দ্ৰৰ পৰা প্ৰেৰণ কৰা হয়। প্ৰেৰণৰ পাছত গ্ৰাহকক কুৰিয়াৰ ট্ৰেকিং নম্বৰ প্ৰদান কৰা হয়। যাচাই নকৰা কুৰিয়াৰ তথ্য অবিহনে কোনো অভাৰপ্ৰমিচ ডেলিভাৰী তাৰিখ দিয়া নহয়।'
        : 'Orders are carefully cushioned and dispatched via verified courier partners. Tracking numbers are shared upon shipment. Delivery timelines depend on verified courier zones.',
    },
    {
      title: isAs ? 'ঘূৰাই দিয়া আৰু ধন ঘূৰোৱা নীতি' : 'Return & Refund Policy',
      body: isAs
        ? 'পৰিবহণৰ সময়ত ক্ষতিগ্ৰস্ত হোৱা বা ভুল সামগ্ৰী লাভ কৰিলে ডেলিভাৰীৰ ৭ দিনৰ ভিতৰত আনবক্সিং ফটো/ভিডিঅ’সহ আমাৰ সমৰ্থন দলৰ সৈতে যোগাযোগ কৰক। অনুমোদনৰ পাছত ধন ঘূৰোৱা বা সলনি প্ৰক্ৰিয়া সম্পন্ন কৰা হ’ব।'
        : 'If an item arrives damaged in transit or incorrect, please contact support within 7 days of delivery with clear unboxing photos. Approved returns are refunded to the original payment method or replaced.',
    },
    {
      title: isAs ? 'গোপনীয়তা নীতি' : 'Privacy Policy',
      body: isAs
        ? 'আমি কেৱল অৰ্ডাৰ সম্পাদন, ডেলিভাৰী আৰু গ্ৰাহক সহায়ৰ বাবে প্ৰয়োজনীয় তথ্য সংগ্ৰহ কৰোঁ। আমি কেতিয়াও কাৰ্ড নম্বৰ, CVV বা বেংক পিন সংৰক্ষণ নকৰোঁ।'
        : 'We collect only necessary details for order fulfillment, shipping, and support. Card numbers, CVV, and banking credentials are never stored on our servers.',
    },
    {
      title: isAs ? 'চৰ্তাৱলী আৰু নিয়ম' : 'Terms & Conditions',
      body: isAs
        ? 'ব্লুমুন চি কে এণ্টাৰপ্ৰাইজেছৰ ব্লুমুন ক্ৰিষ্টেল হিলিং ষ্ট’ৰ ব্যৱহাৰ কৰি আপুনি স্বীকাৰ কৰে যে স্ফটিক আৰু ৰুদ্ৰাক্ষৰ বৰ্ণনাসমূহ পৰম্পৰাগত সাংস্কৃতিক বিশ্বাসৰ ওপৰত আধাৰিত, কোনো চিকিৎসীয় পৰামৰ্শ বা গেৰাণ্টি নহয়।'
        : 'By shopping at Bluemoon Crystal Healing Store (Bluemoon CK Enterprises), you acknowledge that traditional crystal and Rudraksha descriptions represent cultural beliefs rather than medical claims.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="flex items-center gap-2.5 border-b border-[#DCE4F0] pb-6">
        <ShieldCheck className="w-6 h-6 text-[#0B1936]" />
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1936]">
          {translations[lang].nav.policies}
        </h1>
      </div>

      <div className="space-y-4">
        {sections.map((s) => (
          <div key={s.title} className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-2">
            <h2 className="text-lg font-semibold text-[#0B1936]">{s.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
