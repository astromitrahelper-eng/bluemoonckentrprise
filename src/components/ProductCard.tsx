import React, { useState } from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { STORE_COMING_SOON } from '../data/seedCatalog';
import { formatINR, translations } from '../i18n/translations';
import { Category, Lang, Product } from '../types/store';

interface ProductCardProps {
  product: Product;
  category?: Category;
  lang: Lang;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow?: (product: Product) => void;
  onSelect: (slug: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  category,
  lang,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onSelect,
}) => {
  const t = translations[lang];
  const [imgError, setImgError] = useState(false);

  const effectivePrice = product.discountPrice ?? product.price;
  const hasDiscount =
    typeof product.discountPrice === 'number' && product.discountPrice < product.price;
  const discountPct = hasDiscount
    ? Math.round(((product.price - effectivePrice) / product.price) * 100)
    : 0;
  const title = lang === 'as' ? product.nameAs : product.nameEn;
  const categoryName = category ? (lang === 'as' ? category.nameAs : category.nameEn) : product.subcategory;

  return (
    <article className="group bg-white rounded-xl border border-[#DCE4F0] overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#EEF3FA] overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="w-full h-full block text-left"
          aria-label={title}
        >
          {!imgError && product.images[0] ? (
            <img
              src={product.images[0]}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF3FA] to-[#DCE4F0] p-4 text-center">
              <span className="text-sm font-medium text-[#0B1936]">{title}</span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={t.nav.wishlist}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-[#DCE4F0] flex items-center justify-center text-[#0B1936] hover:bg-white transition-colors"
        >
          <Heart
            className={`w-4 h-4 ${isWishlisted ? 'fill-[#B88933] text-[#B88933]' : 'text-slate-600'}`}
          />
        </button>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Clean unboxed metadata separator */}
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5 truncate">
          {categoryName && <span className="truncate">{categoryName}</span>}
          {product.subcategory && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{product.subcategory}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="text-left text-base font-semibold text-[#0B1936] hover:text-[#B88933] transition-colors line-clamp-2 leading-snug"
        >
          {title}
        </button>

        <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 text-[#0B1936] font-medium tabular-nums">
            <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
            {product.ratingAvg.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">({product.reviewCount})</span>
          <span aria-hidden="true">·</span>
          <span className={STORE_COMING_SOON ? 'text-[#B88933] font-medium' : product.stockQuantity > 0 ? 'text-emerald-700' : 'text-rose-700'}>
            {STORE_COMING_SOON
              ? t.product.comingSoon
              : product.stockQuantity > 0
              ? t.product.inStock
              : t.product.outOfStock}
          </span>
        </div>

        <div className="mt-auto pt-4 space-y-3 border-t border-[#DCE4F0]/70">
          {STORE_COMING_SOON ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#B88933]">
                  {t.product.comingSoon}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelect(product.slug)}
                className="w-full inline-flex items-center justify-center rounded-lg bg-[#0B1936] px-3 py-2 text-xs font-medium text-white hover:bg-[#132954] transition-colors"
              >
                {t.product.viewDetails}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-baseline gap-2">
                <span className="text-base font-semibold text-[#0B1936] font-mono-num">
                  {formatINR(effectivePrice)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-xs text-slate-400 line-through font-mono-num">
                      {formatINR(product.price)}
                    </span>
                    <span className="text-xs font-medium text-[#B88933] tabular-nums">
                      -{discountPct}%
                    </span>
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={product.stockQuantity <= 0}
                  onClick={() => onAddToCart(product)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B1936] px-3 py-2 text-xs font-medium text-white hover:bg-[#132954] disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {product.stockQuantity > 0 ? t.product.addToCart : t.product.outOfStock}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={product.stockQuantity <= 0}
                  onClick={() => (onBuyNow ? onBuyNow(product) : onAddToCart(product))}
                  className="inline-flex items-center justify-center rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B1936] hover:bg-[#E0BE53] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <span className="truncate">{t.product.buyNow}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
};
