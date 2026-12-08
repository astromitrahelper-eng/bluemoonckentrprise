import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { STORE_COMING_SOON } from '../data/seedCatalog';
import { translations } from '../i18n/translations';
import { Category, Lang, Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface ShopViewProps {
  lang: Lang;
  categories: Category[];
  products: Product[];
  selectedCategoryId: string;
  onSelectCategory: (catId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  wishlistIds: string[];
  recentlyViewedIds: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onSelectProduct: (slug: string) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'newest';

export const ShopView: React.FC<ShopViewProps> = ({
  lang,
  categories,
  products,
  selectedCategoryId,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  wishlistIds,
  recentlyViewedIds,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onSelectProduct,
}) => {
  const t = translations[lang];
  const [maxPrice, setMaxPrice] = useState<number>(10000);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const activeCategories = categories
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const selectedCategory = activeCategories.find((c) => c.id === selectedCategoryId);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.isActive) return false;
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      const effective = p.discountPrice ?? p.price;
      if (effective > maxPrice) return false;
      if (inStockOnly && p.stockQuantity <= 0) return false;
      if (onSaleOnly && !(typeof p.discountPrice === 'number' && p.discountPrice < p.price)) {
        return false;
      }
      if (q) {
        const match =
          p.nameEn.toLowerCase().includes(q) ||
          p.nameAs.toLowerCase().includes(q) ||
          p.descriptionEn.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q) ||
          (p.subcategory || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return (a.discountPrice ?? a.price) - (b.discountPrice ?? b.price);
      if (sortBy === 'price-desc') return (b.discountPrice ?? b.price) - (a.discountPrice ?? a.price);
      if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
      if (sortBy === 'newest') return Number(b.isNewArrival) - Number(a.isNewArrival);
      return Number(b.isFeatured) - Number(a.isFeatured);
    });
  }, [products, selectedCategoryId, maxPrice, inStockOnly, onSaleOnly, searchQuery, sortBy]);

  const recentlyViewed = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id && p.isActive))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 3);

  const clearFilters = () => {
    onSelectCategory('all');
    onSearchChange('');
    setMaxPrice(10000);
    setInStockOnly(false);
    setOnSaleOnly(false);
    setSortBy('featured');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      {/* Page Header */}
      <div className="border-b border-[#DCE4F0] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1936]">
            {selectedCategory
              ? lang === 'as'
                ? selectedCategory.nameAs
                : selectedCategory.nameEn
              : t.shop.title}
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">
            {selectedCategory
              ? lang === 'as'
                ? selectedCategory.descriptionAs
                : selectedCategory.descriptionEn
              : t.home.categoriesSub}
          </p>
        </div>

        <div className="text-xs text-slate-500 font-mono-num shrink-0">
          {t.shop.showing} {filteredProducts.length} {t.shop.items}
        </div>
      </div>

      {/* Filter & Sort Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-6">
          <div className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1936]">
                <SlidersHorizontal className="w-4 h-4" />
                <span>{t.shop.filterCategory}</span>
              </div>
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs text-[#B88933] hover:underline"
              >
                {t.shop.clearFilters}
              </button>
            </div>

            {/* Search Input */}
            <div className="flex items-center gap-2 border border-[#DCE4F0] rounded-lg px-3 py-2 bg-[#F7F9FC]">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.hero.searchPlaceholder}
                className="w-full text-xs text-[#0B1936] bg-transparent focus:outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => onSearchChange('')}>
                  <X className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}
            </div>

            {/* Category Radio List */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                  selectedCategoryId === 'all'
                    ? 'bg-[#0B1936] text-white font-medium'
                    : 'text-slate-700 hover:bg-[#EEF3FA]'
                }`}
              >
                {t.shop.allCategories}
              </button>
              {activeCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between ${
                    selectedCategoryId === cat.id
                      ? 'bg-[#0B1936] text-white font-medium'
                      : 'text-slate-700 hover:bg-[#EEF3FA]'
                  }`}
                >
                  <span className="truncate">{lang === 'as' ? cat.nameAs : cat.nameEn}</span>
                  <span className="text-xs opacity-70 font-mono-num">
                    {products.filter((p) => p.isActive && p.categoryId === cat.id).length}
                  </span>
                </button>
              ))}
            </div>

            {!STORE_COMING_SOON && (
              <>
                {/* Price Ceiling */}
                <div className="pt-3 border-t border-[#DCE4F0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-[#0B1936]">
                    <span>{t.shop.priceRange}</span>
                    <span className="font-mono-num">≤ ₹{maxPrice.toLocaleString('en-IN')}</span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={10000}
                    step={250}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full accent-[#0B1936]"
                  />
                </div>

                {/* Availability & Offers */}
                <div className="pt-3 border-t border-[#DCE4F0] space-y-2.5 text-sm text-slate-700">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                      className="rounded border-[#DCE4F0] accent-[#0B1936]"
                    />
                    <span>{t.shop.inStockOnly}</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onSaleOnly}
                      onChange={(e) => setOnSaleOnly(e.target.checked)}
                      className="rounded border-[#DCE4F0] accent-[#0B1936]"
                    />
                    <span>{t.shop.onSaleOnly}</span>
                  </label>
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9 space-y-6">
          {STORE_COMING_SOON && (
            <div className="rounded-xl bg-[#EEF3FA] border border-[#DCE4F0] px-4 py-3 text-xs sm:text-sm text-[#0B1936] flex flex-wrap items-center justify-between gap-2">
              <span>{t.product.comingSoonNote}</span>
              <span className="font-semibold text-[#B88933] shrink-0">{t.product.comingSoon}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <label className="text-xs text-slate-600" htmlFor="shop-sort">
              {t.shop.sortBy}:
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs font-medium text-[#0B1936] focus:outline-none focus:border-[#0B1936]"
            >
              <option value="featured">{t.shop.sortFeatured}</option>
              {!STORE_COMING_SOON && (
                <>
                  <option value="price-asc">{t.shop.sortPriceAsc}</option>
                  <option value="price-desc">{t.shop.sortPriceDesc}</option>
                </>
              )}
              <option value="rating">{t.shop.sortRating}</option>
              <option value="newest">{t.shop.sortNewest}</option>
            </select>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#DCE4F0] p-12 text-center space-y-4">
              <p className="text-sm text-slate-600">{t.shop.empty}</p>
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white"
              >
                {t.shop.clearFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  category={categories.find((c) => c.id === product.categoryId)}
                  lang={lang}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
          )}

          {recentlyViewed.length > 0 && (
            <div className="pt-10 border-t border-[#DCE4F0] space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {t.shop.recentlyViewed}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {recentlyViewed.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    category={categories.find((c) => c.id === product.categoryId)}
                    lang={lang}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onAddToCart={onAddToCart}
                    onBuyNow={onBuyNow}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
