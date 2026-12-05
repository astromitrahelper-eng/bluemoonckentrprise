import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CreditCard,
  ExternalLink,
  FolderTree,
  Globe,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  Send,
  Settings,
  ShoppingCart,
  Tag,
  Trash2,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { GENERATED_IMAGES } from '../data/seedCatalog';
import { formatINR, getStatusLabel, translations } from '../i18n/translations';
import { downloadOrderInvoiceHtml } from '../lib/exportUtils';
import {
  adminAssignRole,
  adminDeleteCategory,
  adminDeleteCoupon,
  adminDeleteProduct,
  adminDeleteReview,
  adminDeleteShippingRule,
  adminResolveInquiry,
  adminRevokeRole,
  adminSaveCategory,
  adminSaveCoupon,
  adminSaveProduct,
  adminSaveShippingRule,
  adminSaveStoreSettings,
  adminToggleReviewApproval,
  adminUpdateOrder,
} from '../lib/firestoreService';
import {
  AdminRole,
  AuditLog,
  Category,
  CategoryGroup,
  Coupon,
  ExpenseEntry,
  InventoryLedgerEntry,
  Lang,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Review,
  ShippingRule,
  StoreSettings,
  SupportInquiry,
  UserProfile,
} from '../types/store';
import { AdminAccountingAndReports } from './AdminAccountingAndReports';

