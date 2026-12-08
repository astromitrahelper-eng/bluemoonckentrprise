import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Search, ShieldCheck, Star } from 'lucide-react';
import { GENERATED_IMAGES, STORE_COMING_SOON } from '../data/seedCatalog';
import { formatINR, translations } from '../i18n/translations';
import { subscribeNewsletter } from '../lib/firestoreService';
import { Category, Lang, Product, Review, StoreSettings } from '../types/store';
import { ProductCard } from './ProductCard';
import { RouteView } from './Header';

interface HomeViewProps {
  lang: Lang;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  reviews: Review[];
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onNavigate: (view: RouteView, param?: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

type CollectionTab = 'featured' | 'bestsellers' | 'new' | 'offers';

const FAQ_ITEMS = [
  {
    qAs: 'ব্লুমুন ক্ৰিষ্টেল হিলিং ষ্ট’ৰৰ সামগ্ৰীসমূহ প্ৰাকৃতিকনে?',
    qEn: 'Are all crystals and Rudraksha beads natural?',
    aAs: 'হয়, আমি আমাৰ প্ৰতিটো সামগ্ৰীত উপাদান, উৎপত্তি স্থান আৰু সত্যতাৰ তথ্য স্পষ্টভাৱে উল্লেখ কৰোঁ। কোনো কৃত্ৰিম ৰং বা ভুৱা প্ৰমাণপত্ৰ ব্যৱহাৰ কৰা নহয়।',
    aEn: 'Yes, we disclose exact mineral material, weight, dimensions, and verified origin or inspection notes on every product listing.',
  },
  {
    qAs: 'ডেলিভাৰী কিমান দিনত উপলব্ধ হয়?',
    qEn: 'How are shipping charges and delivery timelines calculated?',
    aAs: 'ডেলিভাৰী মাচুল আপোনাৰ পিন ক’ড অঞ্চলৰ ওপৰত নিৰ্ভৰ কৰে। সামগ্ৰী পেকিং হোৱাৰ পাছত কুৰিয়াৰ ট্ৰেকিং নম্বৰ প্ৰদান কৰা হয়।',
    aEn: 'Delivery charges are calculated from your 6-digit PIN code zone in checkout. Tracking numbers are issued once your parcel is dispatched.',
  },
  {
    qAs: 'পেমেন্টৰ কি কি বিকল্প উপলব্ধ আছে?',
    qEn: 'Which payment methods are supported in India?',
    aAs: 'আমি পোনপটীয়া UPI QR ক’ড / UPI ID (my-astroai@ptaxis) আৰু কেছ অন ডেলিভাৰী (COD) গ্ৰহণ কৰোঁ।',
    aEn: 'We support direct UPI QR Code / UPI ID (my-astroai@ptaxis) with UTR verification and Cash on Delivery (COD) where enabled.',
  },
  {
    qAs: 'স্ফটিক ব্যৱহাৰৰ কোনো চিকিৎসীয় দাবী আছে নেকি?',
    qEn: 'Do crystals guarantee medical or healing outcomes?',
    aAs: 'নহয়। স্ফটিক আৰু ৰুদ্ৰাক্ষৰ সৈতে জড়িত আধ্যাত্মিক আৰু সাংস্কৃতিক বৰ্ণনাসমূহ পৰম্পৰাগত বিশ্বাস মাথোঁ, কোনো চিকিৎসীয় নিদান নহয়।',
    aEn: 'No. Cultural and spiritual descriptions reflect traditional heritage and personal mindfulness beliefs, never guaranteed cures or medical advice.',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  settings,
  categories,
  products,
  reviews,
  wishlistIds,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onNavigate,
  searchQuery,
  onSearchChange,
}) => {
  const t = translations[lang];
  const [collectionTab, setCollectionTab] = useState<CollectionTab>('featured');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterErr, setNewsletterErr] = useState('');

  const activeProducts = products.filter((p) => p.isActive);
  const activeCategories = categories
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const tabProducts = activeProducts
    .filter((p) => {
      if (collectionTab === 'featured') return p.isFeatured;
      if (collectionTab === 'bestsellers') return p.isBestSeller;
      if (collectionTab === 'new') return p.isNewArrival;
      return typeof p.discountPrice === 'number' && p.discountPrice < p.price;
    })
    .slice(0, 6);

  const heroTitle =
    (lang === 'as' ? settings.heroTitleAs : settings.heroTitleEn) || t.tagline;
  const heroSub =
    (lang === 'as' ? settings.heroSubtitleAs : settings.heroSubtitleEn) || '';
  const aboutCopy = (lang === 'as' ? settings.aboutAs : settings.aboutEn) || '';

  const searchMatches =
    searchQuery.trim().length >= 2
      ? activeProducts
          .filter((p) => {
            const q = searchQuery.toLowerCase();
            return (
              p.nameEn.toLowerCase().includes(q) ||
              p.nameAs.toLowerCase().includes(q) ||
              p.sku.toLowerCase().includes(q)
            );
          })
          .slice(0, 4)
      : [];

  const approvedReviews = reviews.filter((r) => r.isApproved).slice(0, 3);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterErr('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newsletterEmail.trim())) {
      setNewsletterErr(lang === 'as' ? 'বৈধ ইমেইল লিখক।' : 'Please enter a valid email address.');
      return;
    }
    try {
      await subscribeNewsletter(newsletterEmail, lang);
      setNewsletterDone(true);
      setNewsletterEmail('');
    } catch {
      setNewsletterErr(
        lang === 'as' ? 'পুনৰ চেষ্টা কৰক।' : 'Could not subscribe right now. Please try again.'
      );
    }
  };

