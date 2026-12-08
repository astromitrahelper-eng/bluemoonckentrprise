import React, { useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { STORE_COMING_SOON } from '../data/seedCatalog';
import { formatINR, translations } from '../i18n/translations';
import { submitProductReview } from '../lib/firestoreService';
import { Category, Lang, Product, Review, ShippingRule } from '../types/store';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  lang: Lang;
  product: Product;
  category?: Category;
  relatedProducts: Product[];
  categories: Category[];
  reviews: Review[];
  shippingRules: ShippingRule[];
  wishlistIds: string[];
  userUid: string | null;
  userName: string | null;
  onSignIn: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onBackToShop: () => void;
  onSelectProduct: (slug: string) => void;
  onReviewAdded: (review: Review) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  lang,
  product,
  category,
  relatedProducts,
  categories,
  reviews,
  shippingRules,
  wishlistIds,
  userUid,
  userName,
  onSignIn,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onBackToShop,
  onSelectProduct,
  onReviewAdded,
}) => {
  const t = translations[lang];
  const [activeImage, setActiveImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [pinInput, setPinInput] = useState('');
  const [pinResult, setPinResult] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const title = lang === 'as' ? product.nameAs : product.nameEn;
  const desc = lang === 'as' ? product.descriptionAs : product.descriptionEn;
  const effectivePrice = product.discountPrice ?? product.price;
  const hasDiscount =
    typeof product.discountPrice === 'number' && product.discountPrice < product.price;

  const productReviews = reviews.filter((r) => r.productId === product.id && r.isApproved);

  const handleCheckPin = async () => {
    const clean = pinInput.trim();
    if (!/^[1-9][0-9]{5}$/.test(clean)) {
      setPinResult(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি বৈধ ৬-অংকৰ পিন ক’ড লিখক।'
          : 'Please enter a valid 6-digit Indian PIN code.'
      );
      return;
    }
    const prefix = clean.slice(0, 2);
    const matchedRule =
      shippingRules.find((r) =>
        r.pinPrefixes
          .split(',')
          .map((s) => s.trim())
          .includes(prefix)
      ) || shippingRules.find((r) => r.pinPrefixes.trim() === '*');

    if (matchedRule && !matchedRule.isServiceable) {
      setPinResult(
        lang === 'as'
          ? 'বৰ্তমান এই পিন ক’ডত ডেলিভাৰী উপলব্ধ নহয়।'
          : 'This PIN code zone is currently unserviceable.'
      );
      return;
    }

    if (matchedRule) {
      if (STORE_COMING_SOON) {
        setPinResult(
          `${lang === 'as' ? matchedRule.zoneNameAs : matchedRule.zoneNameEn} · ${
            lang === 'as'
              ? 'ডেলিভাৰী সেৱা উপলব্ধ (শীঘ্ৰে মুকলি হ’ব)'
              : 'Serviceable zone (launching soon)'
          } · ${matchedRule.courierPartner}`
        );
      } else {
        const freeNote =
          effectivePrice * qty >= matchedRule.freeShippingAbove
            ? lang === 'as'
              ? 'বিনামূলীয়া ডেলিভাৰী উপলব্ধ'
              : 'Eligible for Free Shipping'
            : `${lang === 'as' ? 'ডেলিভাৰী মাচুল' : 'Delivery charge'}: ${formatINR(matchedRule.baseCharge)}`;
        setPinResult(
          `${lang === 'as' ? matchedRule.zoneNameAs : matchedRule.zoneNameEn} · ${freeNote} · ${matchedRule.courierPartner}`
        );
      }
    } else {
      setPinResult(lang === 'as' ? 'সেৱা উপলব্ধ।' : 'Serviceable via standard courier.');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) return;
    if (comment.trim().length < 3) return;
    setSubmittingReview(true);
    setReviewMsg('');
    const newRev: Review = {
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      productId: product.id,
      userId: userUid,
      authorName: (userName || 'Verified Customer').slice(0, 100),
      rating,
      comment: comment.trim().slice(0, 1200),
      isApproved: true,
    };
    try {
      await submitProductReview(newRev, product, reviews);
      onReviewAdded(newRev);
      setComment('');
      setReviewMsg(
        lang === 'as' ? 'আপোনাৰ পৰ্যালোচনা যোগ কৰা হ’ল।' : 'Thank you! Your review has been posted.'
      );
    } catch {
      setReviewMsg(
        lang === 'as' ? 'পৰ্যালোচনা জমা দিব পৰা নগ’ল।' : 'Could not submit review right now.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-16">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B1936]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t.nav.shop}</span>
      </button>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Gallery Left */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-24">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EEF3FA] border border-[#DCE4F0]">
            <img
              src={product.images[activeImage] || product.images[0]}
              alt={title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                    activeImage === i ? 'border-[#0B1936]' : 'border-[#DCE4F0]'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${title} ${i + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Buy Module Right */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
              {category && <span>{lang === 'as' ? category.nameAs : category.nameEn}</span>}
              {product.subcategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.subcategory}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{product.sku}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1936] text-balance">
              {title}
            </h1>

            <div className="mt-3 flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-medium text-[#0B1936] tabular-nums">
                <Star className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
                {product.ratingAvg.toFixed(1)}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600 tabular-nums">
                {productReviews.length || product.reviewCount} {t.product.reviews}
              </span>
              <span className="text-slate-400">·</span>
              <span
                className={`font-medium ${
                  STORE_COMING_SOON
                    ? 'text-[#B88933]'
                    : product.stockQuantity > 0
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {STORE_COMING_SOON
                  ? t.product.comingSoon
                  : product.stockQuantity > 0
                  ? `${product.stockQuantity} ${t.product.leftInStock}`
                  : t.product.outOfStock}
              </span>
            </div>
          </div>

          {STORE_COMING_SOON ? (
            <div className="pb-4 border-b border-[#DCE4F0] space-y-1.5">
              <div className="text-2xl sm:text-3xl font-semibold text-[#B88933]">
                {t.product.comingSoon}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t.product.comingSoonNote}
              </p>
            </div>
          ) : (
            <div className="flex items-baseline gap-3 pb-4 border-b border-[#DCE4F0]">
              <span className="text-3xl font-semibold text-[#0B1936] font-mono-num">
                {formatINR(effectivePrice)}
              </span>
              {hasDiscount && (
                <span className="text-lg text-slate-400 line-through font-mono-num">
                  {formatINR(product.price)}
                </span>
              )}
            </div>
          )}

          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{desc}</p>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            {STORE_COMING_SOON ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px] inline-flex items-center justify-center rounded-lg bg-[#EEF3FA] border border-[#DCE4F0] px-5 py-3 text-sm font-semibold text-[#0B1936]">
                  {t.product.comingSoon}
                </div>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={t.nav.wishlist}
                  className="p-3 rounded-lg border border-[#DCE4F0] bg-white hover:bg-[#EEF3FA]"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      wishlistIds.includes(product.id)
                        ? 'fill-[#B88933] text-[#B88933]'
                        : 'text-slate-600'
                    }`}
                  />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center border border-[#DCE4F0] rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-3 text-slate-600 hover:bg-[#EEF3FA]"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-mono-num font-semibold text-[#0B1936]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    disabled={qty >= product.stockQuantity}
                    onClick={() => setQty((q) => Math.min(product.stockQuantity, q + 1))}
                    className="p-3 text-slate-600 hover:bg-[#EEF3FA] disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stockQuantity <= 0}
                  onClick={() => onAddToCart(product, qty)}
                  className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B1936] px-5 py-3 text-sm font-medium text-white hover:bg-[#132954] disabled:bg-slate-300 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t.product.addToCart}</span>
                </button>

                <button
                  type="button"
                  disabled={product.stockQuantity <= 0}
                  onClick={() => onBuyNow(product, qty)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#0B1936] hover:bg-[#E0BE53] disabled:bg-slate-200 transition-colors"
                >
                  {t.product.buyNow}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={t.nav.wishlist}
                  className="p-3 rounded-lg border border-[#DCE4F0] bg-white hover:bg-[#EEF3FA]"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      wishlistIds.includes(product.id)
                        ? 'fill-[#B88933] text-[#B88933]'
                        : 'text-slate-600'
                    }`}
                  />
                </button>
              </div>
            )}
          </div>

          {/* PIN Code Delivery Check */}
          <div className="bg-white rounded-xl border border-[#DCE4F0] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1936]">
              <Truck className="w-4 h-4 text-[#B88933]" />
              <span>{t.product.checkPin}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder={t.product.pinPlaceholder}
                className="flex-1 rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num text-[#0B1936] focus:outline-none focus:border-[#0B1936]"
              />
              <button
                type="button"
                onClick={handleCheckPin}
                className="rounded-lg bg-[#EEF3FA] border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#0B1936] hover:bg-[#DCE4F0]"
              >
                {t.product.checkBtn}
              </button>
            </div>
            {pinResult && <p className="text-xs text-slate-700">{pinResult}</p>}
          </div>

          {/* Verified Specifications Table */}
          <div className="bg-white rounded-xl border border-[#DCE4F0] divide-y divide-[#DCE4F0] text-sm">
            <div className="px-4 py-3 flex justify-between gap-4">
              <span className="text-slate-500">{t.product.material}</span>
              <span className="font-medium text-[#0B1936] text-right">{product.material}</span>
            </div>
            <div className="px-4 py-3 flex justify-between gap-4">
              <span className="text-slate-500">{t.product.weight}</span>
              <span className="font-mono-num text-[#0B1936]">
                {product.weightGrams} {t.product.grams}
              </span>
            </div>
            {product.sizeText && (
              <div className="px-4 py-3 flex justify-between gap-4">
                <span className="text-slate-500">{t.product.size}</span>
                <span className="text-[#0B1936] text-right">{product.sizeText}</span>
              </div>
            )}
            {product.origin && (
              <div className="px-4 py-3 flex justify-between gap-4">
                <span className="text-slate-500">{t.product.origin}</span>
                <span className="text-[#0B1936] text-right">{product.origin}</span>
              </div>
            )}
            {product.authenticityInfo && (
              <div className="px-4 py-3 flex justify-between gap-4">
                <span className="text-slate-500">{t.product.authenticity}</span>
                <span className="text-[#0B1936] text-right max-w-xs">{product.authenticityInfo}</span>
              </div>
            )}
            {product.certificationInfo && (
              <div className="px-4 py-3 flex justify-between gap-4">
                <span className="text-slate-500">{t.product.certification}</span>
                <span className="text-[#0B1936] text-right max-w-xs">{product.certificationInfo}</span>
              </div>
            )}
            {product.shippingInfo && (
              <div className="px-4 py-3 flex justify-between gap-4">
                <span className="text-slate-500">{t.product.shipping}</span>
                <span className="text-[#0B1936] text-right max-w-xs">{product.shippingInfo}</span>
              </div>
            )}
          </div>

          {/* Transparent Cultural Context Notice */}
          <div className="rounded-xl bg-[#EEF3FA] border border-[#DCE4F0] p-4 flex gap-3">
            <ShieldCheck className="w-5 h-5 text-[#0B1936] shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 leading-relaxed">
              <strong className="block text-[#0B1936] mb-0.5">{t.product.disclaimerTitle}</strong>
              {t.product.disclaimerBody}
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="pt-10 border-t border-[#DCE4F0] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
            {t.product.writeReview}
          </h2>
          {userUid ? (
            <form
              onSubmit={handleReviewSubmit}
              className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {t.product.ratingLabel}
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= rating
                            ? 'fill-[#D4AF37] text-[#D4AF37]'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t.product.commentPlaceholder}
                className="w-full rounded-lg border border-[#DCE4F0] p-3 text-sm text-[#0B1936] focus:outline-none focus:border-[#0B1936]"
              />
              {reviewMsg && <p className="text-xs text-emerald-700">{reviewMsg}</p>}
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-lg bg-[#0B1936] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#132954]"
              >
                {t.product.submitReview}
              </button>
            </form>
          ) : (
            <div className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-3">
              <p className="text-sm text-slate-600">{t.product.signInToReview}</p>
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white"
              >
                {t.account.signIn}
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
            {t.product.reviews} ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#DCE4F0] p-6 text-sm text-slate-500">
              {lang === 'as'
                ? 'এই সামগ্ৰীৰ বাবে এতিয়ালৈকে কোনো পৰ্যালোচনা নাই।'
                : 'No reviews yet for this product.'}
            </div>
          ) : (
            <div className="space-y-3">
              {productReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0B1936]">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-mono-num text-[#0B1936]">
                      <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                      {rev.rating}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-10 border-t border-[#DCE4F0] space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1936]">
            {t.product.related}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.map((rp) => (
              <ProductCard
                key={rp.id}
                product={rp}
                category={categories.find((c) => c.id === rp.categoryId)}
                lang={lang}
                isWishlisted={wishlistIds.includes(rp.id)}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={(prod) => onAddToCart(prod, 1)}
                onBuyNow={(prod) => onBuyNow(prod, 1)}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
