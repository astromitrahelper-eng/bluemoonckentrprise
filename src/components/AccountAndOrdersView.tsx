import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  formatINR,
  getStatusLabel,
  ORDER_STATUS_FLOW,
  translations,
} from '../i18n/translations';
import { downloadOrderInvoiceHtml } from '../lib/exportUtils';
import {
  cancelCustomerOrder,
  removeAddress,
  saveAddress,
  updateUserPreferences,
} from '../lib/firestoreService';
import {
  CustomerAddress,
  Lang,
  Order,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/store';
import { ProductCard } from './ProductCard';

interface AccountAndOrdersViewProps {
  lang: Lang;
  initialTab: 'profile' | 'orders' | 'addresses' | 'wishlist';
  userUid: string | null;
  userEmail: string | null;
  profile: UserProfile | null;
  addresses: CustomerAddress[];
  orders: Order[];
  products: Product[];
  wishlistIds: string[];
  settings: StoreSettings;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onSelectProduct: (slug: string) => void;
  onOrdersRefresh: () => void;
}

export const AccountAndOrdersView: React.FC<AccountAndOrdersViewProps> = ({
  lang,
  initialTab,
  userUid,
  userEmail,
  profile,
  addresses,
  orders,
  products,
  wishlistIds,
  settings,
  onSignIn,
  onSignOut,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onSelectProduct,
  onOrdersRefresh,
}) => {
  const t = translations[lang];
  const [tab, setTab] = useState(initialTab);
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    fullName: profile?.displayName || '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    district: '',
    state: 'Assam',
    pinCode: '',
  });

  if (!userUid) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-5">
        <UserIcon className="w-10 h-10 mx-auto text-[#0B1936]" />
        <h1 className="font-display text-3xl font-semibold text-[#0B1936]">{t.nav.account}</h1>
        <p className="text-sm text-slate-600">{t.checkout.signInRequired}</p>
        <button
          type="button"
          onClick={onSignIn}
          className="rounded-lg bg-[#0B1936] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#132954]"
        >
          {t.account.signIn}
        </button>
      </div>
    );
  }

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id) && p.isActive);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaved(false);
    await updateUserPreferences(
      userUid,
      { displayName: displayName.trim() || profile?.displayName || 'Customer' },
      phone.trim() || undefined
    );
    setProfileSaved(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(addrForm.pinCode.trim())) return;
    await saveAddress(userUid, {
      id: `addr_${Date.now()}`,
      userId: userUid,
      fullName: addrForm.fullName.trim(),
      phone: addrForm.phone.trim(),
      line1: addrForm.line1.trim(),
      line2: addrForm.line2.trim(),
      city: addrForm.city.trim(),
      district: addrForm.district.trim(),
      state: addrForm.state.trim(),
      pinCode: addrForm.pinCode.trim(),
      isDefault: addresses.length === 0,
    });
    setShowAddrForm(false);
    setAddrForm({
      fullName: profile?.displayName || '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      district: '',
      state: 'Assam',
      pinCode: '',
    });
  };

  const handleCancelOrder = async (orderId: string) => {
    await cancelCustomerOrder(orderId);
    onOrdersRefresh();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DCE4F0] pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0B1936]">{t.nav.account}</h1>
          <p className="text-xs text-slate-500 mt-1">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 rounded-lg border border-[#DCE4F0] bg-white px-4 py-2 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA] self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t.account.signOut}</span>
        </button>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#EEF3FA] border border-[#DCE4F0]">
        {(
          [
            ['orders', t.account.orders, Package],
            ['profile', t.account.profile, UserIcon],
            ['addresses', t.account.addresses, MapPin],
            ['wishlist', `${t.account.wishlist} (${wishlistProducts.length})`, Heart],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === key ? 'bg-[#0B1936] text-white' : 'text-[#0B1936] hover:bg-white/70'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#DCE4F0] p-10 text-center text-sm text-slate-600">
              {t.account.noOrders}
            </div>
          ) : (
            orders.map((order) => {
              const flowIndex = ORDER_STATUS_FLOW.indexOf(order.orderStatus);
              const canCancel =
                order.orderStatus === 'Pending' || order.orderStatus === 'Confirmed';

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCE4F0] pb-4">
                    <div>
                      <div className="text-sm font-mono-num font-semibold text-[#0B1936]">
                        #{order.orderNumber}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {order.paymentMethod} · {order.paymentStatus.toUpperCase()} ·{' '}
                        {getStatusLabel(order.orderStatus, lang)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-mono-num font-semibold text-[#0B1936] mr-2">
                        {formatINR(order.finalTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadOrderInvoiceHtml(
                            order,
                            lang,
                            settings.businessAddress,
                            settings.domain
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4F0] px-3 py-1.5 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t.account.downloadInvoice}</span>
                      </button>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order.id)}
                          className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          {t.account.cancelOrder}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Visual 7-step tracking progression */}
                  {flowIndex >= 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 pt-1">
                      {ORDER_STATUS_FLOW.map((step, idx) => {
                        const reached = idx <= flowIndex;
                        return (
                          <div
                            key={step}
                            className={`rounded-lg px-2.5 py-2 text-[11px] border text-center ${
                              reached
                                ? 'bg-[#0B1936] text-white border-[#0B1936]'
                                : 'bg-[#F7F9FC] text-slate-400 border-[#DCE4F0]'
                            }`}
                          >
                            {getStatusLabel(step, lang)}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(order.courierName || order.trackingNumber) && (
                    <div className="rounded-lg bg-[#EEF3FA] px-4 py-2.5 text-xs text-[#0B1936] flex flex-wrap gap-4">
                      {order.courierName && (
                        <span>
                          <strong>{t.account.courier}:</strong> {order.courierName}
                        </span>
                      )}
                      {order.trackingNumber && (
                        <span className="font-mono-num">
                          <strong>{t.account.trackingNumber}:</strong> {order.trackingNumber}
                        </span>
                      )}
                      {order.estimatedDelivery && (
                        <span>
                          <strong>{t.account.estimatedDelivery}:</strong> {order.estimatedDelivery}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="divide-y divide-[#DCE4F0] text-sm">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          {lang === 'as' ? it.nameAs : it.nameEn} ×{' '}
                          <span className="font-mono-num">{it.quantity}</span>
                        </span>
                        <span className="font-mono-num font-medium text-[#0B1936]">
                          {formatINR(it.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Profile Tab */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-xl border border-[#DCE4F0] p-6 max-w-lg space-y-4"
        >
          <div>
            <label className="block text-xs text-slate-600 mb-1">
              {lang === 'as' ? 'প্ৰদৰ্শন নাম' : 'Display Name'}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">{t.checkout.phone}</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91..."
              className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
            />
          </div>
          {profileSaved && (
            <p className="text-xs text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{lang === 'as' ? 'প্ৰ’ফাইল সংৰক্ষিত হ’ল।' : 'Profile updated.'}</span>
            </p>
          )}
          <button
            type="submit"
            className="rounded-lg bg-[#0B1936] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#132954]"
          >
            {t.account.saveProfile}
          </button>
        </form>
      )}

      {/* Addresses Tab */}
      {tab === 'addresses' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setShowAddrForm((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white"
          >
            <Plus className="w-4 h-4" />
            <span>{t.checkout.addNewAddress}</span>
          </button>

          {showAddrForm && (
            <form
              onSubmit={handleSaveAddress}
              className="bg-white rounded-xl border border-[#DCE4F0] p-6 max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <input
                type="text"
                required
                placeholder={t.checkout.fullName}
                value={addrForm.fullName}
                onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
              />
              <input
                type="tel"
                required
                placeholder={t.checkout.phone}
                value={addrForm.phone}
                onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
              />
              <input
                type="text"
                required
                placeholder={t.checkout.line1}
                value={addrForm.line1}
                onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                className="sm:col-span-2 rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder={t.checkout.city}
                required
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder={t.checkout.district}
                required
                value={addrForm.district}
                onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })}
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder={t.checkout.state}
                required
                value={addrForm.state}
                onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder={t.checkout.pinCode}
                required
                maxLength={6}
                value={addrForm.pinCode}
                onChange={(e) =>
                  setAddrForm({ ...addrForm, pinCode: e.target.value.replace(/\D/g, '') })
                }
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
              />
              <button
                type="submit"
                className="sm:col-span-2 rounded-lg bg-[#0B1936] py-2.5 text-xs font-medium text-white"
              >
                {t.checkout.saveAddress}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white rounded-xl border border-[#DCE4F0] p-5 flex justify-between gap-4"
              >
                <div className="text-sm space-y-1">
                  <div className="font-semibold text-[#0B1936]">{addr.fullName}</div>
                  <div className="text-xs text-slate-600">{addr.line1}</div>
                  <div className="text-xs text-slate-600">
                    {addr.city}, {addr.district}, {addr.state} -{' '}
                    <span className="font-mono-num">{addr.pinCode}</span>
                  </div>
                  <div className="text-xs font-mono-num text-slate-500">{addr.phone}</div>
                </div>
                <button
                  type="button"
                  onClick={() => removeAddress(userUid, addr.id)}
                  className="text-slate-400 hover:text-rose-600 self-start p-1"
                  aria-label="Delete address"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Wishlist Tab */}
      {tab === 'wishlist' && (
        <div>
          {wishlistProducts.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#DCE4F0] p-10 text-center text-sm text-slate-600">
              {t.account.noWishlist}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  isWishlisted
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