  return (
    <div className="space-y-20 pb-20">
      {/* 1. Asymmetric Luxury Hero Split */}
      <section className="bg-[#0B1936] text-white border-b border-[#1E335E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-xs tracking-wide text-[#D4AF37] font-medium">
              {t.brandFull} · {t.parentCompany}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.1] text-white text-balance max-w-xl">
              {heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-[#DCE4F0] leading-relaxed max-w-xl">
              {heroSub}
            </p>

            {/* Hero Search with Instant Suggestions */}
            <div className="relative max-w-lg">
              <div className="flex items-center bg-white rounded-lg px-3.5 py-2.5 shadow-sm">
                <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onNavigate('shop');
                  }}
                  placeholder={t.hero.searchPlaceholder}
                  className="w-full text-sm text-[#0B1936] placeholder:text-slate-400 focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="ml-2 px-3 py-1.5 rounded-md bg-[#0B1936] text-white text-xs font-medium hover:bg-[#132954] whitespace-nowrap shrink-0"
                >
                  {t.nav.shop}
                </button>
              </div>
              {searchMatches.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-lg bg-white text-[#0B1936] shadow-xl border border-[#DCE4F0] z-30 divide-y divide-[#DCE4F0]">
                  {searchMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onNavigate('product', m.slug)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-[#EEF3FA]"
                    >
                      <span className="text-sm font-medium truncate pr-3">
                        {lang === 'as' ? m.nameAs : m.nameEn}
                      </span>
                      <span className="text-xs font-mono-num font-semibold shrink-0 text-[#B88933]">
                        {STORE_COMING_SOON
                          ? t.product.comingSoon
                          : formatINR(m.discountPrice ?? m.price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('shop', 'all')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-[#0B1936] hover:bg-[#E0BE53] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.hero.ctaPrimary}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                {t.hero.ctaSecondary}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl overflow-hidden border border-white/15 bg-[#132954] h-full min-h-[280px] lg:min-h-[420px]">
              <img
                src={GENERATED_IMAGES.hero}
                alt={t.brandFull}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Popular Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1936]">
              {t.home.categoriesHeading}
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl">{t.home.categoriesSub}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop', 'all')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B1936] hover:text-[#B88933] whitespace-nowrap shrink-0"
          >
            <span>{t.home.viewAll}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeCategories.map((cat) => {
            const count = activeProducts.filter((p) => p.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate('shop', cat.id)}
                className="group text-left bg-white rounded-xl border border-[#DCE4F0] overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#EEF3FA] overflow-hidden">
                  <img
                    src={cat.imageUrl}
                    alt={lang === 'as' ? cat.nameAs : cat.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-semibold text-[#0B1936]">
                      {lang === 'as' ? cat.nameAs : cat.nameEn}
                    </h3>
                    <span className="text-xs text-slate-500 font-mono-num shrink-0">
                      {count} {t.home.productsCount}
                    </span>
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {lang === 'as' ? cat.descriptionAs : cat.descriptionEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Curated Collection (Featured / Best Sellers / New Arrivals / Special Offers) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1936]">
            {t.home.collectionHeading}
          </h2>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EEF3FA] border border-[#DCE4F0]">
            {(
              [
                ['featured', t.home.tabFeatured],
                ['bestsellers', t.home.tabBestSellers],
                ['new', t.home.tabNewArrivals],
                ...(!STORE_COMING_SOON ? ([['offers', t.home.tabOffers]] as const) : []),
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCollectionTab(key)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  collectionTab === key
                    ? 'bg-[#0B1936] text-white shadow-sm'
                    : 'text-[#0B1936] hover:bg-white/70'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {STORE_COMING_SOON && (
          <div className="mb-6 rounded-xl bg-[#EEF3FA] border border-[#DCE4F0] px-4 py-3 text-xs sm:text-sm text-[#0B1936] flex flex-wrap items-center justify-between gap-2">
            <span>{t.product.comingSoonNote}</span>
            <span className="font-semibold text-[#B88933] shrink-0">{t.product.comingSoon}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {tabProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              category={categories.find((c) => c.id === product.categoryId)}
              lang={lang}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
              onBuyNow={onBuyNow}
              onSelect={(slug) => onNavigate('product', slug)}
            />
          ))}
        </div>
      </section>

      {/* 4. About Our Store & Customer Trust + Reviews + FAQ + Newsletter */}
      <section className="bg-[#EEF3FA] border-y border-[#DCE4F0] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
          {/* About & Transparency */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#B88933]">
                <ShieldCheck className="w-4 h-4" />
                <span>{t.home.transparencyBadge}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1936]">
                {t.home.aboutHeading}
              </h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{aboutCopy}</p>
              <p className="text-xs text-slate-600 leading-relaxed border-t border-[#DCE4F0] pt-3">
                {t.product.disclaimerBody}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('policies')}
                  className="text-sm font-medium text-[#0B1936] underline underline-offset-4 hover:text-[#B88933]"
                >
                  {t.nav.policies}
                </button>
              </div>
            </div>

            {/* Verified Customer Reviews or Highlights */}
            <div className="lg:col-span-6 space-y-4">
              <h3 className="text-lg font-semibold text-[#0B1936]">{t.home.reviewsHeading}</h3>
              {approvedReviews.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#DCE4F0] p-6 text-sm text-slate-600">
                  {lang === 'as'
                    ? 'গ্ৰাহকসকলে সামগ্ৰী ক্ৰয় কৰাৰ পাছত প্ৰতিটো সামগ্ৰীৰ পৃষ্ঠাত প্ৰকৃত পৰ্যালোচনা লিখিব পাৰে।'
                    : 'Verified customer reviews submitted on product pages appear here once published.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {approvedReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-[#0B1936]">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-1 font-mono-num text-[#0B1936]">
                          <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* FAQ & Newsletter */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-6 border-t border-[#DCE4F0]">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1936]">
                {t.home.faqHeading}
              </h2>
              <div className="divide-y divide-[#DCE4F0] bg-white rounded-xl border border-[#DCE4F0]">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={idx}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-medium text-[#0B1936]"
                      >
                        <span>{lang === 'as' ? item.qAs : item.qEn}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                          {lang === 'as' ? item.aAs : item.aEn}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-[#0B1936] text-white rounded-xl p-6 sm:p-8 space-y-4">
                <h3 className="font-display text-2xl font-semibold">{t.home.newsletterHeading}</h3>
                <p className="text-sm text-[#DCE4F0] leading-relaxed">{t.home.newsletterSub}</p>
                {newsletterDone ? (
                  <div className="rounded-lg bg-white/10 border border-[#D4AF37]/40 p-3.5 text-sm text-[#EEF3FA]">
                    {t.home.newsletterSuccess}
                  </div>
                ) : (
                  <form onSubmit={handleNewsletterSubmit} className="space-y-3">
                    <input
                      type="email"
                      required
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder={t.home.newsletterPlaceholder}
                      className="w-full rounded-lg bg-white px-4 py-2.5 text-sm text-[#0B1936] placeholder:text-slate-400 focus:outline-none"
                    />
                    {newsletterErr && <p className="text-xs text-amber-300">{newsletterErr}</p>}
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#D4AF37] py-2.5 px-4 text-sm font-semibold text-[#0B1936] hover:bg-[#E0BE53] transition-colors"
                    >
                      {t.home.newsletterBtn}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
