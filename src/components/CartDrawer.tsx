import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { STORE_COMING_SOON } from '../data/seedCatalog';
import { formatINR, translations } from '../i18n/translations';
import { CartItem, Lang } from '../types/store';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  items: CartItem[];
  onUpdateQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  lang,
  items,
  onUpdateQty,
  onRemove,
  onCheckout,
}) => {
  const t = translations[lang];
  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + (item.discountPrice ?? item.price) * item.quantity,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0B1936]/40 backdrop-blur-[2px] no-print">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#DCE4F0] flex flex-col">
        <div className="px-6 py-4 border-b border-[#DCE4F0] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0B1936]" />
            <h2 className="text-lg font-display font-semibold text-[#0B1936]">{t.cart.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cart"
            className="p-2 rounded-lg text-slate-500 hover:bg-[#EEF3FA] hover:text-[#0B1936]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {STORE_COMING_SOON || items.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-sm font-semibold text-[#B88933]">
                {STORE_COMING_SOON ? t.product.comingSoon : t.cart.empty}
              </p>
              {STORE_COMING_SOON && (
                <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
                  {t.product.comingSoonNote}
                </p>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-sm font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            items.map((item) => {
              const unit = item.discountPrice ?? item.price;
              const name = lang === 'as' ? item.nameAs : item.nameEn;
              return (
                <div
                  key={item.productId}
                  className="flex gap-4 pb-4 border-b border-[#DCE4F0] last:border-b-0"
                >
                  <img
                    src={item.image}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-lg object-cover bg-[#EEF3FA] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[#0B1936] line-clamp-2">{name}</h3>
                    <div className="mt-1 text-xs text-slate-500 font-mono-num">
                      {item.sku} · {formatINR(unit)}
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#DCE4F0] rounded-lg">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-slate-600 hover:bg-[#EEF3FA]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-mono-num font-medium text-[#0B1936]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-slate-600 hover:bg-[#EEF3FA] disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-[#0B1936] font-mono-num">
                          {formatINR(unit * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemove(item.productId)}
                          aria-label={t.cart.remove}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {!STORE_COMING_SOON && items.length > 0 && (
          <div className="p-6 border-t border-[#DCE4F0] bg-[#F7F9FC] space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t.cart.subtotal}</span>
              <span className="text-lg font-semibold text-[#0B1936] font-mono-num">
                {formatINR(subtotal)}
              </span>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCheckout();
                }}
                className="w-full rounded-lg bg-[#D4AF37] py-3 px-4 text-sm font-semibold text-[#0B1936] hover:bg-[#E0BE53] transition-colors"
              >
                {lang === 'as' ? 'এতিয়াই কিনক · Buy Now' : 'Buy Now · Proceed to Checkout'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg border border-[#DCE4F0] bg-white py-2.5 px-4 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA] transition-colors"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
