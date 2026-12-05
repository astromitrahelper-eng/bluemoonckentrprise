export type Lang = 'as' | 'en';

export type CategoryGroup =
  | 'crystals'
  | 'gemstones'
  | 'rudraksha'
  | 'bracelets'
  | 'mala'
  | 'accessories';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned / Refunded';

export type PaymentMethod = 'UPI' | 'RAZORPAY' | 'COD';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface Category {
  id: string;
  slug: string;
  parentGroup: CategoryGroup;
  nameEn: string;
  nameAs: string;
  descriptionEn: string;
  descriptionAs: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  categoryId: string;
  subcategory?: string;
  nameEn: string;
  nameAs: string;
  descriptionEn: string;
  descriptionAs: string;
  price: number;
  discountPrice?: number;
  stockQuantity: number;
  soldStock: number;
  weightGrams: number;
  sizeText?: string;
  material: string;
  origin?: string;
  authenticityInfo?: string;
  certificationInfo?: string;
  shippingInfo?: string;
  images: string[];
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  ratingAvg: number;
  reviewCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  sku: string;
  nameEn: string;
  nameAs: string;
  price: number;
  discountPrice?: number;
  image: string;
  quantity: number;
  maxStock: number;
  weightGrams: number;
}

export interface CustomerAddress {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  sku: string;
  nameEn: string;
  nameAs: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  image: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    district: string;
    state: string;
    pinCode: string;
  };
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  deliveryCharge: number;
  finalTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  orderStatus: OrderStatus;
  courierName?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrderAmount: number;
  maxDiscount: number;
  isActive: boolean;
  expiresAt?: string;
  usageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryLedgerEntry {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  openingStock: number;
  purchasedStock: number;
  soldStock: number;
  remainingStock: number;
  purchasePrice: number;
  sellingPrice: number;
  notes?: string;
  updatedAt?: unknown;
}

export type ExpenseCategory =
  | 'stock_purchase'
  | 'shipping'
  | 'packaging'
  | 'marketing'
  | 'operations'
  | 'other';

export interface ExpenseEntry {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  date: string;
  reference?: string;
  createdAt?: unknown;
}

export interface ShippingRule {
  id: string;
  zoneNameEn: string;
  zoneNameAs: string;
  pinPrefixes: string;
  baseCharge: number;
  freeShippingAbove: number;
  estimatedDays: string;
  courierPartner: string;
  isServiceable: boolean;
  updatedAt?: unknown;
}

export interface StoreSettings {
  id: string;
  storeName: string;
  parentCompany: string;
  domain?: string;
  taglineEn: string;
  taglineAs: string;
  heroTitleEn?: string;
  heroTitleAs?: string;
  heroSubtitleEn?: string;
  heroSubtitleAs?: string;
  aboutEn?: string;
  aboutAs?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  businessAddress?: string;
  upiId?: string;
  codEnabled: boolean;
  razorpayEnabled: boolean;
  upiEnabled: boolean;
  defaultLang: Lang;
  announcementEn?: string;
  announcementAs?: string;
  updatedAt?: unknown;
}

export interface SupportInquiry {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  preferredLang: Lang;
  wishlistIds?: string[];
  recentlyViewedIds?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRole {
  uid: string;
  email: string;
  role: 'super_admin' | 'manager';
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}
