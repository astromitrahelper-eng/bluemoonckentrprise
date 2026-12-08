import React, { useState } from 'react';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { STORE_COMING_SOON } from '../data/seedCatalog';
import { formatINR, translations } from '../i18n/translations';
import { Category, Lang, Product, StoreSettings } from '../types/store';

export type RouteView =
  | 'home'
  | 'shop'
  | 'product'
  | 'checkout'
  | 'account'
  | 'orders'
  | 'about'
  | 'contact'
  | 'policies'
  | 'admin';

interface HeaderProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  activeView: RouteView;
  onNavigate: (view: RouteView, param?: string) => void;
  categories: Category[];
  products: Product[];
  cartCount: number;
  wishlistCount: number;
  onOpenCart: () => void;
  userEmail: string | null;
  userName: string | null;
  isAdmin: boolean;
  onSignIn: () => void;
  settings: StoreSettings;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const BrandEmblem: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path
      d="M36 10C22 13 13 27 16 41c3 13 14 21 27 21-7 6-18 9-28 5C2 62-4 46 2 32 7 18 20 10 36 10z"
      fill="#D4AF37"
    />
    <polygon
      points="42,16 52,28 47,48 37,48 32,28"
      fill="#EEF3FA"
      stroke="#D4AF37"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <polygon points="42,16 47,28 42,48 37,28" fill="#B9D2F2" fillOpacity="0.6" />
  </svg>
);

