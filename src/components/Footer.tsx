import React from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { PWAInstallButton } from '../hooks/usePWAInstall';
import { translations } from '../i18n/translations';
import { Lang, StoreSettings } from '../types/store';
import { BrandEmblem, RouteView } from './Header';

interface FooterProps {
  lang: Lang;
  settings: StoreSettings;
  onNavigate: (view: RouteView, param?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ lang, settings, onNavigate }) => {
  const t = translations[lang];
  const whatsappDigits = (settings.whatsappNumber || '').replace(/\D/g, '');

  return (
    <footer className="bg-[#0B1936] text-[#DCE4F0] border-t border-[#1E335E] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <BrandEmblem className="w-7 h-7" />
            <span className="font-display text-xl font-semibold text-white">{t.brandFull}</span>
          </div>
          <p className="text-xs text-[#D4AF37]">{t.tagline}</p>
          <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
            {t.parentCompany} ·{' '}
            {settings.domain || (typeof window !== 'undefined' ? window.location.host : settings.storeName)}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <PWAInstallButton lang={lang} />
            <a
              href="https://t.me/AstroMtra_bot"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/20 px-3 py-1.5 text-xs text-white hover:bg-white/10"
            >
              <Send className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Telegram (@AstroMtra_bot)</span>
            </a>
            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-white/20 px-3 py-1.5 text-xs text-white hover:bg-white/10"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{t.contact.whatsappBtn}</span>
              </a>
            )}
          </div>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-xs">
          <div className="font-semibold text-white text-sm mb-3">{t.nav.shop}</div>
          <button
            type="button"
            onClick={() => onNavigate('shop', 'all')}
            className="block hover:text-white"
          >
            {t.nav.allProducts}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop', 'cat-natural-crystals')}
            className="block hover:text-white"
          >
            {t.nav.crystals}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop', 'cat-rudraksha')}
            className="block hover:text-white"
          >
            {t.nav.rudraksha}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop', 'cat-crystal-bracelets')}
            className="block hover:text-white"
          >
            {t.nav.bracelets}
          </button>
        </div>

        <div className="md:col-span-4 space-y-2.5 text-xs">
          <div className="font-semibold text-white text-sm mb-3">{t.nav.policies}</div>
          <button type="button" onClick={() => onNavigate('about')} className="block hover:text-white">
            {t.nav.about}
          </button>
          <button type="button" onClick={() => onNavigate('contact')} className="block hover:text-white">
            {t.nav.contact}
          </button>
          <button type="button" onClick={() => onNavigate('policies')} className="block hover:text-white">
            {t.nav.policies}
          </button>
          <button type="button" onClick={() => onNavigate('orders')} className="block hover:text-white">
            {t.nav.orders}
          </button>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 pt-4 pb-20 sm:pb-6 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} {settings.parentCompany} · {settings.storeName}
      </div>
    </footer>
  );
};