interface AdminDashboardProps {
  lang: Lang;
  products: Product[];
  categories: Category[];
  orders: Order[];
  customers: UserProfile[];
  admins: AdminRole[];
  coupons: Coupon[];
  reviews: Review[];
  shippingRules: ShippingRule[];
  ledger: InventoryLedgerEntry[];
  expenses: ExpenseEntry[];
  inquiries: SupportInquiry[];
  auditLogs: AuditLog[];
  settings: StoreSettings;
}

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'accounting'
  | 'payments'
  | 'shipping'
  | 'coupons'
  | 'reviews'
  | 'reports'
  | 'cms'
  | 'language'
  | 'telegram'
  | 'settings';

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned / Refunded',
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  lang,
  products,
  categories,
  orders,
  customers,
  admins,
  coupons,
  reviews,
  shippingRules,
  ledger,
  expenses,
  inquiries,
  auditLogs,
  settings,
}) => {
  const t = translations[lang];
  const [section, setSection] = useState<AdminSection>('overview');

  // Product Form State
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [showProdForm, setShowProdForm] = useState(false);

  // Category Form State
  const [catForm, setCatForm] = useState<Omit<Category, 'createdAt' | 'updatedAt'>>({
    id: '',
    slug: '',
    parentGroup: 'crystals',
    nameEn: '',
    nameAs: '',
    descriptionEn: '',
    descriptionAs: '',
    imageUrl: GENERATED_IMAGES.amethyst,
    displayOrder: categories.length + 1,
    isActive: true,
  });

  // Order Edit Modal State
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderFilter, setOrderFilter] = useState<string>('ALL');

  // Shipping Form State
  const [shipForm, setShipForm] = useState<Omit<ShippingRule, 'updatedAt'>>({
    id: '',
    zoneNameEn: '',
    zoneNameAs: '',
    pinPrefixes: '',
    baseCharge: 80,
    freeShippingAbove: 1999,
    estimatedDays: 'Confirmed upon courier dispatch',
    courierPartner: 'India Post / BlueDart',
    isServiceable: true,
  });

  // Coupon Form State
  const [cpnForm, setCpnForm] = useState<Omit<Coupon, 'createdAt' | 'updatedAt'>>({
    id: '',
    code: '',
    type: 'percent',
    value: 10,
    minOrderAmount: 1000,
    maxDiscount: 500,
    isActive: true,
    expiresAt: '2027-12-31',
    usageCount: 0,
  });

  // CMS & Settings State
  const [cmsState, setCmsState] = useState<StoreSettings>(settings);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Role grant form
  const [roleUid, setRoleUid] = useState('');
  const [roleEmail, setRoleEmail] = useState('');
  const [roleType, setRoleType] = useState<AdminRole['role']>('manager');

  // Telegram bot status
  const [tgStatus, setTgStatus] = useState<{
    botUsername: string;
    botUrl: string;
    botConfigured: boolean;
    adminChatConfigured: boolean;
    webhookSecretConfigured: boolean;
  } | null>(null);
  const [tgActionFeedback, setTgActionFeedback] = useState('');
  const [tgBusy, setTgBusy] = useState(false);

  useEffect(() => {
    if (section === 'telegram') {
      fetch('/api/telegram/status')
        .then((r) => r.json())
        .then((d) => setTgStatus(d))
        .catch(() => {});
    }
  }, [section]);

  const kpis = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const getD = (o: Order) => {
      const c = o.createdAt as { toDate?: () => Date } | undefined;
      return c && typeof c.toDate === 'function' ? c.toDate() : new Date();
    };
    const valid = orders.filter(
      (o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Returned / Refunded'
    );
    const totalSales = valid.reduce((s, o) => s + o.finalTotal, 0);
    const todaySales = valid
      .filter((o) => getD(o) >= todayStart)
      .reduce((s, o) => s + o.finalTotal, 0);
    const monthlySales = valid
      .filter((o) => getD(o) >= monthStart)
      .reduce((s, o) => s + o.finalTotal, 0);

    return {
      totalSales,
      todaySales,
      monthlySales,
      totalOrders: orders.length,
      pendingOrders: orders.filter((o) => o.orderStatus === 'Pending').length,
      deliveredOrders: orders.filter((o) => o.orderStatus === 'Delivered').length,
      cancelledOrders: orders.filter((o) => o.orderStatus === 'Cancelled').length,
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStock: products.filter((p) => p.stockQuantity <= 5).length,
      inventoryValue: products.reduce(
        (s, p) => s + p.stockQuantity * (p.discountPrice ?? p.price),
        0
      ),
    };
  }, [orders, products, customers]);

  const openNewProductForm = () => {
    setEditingProd({
      id: `prod_${Date.now()}`,
      sku: `BM-${Date.now().toString().slice(-5)}`,
      slug: `crystal-${Date.now()}`,
      categoryId: categories[0]?.id || 'cat-natural-crystals',
      subcategory: 'Amethyst',
      nameEn: '',
      nameAs: '',
      descriptionEn: 'Natural crystal specimen selected by Bluemoon CK Enterprises.',
      descriptionAs: 'ব্লুমুন চি কে এণ্টাৰপ্ৰাইজেছৰ দ্বাৰা নিৰ্বাচিত প্ৰাকৃতিক স্ফটিক।',
      price: 1500,
      discountPrice: 1290,
      stockQuantity: 10,
      soldStock: 0,
      weightGrams: 150,
      sizeText: '',
      material: 'Natural Mineral',
      origin: '',
      authenticityInfo: '',
      certificationInfo: '',
      shippingInfo: 'Dispatched with protective packaging.',
      images: [GENERATED_IMAGES.amethyst],
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      isActive: true,
      ratingAvg: 5,
      reviewCount: 0,
    });
    setShowProdForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd) return;
    const isNew = !products.some((p) => p.id === editingProd.id);
    await adminSaveProduct(editingProd, isNew);
    setShowProdForm(false);
    setEditingProd(null);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = catForm.id || `cat-${Date.now()}`;
    const isNew = !categories.some((c) => c.id === id);
    await adminSaveCategory(
      {
        ...catForm,
        id,
        slug: catForm.slug || id,
      },
      isNew
    );
    setCatForm({
      id: '',
      slug: '',
      parentGroup: 'crystals',
      nameEn: '',
      nameAs: '',
      descriptionEn: '',
      descriptionAs: '',
      imageUrl: GENERATED_IMAGES.amethyst,
      displayOrder: categories.length + 1,
      isActive: true,
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaved(false);
    await adminSaveStoreSettings({
      ...cmsState,
      razorpayEnabled: false,
    });
    setSettingsSaved(true);
  };

  const navItems: { id: AdminSection; label: string; Icon: React.FC<{ className?: string }> }[] = [
    { id: 'overview', label: t.admin.overview, Icon: LayoutDashboard },
    { id: 'products', label: t.admin.products, Icon: Package },
    { id: 'categories', label: t.admin.categories, Icon: FolderTree },
    { id: 'orders', label: t.admin.orders, Icon: ShoppingCart },
    { id: 'customers', label: t.admin.customers, Icon: Users },
    { id: 'accounting', label: t.admin.accounting, Icon: Wallet },
    { id: 'payments', label: t.admin.payments, Icon: CreditCard },
    { id: 'shipping', label: t.admin.shipping, Icon: Truck },
    { id: 'coupons', label: t.admin.coupons, Icon: Tag },
    { id: 'reviews', label: t.admin.reviews, Icon: MessageSquare },
    { id: 'reports', label: t.admin.reports, Icon: BarChart3 },
    { id: 'cms', label: t.admin.cms, Icon: BookOpen },
    { id: 'language', label: lang === 'as' ? 'ভাষা ব্যৱস্থাপনা' : 'Language', Icon: Globe },
    { id: 'telegram', label: 'Telegram Bot (@AstroMtra_bot)', Icon: Send },
    { id: 'settings', label: t.admin.settings, Icon: Settings },
  ];

  const filteredOrders =
    orderFilter === 'ALL' ? orders : orders.filter((o) => o.orderStatus === orderFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar */}
        <aside className="lg:w-64 shrink-0">
          <div className="bg-white rounded-xl border border-[#DCE4F0] p-3 space-y-1 sticky top-24">
            <div className="px-3 py-2 text-xs font-semibold text-slate-500 border-b border-[#DCE4F0] mb-2">
              {t.admin.title}
            </div>
            {navItems.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                  section === id
                    ? 'bg-[#0B1936] text-white'
                    : 'text-slate-700 hover:bg-[#EEF3FA] hover:text-[#0B1936]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl font-semibold text-[#0B1936]">
                {t.admin.overview}
              </h1>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {[
                  ['Total Sales', formatINR(kpis.totalSales)],
                  ["Today's Sales", formatINR(kpis.todaySales)],
                  ['Monthly Sales', formatINR(kpis.monthlySales)],
                  ['Inventory Retail Value', formatINR(kpis.inventoryValue)],
                  ['Total Orders', String(kpis.totalOrders)],
                  ['Pending Orders', String(kpis.pendingOrders)],
                  ['Delivered Orders', String(kpis.deliveredOrders)],
                  ['Cancelled Orders', String(kpis.cancelledOrders)],
                  ['Total Customers', String(kpis.totalCustomers)],
                  ['Total Products', String(kpis.totalProducts)],
                  ['Low Stock (<=5)', String(kpis.lowStock)],
                  ['Open Inquiries', String(inquiries.filter((i) => i.status === 'open').length)],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="bg-white rounded-xl border border-[#DCE4F0] p-4"
                  >
                    <div className="text-xs text-slate-500">{label}</div>
                    <div className="mt-1.5 text-xl font-mono-num font-semibold text-[#0B1936]">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* A. PRODUCT MANAGEMENT */}
          {section === 'products' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                  {t.admin.products}
                </h2>
                <button
                  type="button"
                  onClick={openNewProductForm}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
              </div>

              {showProdForm && editingProd && (
                <form
                  onSubmit={handleSaveProduct}
                  className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">English Name</label>
                      <input
                        type="text"
                        required
                        value={editingProd.nameEn}
                        onChange={(e) => setEditingProd({ ...editingProd, nameEn: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Assamese Name (অসমীয়া নাম)</label>
                      <input
                        type="text"
                        required
                        value={editingProd.nameAs}
                        onChange={(e) => setEditingProd({ ...editingProd, nameAs: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Category</label>
                      <select
                        value={editingProd.categoryId}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, categoryId: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameEn} / {c.nameAs}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Subcategory</label>
                      <input
                        type="text"
                        value={editingProd.subcategory || ''}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, subcategory: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">SKU</label>
                      <input
                        type="text"
                        required
                        value={editingProd.sku}
                        onChange={(e) => setEditingProd({ ...editingProd, sku: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Slug</label>
                      <input
                        type="text"
                        required
                        value={editingProd.slug}
                        onChange={(e) => setEditingProd({ ...editingProd, slug: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Price (₹)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={editingProd.price}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, price: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Discount Price (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editingProd.discountPrice ?? ''}
                        onChange={(e) =>
                          setEditingProd({
                            ...editingProd,
                            discountPrice: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Stock Quantity</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={editingProd.stockQuantity}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, stockQuantity: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Weight (grams)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={editingProd.weightGrams}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, weightGrams: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Material</label>
                      <input
                        type="text"
                        required
                        value={editingProd.material}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, material: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Size / Dimensions</label>
                      <input
                        type="text"
                        value={editingProd.sizeText || ''}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, sizeText: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Verified Origin</label>
                      <input
                        type="text"
                        value={editingProd.origin || ''}
                        onChange={(e) => setEditingProd({ ...editingProd, origin: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Certification Info</label>
                      <input
                        type="text"
                        value={editingProd.certificationInfo || ''}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, certificationInfo: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">
                        Image URLs (comma-separated)
                      </label>
                      <input
                        type="text"
                        required
                        value={editingProd.images.join(', ')}
                        onChange={(e) =>
                          setEditingProd({
                            ...editingProd,
                            images: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .slice(0, 8),
                          })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {Object.entries(GENERATED_IMAGES).map(([key, path]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              setEditingProd({
                                ...editingProd,
                                images: Array.from(new Set([...editingProd.images, path])).slice(0, 8),
                              })
                            }
                            className="text-[11px] px-2 py-1 rounded border border-[#DCE4F0] bg-[#F7F9FC] hover:bg-[#EEF3FA]"
                          >
                            + {key}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">English Description</label>
                      <textarea
                        rows={2}
                        required
                        value={editingProd.descriptionEn}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, descriptionEn: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">
                        Assamese Description (অসমীয়া বিৱৰণ)
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={editingProd.descriptionAs}
                        onChange={(e) =>
                          setEditingProd({ ...editingProd, descriptionAs: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-5 text-xs">
                    {(
                      [
                        ['isFeatured', 'Featured'],
                        ['isBestSeller', 'Best Seller'],
                        ['isNewArrival', 'New Arrival'],
                        ['isActive', 'Active Listing'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editingProd[field]}
                          onChange={(e) =>
                            setEditingProd({ ...editingProd, [field]: e.target.checked })
                          }
                          className="accent-[#0B1936]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0B1936] px-5 py-2 text-xs font-medium text-white"
                    >
                      Save Product
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProdForm(false);
                        setEditingProd(null);
                      }}
                      className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white rounded-xl border border-[#DCE4F0] overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F7F9FC] text-slate-600 border-b border-[#DCE4F0]">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">SKU</th>
                      <th className="text-left px-4 py-3 font-medium">Name</th>
                      <th className="text-right px-4 py-3 font-medium">Price</th>
                      <th className="text-right px-4 py-3 font-medium">Stock</th>
                      <th className="text-left px-4 py-3 font-medium">Flags</th>
                      <th className="text-right px-4 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F0]">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5 font-mono-num text-slate-500">{p.sku}</td>
                        <td className="px-4 py-2.5 font-medium text-[#0B1936]">
                          <div>{p.nameEn}</div>
                          <div className="text-slate-500">{p.nameAs}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-num">
                          {formatINR(p.discountPrice ?? p.price)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-num">{p.stockQuantity}</td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {[
                            p.isFeatured && 'Featured',
                            p.isBestSeller && 'Best Seller',
                            p.isNewArrival && 'New',
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Standard'}
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProd(p);
                              setShowProdForm(true);
                            }}
                            className="text-[#0B1936] font-medium hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => adminDeleteProduct(p.id)}
                            className="text-rose-600 hover:underline"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* B. CATEGORY MANAGEMENT */}
          {section === 'categories' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {t.admin.categories}
              </h2>
              <form
                onSubmit={handleSaveCategory}
                className="bg-white rounded-xl border border-[#DCE4F0] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <input
                  type="text"
                  required
                  placeholder="English Name"
                  value={catForm.nameEn}
                  onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Assamese Name"
                  value={catForm.nameAs}
                  onChange={(e) => setCatForm({ ...catForm, nameAs: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                />
                <select
                  value={catForm.parentGroup}
                  onChange={(e) =>
                    setCatForm({ ...catForm, parentGroup: e.target.value as CategoryGroup })
                  }
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                >
                  <option value="crystals">Natural Crystals</option>
                  <option value="gemstones">Gemstones</option>
                  <option value="rudraksha">Rudraksha</option>
                  <option value="bracelets">Crystal Bracelets</option>
                  <option value="mala">Mala &amp; Japa Beads</option>
                  <option value="accessories">Spiritual Accessories</option>
                </select>
                <input
                  type="text"
                  placeholder="Slug"
                  value={catForm.slug}
                  onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="English Description"
                  value={catForm.descriptionEn}
                  onChange={(e) => setCatForm({ ...catForm, descriptionEn: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Assamese Description"
                  value={catForm.descriptionAs}
                  onChange={(e) => setCatForm({ ...catForm, descriptionAs: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 rounded-lg bg-[#0B1936] py-2.5 text-xs font-medium text-white"
                >
                  {catForm.id ? 'Update Category' : 'Add Category'}
                </button>
              </form>

              <div className="bg-white rounded-xl border border-[#DCE4F0] divide-y divide-[#DCE4F0] text-sm">
                {categories.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-[#0B1936]">
                        {c.nameEn} · {c.nameAs}
                      </div>
                      <div className="text-xs text-slate-500">{c.parentGroup}</div>
                    </div>
                    <div className="flex gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setCatForm(c)}
                        className="text-[#0B1936] font-medium hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => adminDeleteCategory(c.id)}
                        className="text-rose-600 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* C. ORDER MANAGEMENT */}
          {section === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                  {t.admin.orders}
                </h2>
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs"
                >
                  <option value="ALL">All Orders ({orders.length})</option>
                  {ALL_ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {editingOrder && (
                <div className="bg-[#EEF3FA] rounded-xl border border-[#DCE4F0] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#0B1936]">
                      Update Order #{editingOrder.orderNumber}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingOrder(null)}
                      className="text-xs text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Order Status</label>
                      <select
                        value={editingOrder.orderStatus}
                        onChange={(e) =>
                          setEditingOrder({
                            ...editingOrder,
                            orderStatus: e.target.value as OrderStatus,
                          })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs"
                      >
                        {ALL_ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Payment Status</label>
                      <select
                        value={editingOrder.paymentStatus}
                        onChange={(e) =>
                          setEditingOrder({
                            ...editingOrder,
                            paymentStatus: e.target.value as PaymentStatus,
                          })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs"
                      >
                        <option value="pending">pending</option>
                        <option value="paid">paid</option>
                        <option value="failed">failed</option>
                        <option value="refunded">refunded</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Courier Name</label>
                      <input
                        type="text"
                        value={editingOrder.courierName || ''}
                        onChange={(e) =>
                          setEditingOrder({ ...editingOrder, courierName: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Tracking Number</label>
                      <input
                        type="text"
                        value={editingOrder.trackingNumber || ''}
                        onChange={(e) =>
                          setEditingOrder({ ...editingOrder, trackingNumber: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs font-mono-num"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-600 mb-1">
                        Delivery Estimate Note
                      </label>
                      <input
                        type="text"
                        value={editingOrder.estimatedDelivery || ''}
                        onChange={(e) =>
                          setEditingOrder({ ...editingOrder, estimatedDelivery: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminUpdateOrder(editingOrder.id, {
                        orderStatus: editingOrder.orderStatus,
                        paymentStatus: editingOrder.paymentStatus,
                        courierName: editingOrder.courierName || '',
                        trackingNumber: editingOrder.trackingNumber || '',
                        estimatedDelivery: editingOrder.estimatedDelivery || '',
                      });
                      setEditingOrder(null);
                    }}
                    className="rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white"
                  >
                    Save Order Update
                  </button>
                </div>
              )}

              <div className="bg-white rounded-xl border border-[#DCE4F0] overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F7F9FC] text-slate-600 border-b border-[#DCE4F0]">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">Order</th>
                      <th className="text-left px-4 py-3 font-medium">Customer</th>
                      <th className="text-right px-4 py-3 font-medium">Total</th>
                      <th className="text-left px-4 py-3 font-medium">Payment</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                      <th className="text-right px-4 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F0]">
                    {filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono-num font-semibold text-[#0B1936]">
                          #{o.orderNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#0B1936]">{o.customerName}</div>
                          <div className="text-slate-500">
                            {o.shippingAddress.city} ({o.shippingAddress.pinCode})
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-semibold">
                          {formatINR(o.finalTotal)}
                        </td>
                        <td className="px-4 py-3">
                          {o.paymentMethod} · {o.paymentStatus}
                        </td>
                        <td className="px-4 py-3">{getStatusLabel(o.orderStatus, lang)}</td>
                        <td className="px-4 py-3 text-right space-x-3">
                          <button
                            type="button"
                            onClick={() => setEditingOrder(o)}
                            className="text-[#0B1936] font-medium hover:underline"
                          >
                            Manage
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadOrderInvoiceHtml(
                                o,
                                lang,
                                settings.businessAddress,
                                settings.domain
                              )
                            }
                            className="text-slate-600 hover:underline"
                          >
                            Invoice
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* D. CUSTOMERS & RBAC */}
          {section === 'customers' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {t.admin.customers}
              </h2>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!roleUid.trim() || !roleEmail.trim()) return;
                  await adminAssignRole(roleUid.trim(), roleEmail.trim(), roleType);
                  setRoleUid('');
                  setRoleEmail('');
                }}
                className="bg-white rounded-xl border border-[#DCE4F0] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <input
                  type="text"
                  required
                  placeholder="User UID"
                  value={roleUid}
                  onChange={(e) => setRoleUid(e.target.value)}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                />
                <input
                  type="email"
                  required
                  placeholder="User Email"
                  value={roleEmail}
                  onChange={(e) => setRoleEmail(e.target.value)}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
                />
                <select
                  value={roleType}
                  onChange={(e) => setRoleType(e.target.value as AdminRole['role'])}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
                >
                  <option value="manager">Manager</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white"
                >
                  Grant Admin Role
                </button>
              </form>

              <div className="bg-white rounded-xl border border-[#DCE4F0] divide-y divide-[#DCE4F0] text-xs">
                {admins.map((a) => (
                  <div key={a.uid} className="p-4 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-[#0B1936]">{a.email}</span> · {a.role}
                      <div className="font-mono-num text-slate-400">{a.uid}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => adminRevokeRole(a.uid)}
                      className="text-rose-600 hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-[#DCE4F0] overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F7F9FC] text-slate-600 border-b border-[#DCE4F0]">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">Customer Name</th>
                      <th className="text-left px-4 py-3 font-medium">UID</th>
                      <th className="text-left px-4 py-3 font-medium">Language</th>
                      <th className="text-right px-4 py-3 font-medium">Orders</th>
                      <th className="text-right px-4 py-3 font-medium">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F0]">
                    {customers.map((c) => {
                      const cOrders = orders.filter((o) => o.userId === c.uid);
                      const spend = cOrders.reduce((s, o) => s + o.finalTotal, 0);
                      return (
                        <tr key={c.uid}>
                          <td className="px-4 py-2.5 font-medium text-[#0B1936]">{c.displayName}</td>
                          <td className="px-4 py-2.5 font-mono-num text-slate-500">{c.uid}</td>
                          <td className="px-4 py-2.5">{c.preferredLang}</td>
                          <td className="px-4 py-2.5 text-right font-mono-num">{cOrders.length}</td>
                          <td className="px-4 py-2.5 text-right font-mono-num">
                            {formatINR(spend)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* E. INVENTORY & ACCOUNTING / J. REPORTS */}
          {(section === 'accounting' || section === 'reports') && (
            <AdminAccountingAndReports
              lang={lang}
              products={products}
              orders={orders}
              ledger={ledger}
              expenses={expenses}
              mode={section}
            />
          )}

          {/* F. PAYMENT MANAGEMENT */}
          {section === 'payments' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {t.admin.payments}
              </h2>
              <div className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-3 text-xs text-slate-700">
                <div className="font-semibold text-[#0B1936]">Payment Verification Policy</div>
                <p>
                  Orders are marked paid only after manual admin reconciliation against your UPI
                  statement (UTR reference) or Cash on Delivery collection. Active UPI ID:{' '}
                  <code className="font-mono-num bg-[#EEF3FA] px-1.5 py-0.5 rounded">
                    {settings.upiId || 'my-astroai@ptaxis'}
                  </code>
                </p>
              </div>
              <div className="bg-white rounded-xl border border-[#DCE4F0] overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F7F9FC] text-slate-600 border-b border-[#DCE4F0]">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">Order #</th>
                      <th className="text-left px-4 py-3 font-medium">Method</th>
                      <th className="text-left px-4 py-3 font-medium">Reference / UTR</th>
                      <th className="text-right px-4 py-3 font-medium">Amount</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                      <th className="text-right px-4 py-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F0]">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-2.5 font-mono-num font-semibold">
                          #{o.orderNumber}
                        </td>
                        <td className="px-4 py-2.5">{o.paymentMethod}</td>
                        <td className="px-4 py-2.5 font-mono-num text-slate-500">
                          {o.paymentReference || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-num">
                          {formatINR(o.finalTotal)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold">{o.paymentStatus}</td>
                        <td className="px-4 py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              adminUpdateOrder(o.id, {
                                paymentStatus: 'paid',
                                orderStatus:
                                  o.orderStatus === 'Pending' ? 'Confirmed' : o.orderStatus,
                              })
                            }
                            className="text-emerald-700 font-medium hover:underline"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              adminUpdateOrder(o.id, {
                                paymentStatus: 'refunded',
                                orderStatus: 'Returned / Refunded',
                              })
                            }
                            className="text-rose-600 hover:underline"
                          >
                            Refund
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* G. SHIPPING MANAGEMENT */}
          {section === 'shipping' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {t.admin.shipping}
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await adminSaveShippingRule({
                    ...shipForm,
                    id: shipForm.id || `ship_${Date.now()}`,
                  });
                  setShipForm({
                    id: '',
                    zoneNameEn: '',
                    zoneNameAs: '',
                    pinPrefixes: '',
                    baseCharge: 80,
                    freeShippingAbove: 1999,
                    estimatedDays: 'Confirmed upon courier dispatch',
                    courierPartner: 'India Post / BlueDart',
                    isServiceable: true,
                  });
                }}
                className="bg-white rounded-xl border border-[#DCE4F0] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Zone Name (English)"
                  value={shipForm.zoneNameEn}
                  onChange={(e) => setShipForm({ ...shipForm, zoneNameEn: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Zone Name (Assamese)"
                  value={shipForm.zoneNameAs}
                  onChange={(e) => setShipForm({ ...shipForm, zoneNameAs: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="PIN prefixes (e.g. 78 or *)"
                  value={shipForm.pinPrefixes}
                  onChange={(e) => setShipForm({ ...shipForm, pinPrefixes: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Base Charge ₹"
                  value={shipForm.baseCharge}
                  onChange={(e) => setShipForm({ ...shipForm, baseCharge: Number(e.target.value) })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Free Shipping Above ₹"
                  value={shipForm.freeShippingAbove}
                  onChange={(e) =>
                    setShipForm({ ...shipForm, freeShippingAbove: Number(e.target.value) })
                  }
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                />
                <input
                  type="text"
                  required
                  placeholder="Courier Partner"
                  value={shipForm.courierPartner}
                  onChange={(e) => setShipForm({ ...shipForm, courierPartner: e.target.value })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="sm:col-span-3 rounded-lg bg-[#0B1936] py-2 text-xs font-medium text-white"
                >
                  Save Shipping Zone
                </button>
              </form>

              <div className="bg-white rounded-xl border border-[#DCE4F0] divide-y divide-[#DCE4F0] text-xs">
                {shippingRules.map((r) => (
                  <div key={r.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-[#0B1936]">
                        {r.zoneNameEn} ({r.pinPrefixes})
                      </div>
                      <div className="text-slate-500">
                        Charge: {formatINR(r.baseCharge)} · Free above:{' '}
                        {formatINR(r.freeShippingAbove)} · {r.courierPartner}
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setShipForm(r)}
                        className="text-[#0B1936] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => adminDeleteShippingRule(r.id)}
                        className="text-rose-600 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* H. COUPONS */}
          {section === 'coupons' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {t.admin.coupons}
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const id = cpnForm.id || `cpn_${Date.now()}`;
                  const isNew = !coupons.some((c) => c.id === id);
                  await adminSaveCoupon(
                    { ...cpnForm, id, code: cpnForm.code.trim().toUpperCase() },
                    isNew
                  );
                  setCpnForm({
                    id: '',
                    code: '',
                    type: 'percent',
                    value: 10,
                    minOrderAmount: 1000,
                    maxDiscount: 500,
                    isActive: true,
                    expiresAt: '2027-12-31',
                    usageCount: 0,
                  });
                }}
                className="bg-white rounded-xl border border-[#DCE4F0] p-5 grid grid-cols-2 sm:grid-cols-5 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="CODE"
                  value={cpnForm.code}
                  onChange={(e) => setCpnForm({ ...cpnForm, code: e.target.value.toUpperCase() })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                />
                <select
                  value={cpnForm.type}
                  onChange={(e) =>
                    setCpnForm({ ...cpnForm, type: e.target.value as 'percent' | 'flat' })
                  }
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
                >
                  <option value="percent">Percent %</option>
                  <option value="flat">Flat ₹</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Value"
                  value={cpnForm.value}
                  onChange={(e) => setCpnForm({ ...cpnForm, value: Number(e.target.value) })}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Min Order ₹"
                  value={cpnForm.minOrderAmount}
                  onChange={(e) =>
                    setCpnForm({ ...cpnForm, minOrderAmount: Number(e.target.value) })
                  }
                  className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B1936] px-3 py-2 text-xs font-medium text-white"
                >
                  Save Coupon
                </button>
              </form>

              <div className="bg-white rounded-xl border border-[#DCE4F0] divide-y divide-[#DCE4F0] text-xs">
                {coupons.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between">
                    <div>
                      <span className="font-mono-num font-semibold text-[#0B1936] mr-2">
                        {c.code}
                      </span>
                      <span>
                        {c.type === 'percent' ? `${c.value}%` : formatINR(c.value)} off · Min{' '}
                        {formatINR(c.minOrderAmount)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => adminDeleteCoupon(c.id)}
                      className="text-rose-600 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* I. REVIEWS MANAGEMENT */}
          {section === 'reviews' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {t.admin.reviews}
              </h2>
              <div className="bg-white rounded-xl border border-[#DCE4F0] divide-y divide-[#DCE4F0] text-xs">
                {reviews.length === 0 ? (
                  <div className="p-6 text-slate-500">No reviews submitted yet.</div>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="p-4 flex items-start justify-between gap-4">
                      <div>
                        <div className="font-semibold text-[#0B1936]">
                          {r.authorName} · {r.rating}/5 · {r.isApproved ? 'Published' : 'Hidden'}
                        </div>
                        <p className="text-slate-600 mt-1">{r.comment}</p>
                      </div>
                      <div className="flex gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => adminToggleReviewApproval(r.id, !r.isApproved)}
                          className="text-[#0B1936] hover:underline"
                        >
                          {r.isApproved ? 'Hide' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={() => adminDeleteReview(r.id)}
                          className="text-rose-600 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* K. CMS & L. LANGUAGE & M. STORE SETTINGS */}
          {(section === 'cms' || section === 'language' || section === 'settings') && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                {section === 'cms'
                  ? t.admin.cms
                  : section === 'language'
                  ? 'Language Configuration'
                  : t.admin.settings}
              </h2>

              <form
                onSubmit={handleSaveSettings}
                className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-4 text-sm"
              >
                {section === 'cms' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Hero Headline (English)
                        </label>
                        <input
                          type="text"
                          value={cmsState.heroTitleEn || ''}
                          onChange={(e) => setCmsState({ ...cmsState, heroTitleEn: e.target.value })}
                          className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Hero Headline (Assamese)
                        </label>
                        <input
                          type="text"
                          value={cmsState.heroTitleAs || ''}
                          onChange={(e) => setCmsState({ ...cmsState, heroTitleAs: e.target.value })}
                          className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Announcement Bar (English)
                        </label>
                        <input
                          type="text"
                          value={cmsState.announcementEn || ''}
                          onChange={(e) =>
                            setCmsState({ ...cmsState, announcementEn: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Announcement Bar (Assamese)
                        </label>
                        <input
                          type="text"
                          value={cmsState.announcementAs || ''}
                          onChange={(e) =>
                            setCmsState({ ...cmsState, announcementAs: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">About Copy (English)</label>
                      <textarea
                        rows={3}
                        value={cmsState.aboutEn || ''}
                        onChange={(e) => setCmsState({ ...cmsState, aboutEn: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        About Copy (Assamese)
                      </label>
                      <textarea
                        rows={3}
                        value={cmsState.aboutAs || ''}
                        onChange={(e) => setCmsState({ ...cmsState, aboutAs: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                  </>
                )}

                {section === 'language' && (
                  <div className="space-y-3">
                    <label className="block text-xs text-slate-600">
                      Default Storefront Language for New Visitors
                    </label>
                    <select
                      value={cmsState.defaultLang}
                      onChange={(e) =>
                        setCmsState({ ...cmsState, defaultLang: e.target.value as Lang })
                      }
                      className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                    >
                      <option value="as">Assamese (অসমীয়া) — Default</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                )}

                {section === 'settings' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Store Name</label>
                      <input
                        type="text"
                        value={cmsState.storeName}
                        onChange={(e) => setCmsState({ ...cmsState, storeName: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        Website Domain (primary store domain)
                      </label>
                      <input
                        type="text"
                        value={cmsState.domain || ''}
                        onChange={(e) => setCmsState({ ...cmsState, domain: e.target.value })}
                        placeholder="blumoonckenterprise.com"
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div className="sm:col-span-2 rounded-lg border border-[#DCE4F0] bg-[#F7F9FC] p-3.5 text-xs text-slate-600 space-y-1">
                      <div className="font-semibold text-[#0B1936]">
                        Custom Domain Setup ({cmsState.domain || 'blumoonckenterprise.com'})
                      </div>
                      <p>
                        1. Point DNS / Cloud Run Domain Mapping (or Cloudflare proxy) to:{' '}
                        <span className="font-mono-num text-[#0B1936]">
                          ais-pre-ib6qcaq5hqj6555pcfihim-886997891640.asia-northeast1.run.app
                        </span>
                      </p>
                      <p>
                        2. Add <span className="font-mono-num text-[#0B1936]">blumoonckenterprise.com</span>{' '}
                        and <span className="font-mono-num text-[#0B1936]">www.blumoonckenterprise.com</span>{' '}
                        to Firebase Console → Authentication → Settings → Authorized domains.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        WhatsApp Support Number (with country code, e.g. 9198...)
                      </label>
                      <input
                        type="text"
                        value={cmsState.whatsappNumber || ''}
                        onChange={(e) =>
                          setCmsState({ ...cmsState, whatsappNumber: e.target.value })
                        }
                        placeholder="91XXXXXXXXXX"
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Support Email</label>
                      <input
                        type="email"
                        value={cmsState.supportEmail || ''}
                        onChange={(e) => setCmsState({ ...cmsState, supportEmail: e.target.value })}
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Store UPI ID</label>
                      <input
                        type="text"
                        value={cmsState.upiId || ''}
                        onChange={(e) => setCmsState({ ...cmsState, upiId: e.target.value })}
                        placeholder="my-astroai@ptaxis"
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">
                        Verified Business Address
                      </label>
                      <input
                        type="text"
                        value={cmsState.businessAddress || ''}
                        onChange={(e) =>
                          setCmsState({ ...cmsState, businessAddress: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#DCE4F0] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2 flex flex-wrap gap-6 text-xs pt-2">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={cmsState.codEnabled}
                          onChange={(e) =>
                            setCmsState({ ...cmsState, codEnabled: e.target.checked })
                          }
                          className="accent-[#0B1936]"
                        />
                        <span>Enable Cash on Delivery (COD)</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={cmsState.upiEnabled}
                          onChange={(e) =>
                            setCmsState({ ...cmsState, upiEnabled: e.target.checked })
                          }
                          className="accent-[#0B1936]"
                        />
                        <span>Enable UPI QR &amp; UPI ID Payment</span>
                      </label>
                    </div>
                  </div>
                )}

                {settingsSaved && (
                  <p className="text-xs text-emerald-700">Settings saved successfully.</p>
                )}

                <button
                  type="submit"
                  className="rounded-lg bg-[#0B1936] px-5 py-2.5 text-xs font-medium text-white"
                >
                  Save Changes
                </button>
              </form>

              {/* Support Inquiries & Audit Logs inside Store Settings */}
              {section === 'settings' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#0B1936]">
                      Customer Inquiries ({inquiries.length})
                    </h3>
                    <div className="divide-y divide-[#DCE4F0] text-xs max-h-72 overflow-y-auto">
                      {inquiries.map((inq) => (
                        <div key={inq.id} className="py-3 space-y-1">
                          <div className="flex justify-between">
                            <span className="font-semibold text-[#0B1936]">{inq.subject}</span>
                            <button
                              type="button"
                              onClick={() =>
                                adminResolveInquiry(
                                  inq.id,
                                  inq.status === 'open' ? 'resolved' : 'open'
                                )
                              }
                              className="text-[#B88933] hover:underline"
                            >
                              {inq.status}
                            </button>
                          </div>
                          <div className="text-slate-500">
                            {inq.name} · {inq.email}
                          </div>
                          <p className="text-slate-700">{inq.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-[#0B1936]">
                      Recent Audit Logs ({auditLogs.length})
                    </h3>
                    <div className="divide-y divide-[#DCE4F0] text-xs max-h-72 overflow-y-auto">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="py-2.5">
                          <div className="font-mono-num text-[#0B1936] font-medium">
                            {log.action} · {log.targetCollection}
                          </div>
                          <div className="text-slate-600">{log.summary}</div>
                          <div className="text-slate-400">{log.actorEmail}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* N. TELEGRAM BOT MANAGEMENT */}
          {section === 'telegram' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#0B1936]">
                    Telegram Bot Integration (@AstroMtra_bot)
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {lang === 'as'
                      ? 'গ্ৰাহকৰ অৰ্ডাৰ, প্ৰশ্ন আৰু Chat Now বাৰ্তাসমূহ টেলিগ্ৰাম বটৰ জৰিয়তে পৰিচালনা কৰক।'
                      : 'Receive customer inquiries and order alerts and auto-answer questions via @AstroMtra_bot.'}
                  </p>
                </div>
                <a
                  href="https://t.me/AstroMtra_bot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white hover:bg-[#132954]"
                >
                  <span>Open @AstroMtra_bot</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-white rounded-xl border border-[#DCE4F0] p-4 space-y-1">
                  <div className="text-slate-500">Bot Handle</div>
                  <div className="font-mono-num font-semibold text-[#0B1936]">
                    @{tgStatus?.botUsername || 'AstroMtra_bot'}
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-[#DCE4F0] p-4 space-y-1">
                  <div className="text-slate-500">Bot Token (TELEGRAM_BOT_TOKEN)</div>
                  <div className="font-semibold text-[#0B1936]">
                    {tgStatus?.botConfigured ? 'Configured on Server' : 'Pending in Settings > Secrets'}
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-[#DCE4F0] p-4 space-y-1">
                  <div className="text-slate-500">Admin Chat ID (TELEGRAM_ADMIN_CHAT_ID)</div>
                  <div className="font-semibold text-[#0B1936]">
                    {tgStatus?.adminChatConfigured
                      ? 'Configured on Server'
                      : 'Pending in Settings > Secrets'}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#DCE4F0] p-6 space-y-4 text-xs">
                <h3 className="text-sm font-semibold text-[#0B1936]">
                  Bot Actions &amp; Setup Guide
                </h3>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-600 leading-relaxed">
                  <li>
                    Open <strong>Settings &gt; Secrets</strong> in AI Studio and add{' '}
                    <code className="font-mono-num bg-[#EEF3FA] px-1 rounded">
                      TELEGRAM_BOT_TOKEN
                    </code>{' '}
                    (from @BotFather) and{' '}
                    <code className="font-mono-num bg-[#EEF3FA] px-1 rounded">
                      TELEGRAM_ADMIN_CHAT_ID
                    </code>{' '}
                    (your numeric Telegram user ID, e.g. from @userinfobot).
                  </li>
                  <li>
                    Open{' '}
                    <a
                      href="https://t.me/AstroMtra_bot"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0B1936] underline"
                    >
                      https://t.me/AstroMtra_bot
                    </a>{' '}
                    and press <strong>Start</strong> once so the bot can message your account.
                  </li>
                  <li>
                    After deploying/sharing the app, click <strong>Register Webhook</strong> below
                    so customer messages sent to @AstroMtra_bot are answered automatically in Assamese
                    and English using your live product catalog.
                  </li>
                </ol>

                {tgActionFeedback && (
                  <div className="rounded-lg bg-[#EEF3FA] border border-[#DCE4F0] px-3 py-2 text-[#0B1936]">
                    {tgActionFeedback}
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    disabled={tgBusy}
                    onClick={async () => {
                      setTgBusy(true);
                      setTgActionFeedback('');
                      try {
                        const token = await auth.currentUser?.getIdToken();
                        const res = await fetch('/api/telegram/test', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            ...(token ? { Authorization: `Bearer ${token}` } : {}),
                          },
                        });
                        const data = (await res.json()) as {
                          ok?: boolean;
                          botUsername?: string;
                          error?: string;
                        };
                        if (!res.ok || !data.ok) {
                          throw new Error(data.error || 'Test failed.');
                        }
                        setTgActionFeedback(
                          `Test alert sent successfully via @${data.botUsername}.`
                        );
                      } catch (err) {
                        setTgActionFeedback(
                          err instanceof Error ? err.message : 'Test request failed.'
                        );
                      } finally {
                        setTgBusy(false);
                      }
                    }}
                    className="rounded-lg bg-[#0B1936] px-4 py-2 text-xs font-medium text-white hover:bg-[#132954] disabled:opacity-50"
                  >
                    Send Test Alert
                  </button>
                  <button
                    type="button"
                    disabled={tgBusy}
                    onClick={async () => {
                      setTgBusy(true);
                      setTgActionFeedback('');
                      try {
                        const token = await auth.currentUser?.getIdToken();
                        const res = await fetch('/api/telegram/setup-webhook', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            ...(token ? { Authorization: `Bearer ${token}` } : {}),
                          },
                        });
                        const data = (await res.json()) as {
                          ok?: boolean;
                          webhookUrl?: string;
                          error?: string;
                        };
                        if (!res.ok || !data.ok) {
                          throw new Error(data.error || 'Webhook registration failed.');
                        }
                        setTgActionFeedback(`Webhook registered: ${data.webhookUrl}`);
                      } catch (err) {
                        setTgActionFeedback(
                          err instanceof Error ? err.message : 'Webhook setup failed.'
                        );
                      } finally {
                        setTgBusy(false);
                      }
                    }}
                    className="rounded-lg border border-[#DCE4F0] bg-white px-4 py-2 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA] disabled:opacity-50"
                  >
                    Register Webhook
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
