import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_INVENTORY_LEDGER,
  INITIAL_PRODUCTS,
  INITIAL_SHIPPING_RULES,
  INITIAL_STORE_SETTINGS,
} from '../data/seedCatalog';
import {
  AdminRole,
  AuditLog,
  Category,
  Coupon,
  CustomerAddress,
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
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export async function seedInitialDatabaseIfEmpty(): Promise<boolean> {
  try {
    const catsSnap = await getDocs(collection(db, 'categories'));
    if (!catsSnap.empty) return false;

    const batch = writeBatch(db);
    batch.set(doc(db, 'store_settings', 'general'), {
      ...INITIAL_STORE_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    for (const cat of INITIAL_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const prod of INITIAL_PRODUCTS) {
      batch.set(doc(db, 'products', prod.id), {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const rule of INITIAL_SHIPPING_RULES) {
      batch.set(doc(db, 'shipping_rules', rule.id), {
        ...rule,
        updatedAt: serverTimestamp(),
      });
    }

    for (const coupon of INITIAL_COUPONS) {
      batch.set(doc(db, 'coupons', coupon.id), {
        ...coupon,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const inv of INITIAL_INVENTORY_LEDGER) {
      batch.set(doc(db, 'inventory_ledger', inv.id), {
        ...inv,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialDatabase');
  }
}

export async function upsertUserProfile(
  uid: string,
  displayName: string,
  email: string,
  photoURL: string | undefined,
  preferredLang: Lang
) {
  try {
    const profileRef = doc(db, 'users', uid);
    await setDoc(
      profileRef,
      {
        uid,
        displayName: (displayName || 'Customer').slice(0, 100),
        photoURL: photoURL || '',
        preferredLang,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    const piiRef = doc(db, 'users', uid, 'private', 'info');
    await setDoc(
      piiRef,
      {
        uid,
        email: email.slice(0, 200),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    // Non-fatal on update merge if createdAt already exists -> fallback updateDoc
    try {
      await updateDoc(doc(db, 'users', uid), {
        displayName: (displayName || 'Customer').slice(0, 100),
        photoURL: photoURL || '',
        preferredLang,
        updatedAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          uid,
          email: email.slice(0, 200),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.WRITE, `users/${uid}`);
    }
  }
}

export async function updateUserPreferences(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'preferredLang' | 'wishlistIds' | 'recentlyViewedIds'>>,
  phone?: string
) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    if (typeof phone === 'string' && auth.currentUser?.email) {
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          uid,
          email: auth.currentUser.email,
          phone: phone.slice(0, 25),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveAddress(uid: string, addr: Omit<CustomerAddress, 'createdAt' | 'updatedAt'>) {
  try {
    const ref = doc(db, 'users', uid, 'addresses', addr.id);
    await setDoc(ref, {
      ...addr,
      userId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/addresses/${addr.id}`);
  }
}

export async function removeAddress(uid: string, addressId: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/addresses/${addressId}`);
  }
}

export async function createOrderWithStockUpdate(
  orderData: Omit<Order, 'createdAt' | 'updatedAt'>,
  currentProducts: Product[]
) {
  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderData.id);
    batch.set(orderRef, {
      ...orderData,
      orderStatus: 'Pending',
      paymentStatus: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const item of orderData.items) {
      const prod = currentProducts.find((p) => p.id === item.productId);
      if (prod && prod.stockQuantity >= item.quantity) {
        batch.update(doc(db, 'products', prod.id), {
          stockQuantity: prod.stockQuantity - item.quantity,
          soldStock: prod.soldStock + item.quantity,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderData.id}`);
  }
}

export async function attachOrderPaymentReference(orderId: string, paymentReference: string) {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentReference: paymentReference.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function cancelCustomerOrder(orderId: string) {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminUpdateOrder(
  orderId: string,
  patch: {
    orderStatus?: OrderStatus;
    paymentStatus?: PaymentStatus;
    courierName?: string;
    trackingNumber?: string;
    estimatedDelivery?: string;
    paymentReference?: string;
  }
) {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('UPDATE_ORDER', 'orders', orderId, `Updated order ${orderId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function submitProductReview(
  review: Omit<Review, 'createdAt' | 'updatedAt'>,
  product: Product,
  existingReviews: Review[]
) {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reviews', review.id), {
      ...review,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const prodReviews = [...existingReviews.filter((r) => r.productId === product.id && r.isApproved), review];
    const avg =
      prodReviews.reduce((acc, r) => acc + r.rating, 0) / Math.max(prodReviews.length, 1);

    batch.update(doc(db, 'products', product.id), {
      ratingAvg: Number(avg.toFixed(1)),
      reviewCount: prodReviews.length,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reviews/${review.id}`);
  }
}

export async function adminSaveProduct(prod: Omit<Product, 'createdAt' | 'updatedAt'>, isNew: boolean) {
  try {
    const ref = doc(db, 'products', prod.id);
    if (isNew) {
      await setDoc(ref, {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...prod,
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog(isNew ? 'CREATE_PRODUCT' : 'UPDATE_PRODUCT', 'products', prod.id, prod.nameEn);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${prod.id}`);
  }
}

export async function adminDeleteProduct(productId: string) {
  try {
    await deleteDoc(doc(db, 'products', productId));
    await writeAuditLog('DELETE_PRODUCT', 'products', productId, `Deleted product ${productId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminSaveCategory(cat: Omit<Category, 'createdAt' | 'updatedAt'>, isNew: boolean) {
  try {
    const ref = doc(db, 'categories', cat.id);
    if (isNew) {
      await setDoc(ref, { ...cat, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { ...cat, updatedAt: serverTimestamp() });
    }
    await writeAuditLog(isNew ? 'CREATE_CATEGORY' : 'UPDATE_CATEGORY', 'categories', cat.id, cat.nameEn);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function adminDeleteCategory(categoryId: string) {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    await writeAuditLog('DELETE_CATEGORY', 'categories', categoryId, `Deleted category ${categoryId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function adminSaveCoupon(coupon: Omit<Coupon, 'createdAt' | 'updatedAt'>, isNew: boolean) {
  try {
    const ref = doc(db, 'coupons', coupon.id);
    if (isNew) {
      await setDoc(ref, { ...coupon, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { ...coupon, updatedAt: serverTimestamp() });
    }
    await writeAuditLog(isNew ? 'CREATE_COUPON' : 'UPDATE_COUPON', 'coupons', coupon.id, coupon.code);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `coupons/${coupon.id}`);
  }
}

export async function adminDeleteCoupon(couponId: string) {
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
  }
}

export async function adminSaveShippingRule(rule: Omit<ShippingRule, 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'shipping_rules', rule.id), {
      ...rule,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('SAVE_SHIPPING_RULE', 'shipping_rules', rule.id, rule.zoneNameEn);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `shipping_rules/${rule.id}`);
  }
}

export async function adminDeleteShippingRule(ruleId: string) {
  try {
    await deleteDoc(doc(db, 'shipping_rules', ruleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `shipping_rules/${ruleId}`);
  }
}

export async function adminSaveInventoryLedger(entry: Omit<InventoryLedgerEntry, 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'inventory_ledger', entry.id), {
      ...entry,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `inventory_ledger/${entry.id}`);
  }
}

export async function adminAddExpense(expense: Omit<ExpenseEntry, 'createdAt'>) {
  try {
    await setDoc(doc(db, 'expenses', expense.id), {
      ...expense,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog('ADD_EXPENSE', 'expenses', expense.id, `${expense.category}: ₹${expense.amount}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `expenses/${expense.id}`);
  }
}

export async function adminDeleteExpense(expenseId: string) {
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `expenses/${expenseId}`);
  }
}

export async function adminSaveStoreSettings(settings: Omit<StoreSettings, 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'store_settings', 'general'), {
      ...settings,
      id: 'general',
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('UPDATE_SETTINGS', 'store_settings', 'general', 'Updated store settings / CMS');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'store_settings/general');
  }
}

export async function adminToggleReviewApproval(reviewId: string, isApproved: boolean) {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      isApproved,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function adminDeleteReview(reviewId: string) {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function submitSupportInquiry(inquiry: Omit<SupportInquiry, 'createdAt'>) {
  try {
    await setDoc(doc(db, 'support_inquiries', inquiry.id), {
      ...inquiry,
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `support_inquiries/${inquiry.id}`);
  }
}

export async function adminResolveInquiry(inquiryId: string, status: 'open' | 'resolved') {
  try {
    await updateDoc(doc(db, 'support_inquiries', inquiryId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `support_inquiries/${inquiryId}`);
  }
}

export async function subscribeNewsletter(email: string, lang: Lang) {
  const id = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'newsletter_subscribers', id), {
      id,
      email: email.trim().toLowerCase().slice(0, 200),
      lang,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `newsletter_subscribers/${id}`);
  }
}

export async function adminAssignRole(uid: string, email: string, role: AdminRole['role']) {
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email,
      role,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog('GRANT_ADMIN', 'admins', uid, `Granted ${role} to ${email}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function adminRevokeRole(uid: string) {
  try {
    await deleteDoc(doc(db, 'admins', uid));
    await writeAuditLog('REVOKE_ADMIN', 'admins', uid, `Revoked admin role for ${uid}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', uid), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch {
    // Fallback without composite index if index not created yet
    try {
      const q = query(collection(db, 'orders'), where('userId', '==', uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Order);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'orders');
    }
  }
}

export async function writeAuditLog(
  action: string,
  targetCollection: string,
  targetId: string,
  summary: string
) {
  const user = auth.currentUser;
  if (!user) return;
  const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    const payload: Omit<AuditLog, 'createdAt'> & { createdAt: unknown } = {
      id,
      actorUid: user.uid,
      actorEmail: user.email || 'admin',
      action: action.slice(0, 120),
      targetCollection: targetCollection.slice(0, 80),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 500),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'audit_logs', id), payload);
  } catch {
    // Audit logging should not block primary workflow
  }
}