export const Header: React.FC<HeaderProps> = ({
  lang,
  onChangeLang,
  activeView,
  onNavigate,
  categories,
  products,
  cartCount,
  wishlistCount,
  onOpenCart,
  userEmail,
  isAdmin,
  onSignIn,
  settings,
  searchQuery,
  onSearchChange,
}) => {
  const t = translations[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const announcement = STORE_COMING_SOON
    ? lang === 'as'
      ? 'ব্লুমুন চি কে এণ্টাৰপ্ৰাইজেছ · সকলো সামগ্ৰী শীঘ্ৰে আহি আছে (Coming Soon)'
      : 'Bluemoon CK Enterprises · All Products Coming Soon'
    : lang === 'as'
    ? settings.announcementAs
    : settings.announcementEn;

  const suggestions =
    searchQuery.trim().length >= 2
      ? products
          .filter((p) => {
            if (!p.isActive) return false;
            const q = searchQuery.toLowerCase();
            return (
              p.nameEn.toLowerCase().includes(q) ||
              p.nameAs.toLowerCase().includes(q) ||
              p.sku.toLowerCase().includes(q) ||
              (p.subcategory || '').toLowerCase().includes(q)
            );
          })
          .slice(0, 5)
      : [];

  return (
    <div className="sticky top-0 z-40 no-print">
      {announcement && (
        <div className="bg-[#0B1936] text-[#EEF3FA] text-xs py-1.5 px-4 text-center border-b border-white/10 truncate">
          {announcement}
        </div>
      )}

      <header className="bg-white/95 backdrop-blur-md border-b border-[#DCE4F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88933] rounded-md"
          >
            <BrandEmblem className="w-7 h-7 shrink-0" />
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0B1936]">
              {t.brandShort}
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-700">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'home'
                  ? 'border-[#B88933] text-[#0B1936]'
                  : 'border-transparent hover:text-[#0B1936]'
              }`}
            >
              {t.nav.home}
            </button>

            <div
              className="relative"
              onMouseEnter={() => setShopMenuOpen(true)}
              onMouseLeave={() => setShopMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeView === 'shop' || activeView === 'product'
                    ? 'border-[#B88933] text-[#0B1936]'
                    : 'border-transparent hover:text-[#0B1936]'
                }`}
              >
                <span>{t.nav.shop}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {shopMenuOpen && (
                <div className="absolute left-0 top-full pt-2 w-72 z-50">
                  <div className="rounded-xl bg-white border border-[#DCE4F0] shadow-lg p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShopMenuOpen(false);
                        onNavigate('shop', 'all');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
                    >
                      {t.nav.allProducts}
                    </button>
                    <div className="my-1 border-t border-[#DCE4F0]" />
                    {categories
                      .filter((c) => c.isActive)
                      .map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setShopMenuOpen(false);
                            onNavigate('shop', cat.id);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-[#EEF3FA] hover:text-[#0B1936]"
                        >
                          {lang === 'as' ? cat.nameAs : cat.nameEn}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('about')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'about'
                  ? 'border-[#B88933] text-[#0B1936]'
                  : 'border-transparent hover:text-[#0B1936]'
              }`}
            >
              {t.nav.about}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'contact'
                  ? 'border-[#B88933] text-[#0B1936]'
                  : 'border-transparent hover:text-[#0B1936]'
              }`}
            >
              {t.nav.contact}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'orders'
                  ? 'border-[#B88933] text-[#0B1936]'
                  : 'border-transparent hover:text-[#0B1936]'
              }`}
            >
              {t.nav.orders}
            </button>
          </nav>

          {/* Zone 3: Language Switcher, Search, Wishlist, Cart & Account */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Assamese / English Language Switcher */}
            <div
              className="inline-flex items-center rounded-lg border border-[#DCE4F0] bg-[#EEF3FA] p-0.5 shrink-0"
              role="group"
              aria-label="Language Switcher"
            >
              <button
                type="button"
                onClick={() => onChangeLang('as')}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'as'
                    ? 'bg-[#0B1936] text-white'
                    : 'text-[#0B1936] hover:bg-white/60'
                }`}
              >
                অসমীয়া
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-[#0B1936] text-white'
                    : 'text-[#0B1936] hover:bg-white/60'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search Products"
              className="p-2 rounded-lg text-slate-700 hover:bg-[#EEF3FA] hover:text-[#0B1936] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('account', 'wishlist')}
              aria-label={t.nav.wishlist}
              className="hidden sm:inline-flex relative p-2 rounded-lg text-slate-700 hover:bg-[#EEF3FA] hover:text-[#0B1936] transition-colors"
            >
              <Heart className="w-4 h-4" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B88933] text-white text-[10px] font-mono-num flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={t.nav.cart}
              className="relative p-2 rounded-lg text-slate-700 hover:bg-[#EEF3FA] hover:text-[#0B1936] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0B1936] text-white text-[10px] font-mono-num flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeView === 'admin'
                    ? 'bg-[#B88933] text-white'
                    : 'border border-[#B88933]/40 text-[#0B1936] bg-[#EEF3FA] hover:bg-[#DCE4F0]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t.nav.admin}</span>
              </button>
            )}

            {userEmail ? (
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE4F0] text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA] whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span className="max-w-[96px] truncate">{t.nav.account}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1936] text-xs font-medium text-white hover:bg-[#132954] transition-colors whitespace-nowrap shrink-0"
              >
                {t.account.signIn}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-lg text-[#0B1936] hover:bg-[#EEF3FA]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar with Instant Suggestions */}
        {searchOpen && (
          <div className="border-t border-[#DCE4F0] bg-[#F7F9FC] px-4 py-3">
            <div className="max-w-3xl mx-auto relative">
              <div className="flex items-center gap-2 bg-white border border-[#DCE4F0] rounded-lg px-3 py-2 focus-within:border-[#0B1936]">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearchOpen(false);
                      onNavigate('shop');
                    }
                  }}
                  placeholder={t.hero.searchPlaceholder}
                  className="w-full text-sm text-[#0B1936] placeholder:text-slate-400 focus:outline-none bg-transparent"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="text-slate-400 hover:text-[#0B1936]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {searchQuery.trim().length >= 2 && (
                <div className="mt-2 rounded-xl bg-white border border-[#DCE4F0] shadow-lg overflow-hidden">
                  {suggestions.length === 0 ? (
                    <div className="p-4 text-sm text-slate-500">{t.hero.noSearchResults}</div>
                  ) : (
                    <div className="divide-y divide-[#DCE4F0]">
                      {suggestions.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            onNavigate('product', p.slug);
                          }}
                          className="w-full flex items-center gap-3 p-3 text-left hover:bg-[#EEF3FA] transition-colors"
                        >
                          <img
                            src={p.images[0]}
                            alt={lang === 'as' ? p.nameAs : p.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-md object-cover bg-[#EEF3FA] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-[#0B1936] truncate">
                              {lang === 'as' ? p.nameAs : p.nameEn}
                            </div>
                            <div className="text-xs text-slate-500 font-mono-num">{p.sku}</div>
                          </div>
                          <div className="text-xs sm:text-sm font-semibold text-[#B88933] font-mono-num shrink-0">
                            {STORE_COMING_SOON
                              ? t.product.comingSoon
                              : formatINR(p.discountPrice ?? p.price)}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#DCE4F0] bg-white px-4 py-4 space-y-2 max-h-[75vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('home');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
            >
              {t.nav.home}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('shop', 'all');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
            >
              {t.nav.allProducts}
            </button>
            <div className="pl-3 space-y-1 border-l border-[#DCE4F0] ml-3">
              {categories
                .filter((c) => c.isActive)
                .map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('shop', cat.id);
                    }}
                    className="block w-full text-left px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-[#EEF3FA]"
                  >
                    {lang === 'as' ? cat.nameAs : cat.nameEn}
                  </button>
                ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('about');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
            >
              {t.nav.about}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('contact');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
            >
              {t.nav.contact}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('orders');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
            >
              {t.nav.orders}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('account', 'wishlist');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
            >
              {t.nav.wishlist} ({wishlistCount})
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('admin');
                }}
                className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#B88933] bg-[#EEF3FA]"
              >
                {t.nav.admin}
              </button>
            )}
            <div className="pt-2 border-t border-[#DCE4F0]">
              {userEmail ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('account');
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#0B1936] text-white text-sm font-medium"
                >
                  {t.nav.account}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignIn();
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#0B1936] text-white text-sm font-medium"
                >
                  {t.account.signIn}
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </div>
  );
};
