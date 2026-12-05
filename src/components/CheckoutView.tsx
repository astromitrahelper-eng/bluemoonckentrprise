import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { formatINR, translations } from '../i18n/translations';
import {
  createOrderWithStockUpdate,
  saveAddress,
} from '../lib/firestoreService';
import {
  CartItem,
  Coupon,
  CustomerAddress,
  Lang,
  Order,
  PaymentMethod,
  Product,
  ShippingRule,
  StoreSettings,
} from '../types/store';

interface CheckoutViewProps {
  lang: Lang;
  items: CartItem[];
  products: Product[];
  coupons: Coupon[];
  shippingRules: ShippingRule[];
  settings: StoreSettings;
  addresses: CustomerAddress[];
  userUid: string | null;
  userName: string | null;
  userEmail: string | null;
  onSignIn: () => void;
  onOrderPlaced: (order: Order) => void;
  onClearCart: () => void;
  onBackToShop: () => void;
  onOpenChat?: () => void;
}

const UPI_QR_IMAGE_PATH = '/assets/aistudio/Screenshot_20261124-150319_2_261a7494.jpg';
const DEFAULT_UPI_ID = 'my-astroai@ptaxis';

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  lang,
  items,
  products,
  coupons,
  shippingRules,
  settings,
  addresses,
  userUid,
  userName,
  userEmail,
  onSignIn,
  onOrderPlaced,
  onClearCart,
  onBackToShop,
  onOpenChat,
}) => {
  const t = translations[lang];
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    addresses.find((a) => a.isDefault)?.id || addresses[0]?.id || 'new'
  );
  const [fullName, setFullName] = useState(userName || '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Assam');
  const [pinCode, setPinCode] = useState('');
  const [saveNewAddr, setSaveNewAddr] = useState(true);

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const activeUpiId = (settings.upiId || DEFAULT_UPI_ID).trim();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    settings.upiEnabled ? 'UPI' : 'COD'
  );
  const [upiRef, setUpiRef] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldError, setFieldError] = useState<'address' | 'upi' | null>(null);

  const addressSectionRef = useRef<HTMLDivElement | null>(null);
  const upiSectionRef = useRef<HTMLDivElement | null>(null);
  const upiInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (selectedAddressId === 'new' && addresses.length > 0 && !line1.trim()) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      if (def) setSelectedAddressId(def.id);
    }
  }, [addresses, selectedAddressId, line1]);

  useEffect(() => {
    if (userName && !fullName.trim()) {
      setFullName(userName);
    }
  }, [userName, fullName]);

  const handleCopyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(activeUpiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const activeAddress =
    selectedAddressId !== 'new' ? addresses.find((a) => a.id === selectedAddressId) : null;

  const effectivePin = activeAddress ? activeAddress.pinCode : pinCode;

  const subtotal = items.reduce(
    (sum, item) => sum + (item.discountPrice ?? item.price) * item.quantity,
    0
  );

  const discountAmount = appliedCoupon
    ? Math.min(
        appliedCoupon.type === 'percent'
          ? Math.round((subtotal * appliedCoupon.value) / 100)
          : appliedCoupon.value,
        appliedCoupon.maxDiscount || subtotal
      )
    : 0;

  const afterDiscount = Math.max(0, subtotal - discountAmount);

  const matchedRule = (() => {
    if (!/^[1-9][0-9]{5}$/.test(effectivePin)) return shippingRules[0];
    const prefix = effectivePin.slice(0, 2);
    return (
      shippingRules.find((r) =>
        r.pinPrefixes
          .split(',')
          .map((s) => s.trim())
          .includes(prefix)
      ) ||
      shippingRules.find((r) => r.pinPrefixes.trim() === '*') ||
      shippingRules[0]
    );
  })();

  const isServiceable = matchedRule ? matchedRule.isServiceable : true;
  const deliveryCharge =
    matchedRule && afterDiscount < matchedRule.freeShippingAbove ? matchedRule.baseCharge : 0;
  const finalTotal = afterDiscount + deliveryCharge;

  const handleApplyCoupon = () => {
    setCouponFeedback(null);
    const code = couponCode.trim().toUpperCase();
    if (!code) {
      setCouponFeedback({
        type: 'error',
        text: lang === 'as' ? 'অনুগ্ৰহ কৰি কুপন ক’ড লিখক।' : 'Please enter a coupon code.',
      });
      return;
    }
    const found = coupons.find((c) => {
      if (c.code.toUpperCase() !== code || !c.isActive) return false;
      if (c.expiresAt) {
        const expiry = new Date(`${c.expiresAt}T23:59:59`);
        if (!Number.isNaN(expiry.getTime()) && expiry < new Date()) return false;
      }
      return true;
    });
    if (!found) {
      setAppliedCoupon(null);
      setCouponFeedback({
        type: 'error',
        text:
          lang === 'as' ? 'অবৈধ বা ম্যাদ উকলি যোৱা কুপন ক’ড।' : 'Invalid or expired coupon code.',
      });
      return;
    }
    if (subtotal < found.minOrderAmount) {
      setAppliedCoupon(null);
      setCouponFeedback({
        type: 'error',
        text:
          lang === 'as'
            ? `এই কুপনৰ বাবে ন্যূনতম ${formatINR(found.minOrderAmount)} অৰ্ডাৰ প্ৰয়োজন।`
            : `Minimum order of ${formatINR(found.minOrderAmount)} required for this coupon.`,
      });
      return;
    }
    setAppliedCoupon(found);
    setCouponFeedback({
      type: 'success',
      text: lang === 'as' ? 'কুপন সফলতাৰে প্ৰয়োগ কৰা হ’ল।' : 'Coupon applied successfully.',
    });
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponFeedback(null);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldError(null);
    if (!userUid || !userEmail) {
      onSignIn();
      return;
    }
    if (items.length === 0) return;
    if (!isServiceable) {
      setFieldError('address');
      setErrorMsg(
        lang === 'as'
          ? 'নিৰ্বাচিত পিন ক’ডত বৰ্তমান ডেলিভাৰী উপলব্ধ নহয়।'
          : 'Selected PIN code is currently unserviceable.'
      );
      addressSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const shippingAddress = activeAddress
      ? {
          fullName: activeAddress.fullName,
          phone: activeAddress.phone,
          line1: activeAddress.line1,
          line2: activeAddress.line2 || '',
          city: activeAddress.city,
          district: activeAddress.district,
          state: activeAddress.state,
          pinCode: activeAddress.pinCode,
        }
      : {
          fullName: fullName.trim(),
          phone: phone.trim(),
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          district: district.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
        };

    if (
      shippingAddress.fullName.length < 2 ||
      shippingAddress.phone.length < 8 ||
      shippingAddress.line1.length < 3 ||
      shippingAddress.city.length < 2 ||
      !/^[1-9][0-9]{5}$/.test(shippingAddress.pinCode)
    ) {
      setFieldError('address');
      setErrorMsg(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি সম্পূৰ্ণ নাম, ফোন, ঠিকনা, চহৰ আৰু ৬-অংকৰ পিন ক’ড পূৰণ কৰক।'
          : 'Please complete a valid name, phone, address, city, and 6-digit Indian PIN code.'
      );
      addressSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (paymentMethod === 'UPI' && upiRef.trim().length < 6) {
      setFieldError('upi');
      setErrorMsg(
        lang === 'as'
          ? 'UPI-ৰ দ্বাৰা পৰিশোধ কৰি আপোনাৰ UTR / ট্ৰাঞ্জেকচন ৰেফাৰেন্স নম্বৰ লিখক (বা কেছ অন ডেলিভাৰী বাছনি কৰক)।'
          : 'Please enter your UPI UTR / transaction reference number (or choose Cash on Delivery).'
      );
      return;
    }

    setSubmitting(true);

    try {
      if (!activeAddress && saveNewAddr) {
        const addrId = `addr_${Date.now()}`;
        await saveAddress(userUid, {
          id: addrId,
          userId: userUid,
          ...shippingAddress,
          isDefault: addresses.length === 0,
        });
      }

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const orderNumber = `BM-${new Date().getFullYear().toString().slice(-2)}${String(
        Date.now()
      ).slice(-6)}`;

      const orderItems = items.map((it) => {
        const unit = it.discountPrice ?? it.price;
        return {
          productId: it.productId,
          sku: it.sku,
          nameEn: it.nameEn,
          nameAs: it.nameAs,
          unitPrice: unit,
          quantity: it.quantity,
          lineTotal: unit * it.quantity,
          image: it.image,
        };
      });

      const orderPayload: Omit<Order, 'createdAt' | 'updatedAt'> = {
        id: orderId,
        orderNumber,
        userId: userUid,
        customerName: shippingAddress.fullName,
        customerEmail: userEmail,
        customerPhone: shippingAddress.phone,
        shippingAddress,
        items: orderItems,
        subtotal,
        discountAmount,
        ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
        deliveryCharge,
        finalTotal,
        paymentMethod,
        paymentStatus: 'pending',
        ...(paymentMethod === 'UPI' ? { paymentReference: `UPI_UTR:${upiRef.trim()}` } : {}),
        orderStatus: 'Pending',
        courierName: matchedRule?.courierPartner || '',
        estimatedDelivery: matchedRule?.estimatedDays || '',
      };

      await createOrderWithStockUpdate(orderPayload, products);
      fetch('/api/telegram/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'order_alert',
          orderNumber,
          customerName: shippingAddress.fullName,
          city: `${shippingAddress.city} (${shippingAddress.pinCode})`,
          finalTotal,
          paymentMethod,
        }),
      }).catch(() => {});
      onClearCart();
      onOrderPlaced(orderPayload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#0B1936]">{t.checkout.title}</h1>
        <p className="text-sm text-slate-600">{t.cart.empty}</p>
        <button
          type="button"
          onClick={onBackToShop}
          className="rounded-lg bg-[#0B1936] px-5 py-2.5 text-sm font-medium text-white"
        >
          {t.cart.continueShopping}
        </button>
      </div>
    );
  }

  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
    settings.storeName
  )}&am=${finalTotal}&cu=INR&tn=${encodeURIComponent('Bluemoon Crystal Order')}`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1936]">
          {t.checkout.title}
        </h1>
        {onOpenChat && (
          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#B88933]" />
            <span>{lang === 'as' ? 'সহায় লওক · Chat Now' : 'Need Help? Chat Now'}</span>
          </button>
        )}
      </div>

      {!userUid ? (
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-8 text-center space-y-4 max-w-lg mx-auto">
          <Lock className="w-8 h-8 mx-auto text-[#0B1936]" />
          <p className="text-sm text-slate-700">{t.checkout.signInRequired}</p>
          <button
            type="button"
            onClick={onSignIn}
            className="rounded-lg bg-[#0B1936] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#132954]"
          >
            {t.account.signIn}
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Address & Payment */}
          <div className="lg:col-span-7 space-y-6">
            {/* Shipping Address */}
            <div
              ref={addressSectionRef}
              className={`bg-white rounded-xl border p-6 space-y-4 ${
                fieldError === 'address' ? 'border-rose-400 ring-2 ring-rose-100' : 'border-[#DCE4F0]'
              }`}
            >
              <h2 className="text-lg font-semibold text-[#0B1936]">{t.checkout.shippingAddress}</h2>

              {addresses.length > 0 && (
                <div className="space-y-2">
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                        selectedAddressId === addr.id
                          ? 'border-[#0B1936] bg-[#EEF3FA]'
                          : 'border-[#DCE4F0]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="savedAddr"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 accent-[#0B1936]"
                      />
                      <div className="text-sm">
                        <div className="font-semibold text-[#0B1936]">
                          {addr.fullName} · <span className="font-mono-num">{addr.phone}</span>
                        </div>
                        <div className="text-slate-600 text-xs mt-0.5">
                          {addr.line1}, {addr.city}, {addr.district}, {addr.state} -{' '}
                          <span className="font-mono-num">{addr.pinCode}</span>
                        </div>
                      </div>
                    </label>
                  ))}
                  <label
                    className={`flex items-center gap-3 p-3.5 rounded-lg border cursor-pointer ${
                      selectedAddressId === 'new'
                        ? 'border-[#0B1936] bg-[#EEF3FA]'
                        : 'border-[#DCE4F0]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="savedAddr"
                      checked={selectedAddressId === 'new'}
                      onChange={() => setSelectedAddressId('new')}
                      className="accent-[#0B1936]"
                    />
                    <span className="text-sm font-medium text-[#0B1936]">
                      {t.checkout.addNewAddress}
                    </span>
                  </label>
                </div>
              )}

              {(selectedAddressId === 'new' || addresses.length === 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.fullName}</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.phone}</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.line1}</label>
                    <input
                      type="text"
                      required
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.line2}</label>
                    <input
                      type="text"
                      value={line2}
                      onChange={(e) => setLine2(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.city}</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.district}</label>
                    <input
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.state}</label>
                    <input
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">{t.checkout.pinCode}</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                      className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={saveNewAddr}
                      onChange={(e) => setSaveNewAddr(e.target.checked)}
                      className="accent-[#0B1936]"
                    />
                    <span>{t.checkout.saveAddress}</span>
                  </label>
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div
              ref={upiSectionRef}
              className={`bg-white rounded-xl border p-6 space-y-4 ${
                fieldError === 'upi' ? 'border-rose-400 ring-2 ring-rose-100' : 'border-[#DCE4F0]'
              }`}
            >
              <h2 className="text-lg font-semibold text-[#0B1936]">{t.checkout.paymentMethod}</h2>

              <div className="space-y-2.5">
                {settings.upiEnabled && (
                  <div
                    className={`p-3.5 rounded-lg border ${
                      paymentMethod === 'UPI' ? 'border-[#0B1936] bg-[#EEF3FA]' : 'border-[#DCE4F0]'
                    }`}
                  >
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="radio"
                        name="payMethod"
                        checked={paymentMethod === 'UPI'}
                        onChange={() => {
                          setPaymentMethod('UPI');
                          setErrorMsg('');
                          setFieldError(null);
                        }}
                        className="accent-[#0B1936]"
                      />
                      <div className="flex items-center gap-2 text-sm font-medium text-[#0B1936]">
                        <QrCode className="w-4 h-4 text-[#B88933]" />
                        <span>{t.checkout.payUpi}</span>
                      </div>
                    </label>

                    {paymentMethod === 'UPI' && (
                      <div className="space-y-3 pt-3 pl-0 sm:pl-6">
                        <div className="bg-white border border-[#DCE4F0] rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
                          <img
                            src={UPI_QR_IMAGE_PATH}
                            alt={`UPI QR Code (${activeUpiId})`}
                            className="w-44 h-44 object-contain rounded-lg border border-[#DCE4F0] bg-white p-1.5 shrink-0"
                          />
                          <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                            <div className="text-xs text-slate-500">
                              {lang === 'as'
                                ? 'যিকোনো UPI এপ্প (GPay / PhonePe / Paytm) ৰে স্কেন কৰক বা UPI ID কপি কৰক:'
                                : 'Scan with any UPI app (GPay / PhonePe / Paytm) or copy the UPI ID:'}
                            </div>
                            <div className="flex items-center justify-between gap-2 bg-[#F7F9FC] border border-[#DCE4F0] rounded-lg px-3 py-2">
                              <span className="text-xs sm:text-sm font-mono-num font-semibold text-[#0B1936] break-all">
                                {activeUpiId}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyUpiId}
                                className="inline-flex items-center gap-1 rounded-md border border-[#DCE4F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B1936] hover:bg-[#EEF3FA] shrink-0"
                              >
                                {copiedUpi ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>{lang === 'as' ? 'কপি হ’ল' : 'Copied'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>{lang === 'as' ? 'কপি' : 'Copy'}</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                              <div className="text-xs font-mono-num text-[#0B1936]">
                                {lang === 'as' ? 'পৰিশোধৰ পৰিমাণ:' : 'Amount to Pay:'}{' '}
                                <span className="font-semibold">{formatINR(finalTotal)}</span>
                              </div>
                              <a
                                href={upiDeepLink}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1936] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#132954]"
                              >
                                <Smartphone className="w-3.5 h-3.5 text-[#D4AF37]" />
                                <span>
                                  {lang === 'as' ? 'UPI এপ্পত পৰিশোধ কৰক' : 'Pay via UPI App'}
                                </span>
                              </a>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="upi-utr-input"
                            className="block text-xs font-semibold text-[#0B1936]"
                          >
                            {t.checkout.upiInstructions}
                          </label>
                          <input
                            ref={upiInputRef}
                            id="upi-utr-input"
                            type="text"
                            value={upiRef}
                            onChange={(e) => {
                              setUpiRef(e.target.value);
                              if (fieldError === 'upi' && e.target.value.trim().length >= 6) {
                                setFieldError(null);
                                setErrorMsg('');
                              }
                            }}
                            placeholder={t.checkout.upiRefPlaceholder}
                            className={`w-full rounded-lg border bg-white px-3 py-2.5 text-sm font-mono-num focus:outline-none ${
                              fieldError === 'upi'
                                ? 'border-rose-500 ring-2 ring-rose-200'
                                : 'border-[#DCE4F0] focus:border-[#0B1936]'
                            }`}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {settings.codEnabled && (
                  <label
                    className={`flex items-center gap-3 p-3.5 rounded-lg border cursor-pointer ${
                      paymentMethod === 'COD' ? 'border-[#0B1936] bg-[#EEF3FA]' : 'border-[#DCE4F0]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payMethod"
                      checked={paymentMethod === 'COD'}
                      onChange={() => {
                        setPaymentMethod('COD');
                        if (fieldError === 'upi') {
                          setFieldError(null);
                          setErrorMsg('');
                        }
                      }}
                      className="accent-[#0B1936]"
                    />
                    <span className="text-sm font-medium text-[#0B1936]">{t.checkout.payCod}</span>
                  </label>
                )}
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-500 pt-1">
                <ShieldCheck className="w-4 h-4 text-[#0B1936] shrink-0 mt-0.5" />
                <span>{t.checkout.paymentVerifiedNote}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-5 sticky top-24">
              <h2 className="text-lg font-semibold text-[#0B1936]">
                {lang === 'as' ? 'অৰ্ডাৰৰ সাৰাংশ' : 'Order Summary'}
              </h2>

              <div className="divide-y divide-[#DCE4F0] max-h-64 overflow-y-auto">
                {items.map((it) => (
                  <div key={it.productId} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[#0B1936] truncate">
                        {lang === 'as' ? it.nameAs : it.nameEn}
                      </div>
                      <div className="text-xs text-slate-500 font-mono-num">
                        {it.quantity} × {formatINR(it.discountPrice ?? it.price)}
                      </div>
                    </div>
                    <div className="font-mono-num font-semibold text-[#0B1936] shrink-0">
                      {formatINR((it.discountPrice ?? it.price) * it.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon Input */}
              <div className="pt-2 border-t border-[#DCE4F0] space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value);
                      if (couponFeedback) setCouponFeedback(null);
                    }}
                    placeholder={t.cart.couponPlaceholder}
                    className="flex-1 rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs uppercase font-mono-num"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{lang === 'as' ? 'আঁতৰাওক' : 'Remove'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={!couponCode.trim()}
                      className="rounded-lg border border-[#DCE4F0] bg-[#EEF3FA] px-3.5 py-2 text-xs font-semibold text-[#0B1936] hover:bg-[#DCE4F0] disabled:opacity-50"
                    >
                      {t.cart.applyCoupon}
                    </button>
                  )}
                </div>
                {couponFeedback && (
                  <p
                    className={`text-xs flex items-center gap-1.5 ${
                      couponFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {couponFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    )}
                    <span>{couponFeedback.text}</span>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#DCE4F0] space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">{t.cart.subtotal}</span>
                  <span className="font-mono-num">{formatINR(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{t.cart.discount}</span>
                    <span className="font-mono-num">-{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">{t.cart.delivery}</span>
                  <span className="font-mono-num">
                    {deliveryCharge === 0 ? t.cart.free : formatINR(deliveryCharge)}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#DCE4F0] text-base font-semibold text-[#0B1936]">
                  <span>{t.cart.total}</span>
                  <span className="font-mono-num">{formatINR(finalTotal)}</span>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  {fieldError === 'upi' && paymentMethod === 'UPI' && (
                    <div className="space-y-2 pt-1 border-t border-rose-200/80">
                      <input
                        type="text"
                        value={upiRef}
                        onChange={(e) => {
                          setUpiRef(e.target.value);
                          if (e.target.value.trim().length >= 6) {
                            setFieldError(null);
                            setErrorMsg('');
                          }
                        }}
                        placeholder={t.checkout.upiRefPlaceholder}
                        className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-mono-num text-[#0B1936] focus:outline-none focus:border-[#0B1936]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          upiSectionRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                          });
                          setTimeout(() => upiInputRef.current?.focus(), 350);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B1936] underline"
                      >
                        <ArrowUp className="w-3 h-3" />
                        <span>
                          {lang === 'as'
                            ? 'ওপৰত UPI QR ক’ড আৰু ID চাওক'
                            : 'View UPI QR Code & ID above'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#0B1936] py-3.5 px-4 text-sm font-semibold text-white hover:bg-[#132954] disabled:opacity-50 transition-colors"
              >
                {submitting ? t.checkout.processing : t.checkout.placeOrder}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
