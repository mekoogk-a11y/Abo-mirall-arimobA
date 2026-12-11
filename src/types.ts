export type AppLang = 'ar' | 'en';

export type ActiveTab = 'home' | 'catalog' | 'import' | 'tradein' | 'account';

export type PaintFinishId = 'obsidian' | 'chrome' | 'crimson' | 'pearl';

export type PartConditionType = 'oem' | 'aftermarket';

export type CompatibilityLevel = 'verified' | 'partial' | 'unverified';

export interface PartCategory {
  id: string;
  order: number;
  nameAr: string;
  nameEn: string;
  code: string;
}

export interface TucsonModel {
  id: string;
  nameAr: string;
  nameEn: string;
  generation: string;
  chassisCode: string;
  yearFrom: number;
  yearTo: number;
  engines?: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SparePart {
  id: string;
  nameAr: string;
  nameEn: string;
  partNumber: string;
  categoryId: string;
  conditionType: PartConditionType;
  brand: string;
  compatibleGenerations: string;
  yearFrom: number;
  yearTo: number;
  priceUsd: number;
  costUsd?: number;
  stockQty: number;
  imageUrl?: string;
  origin?: string;
  warrantyMonths?: number;
  descriptionAr?: string;
  descriptionEn?: string;
  isFeatured?: boolean;
  isMostRequested?: boolean;
  isChinaOffer?: boolean;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ImportStatus =
  | 'pending'
  | 'quoted'
  | 'approved'
  | 'shipped_china'
  | 'arrived'
  | 'delivered'
  | 'cancelled';

export interface ImportRequestRecord {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  partName: string;
  partNumber?: string;
  modelName: string;
  year: number;
  vin?: string;
  notes?: string;
  imageUrl?: string;
  status: ImportStatus;
  quoteAmountUsd?: number;
  quoteNotes?: string;
  shippingTrackingCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TradeInConditionGrade = 'good' | 'fair' | 'needs_repair';
export type TradeInStatus = 'pending_review' | 'offer_sent' | 'accepted' | 'rejected' | 'completed';

export interface TradeInRequestRecord {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  oldPartName: string;
  partCategory: string;
  desiredPartName: string;
  modelName: string;
  year: number;
  conditionGrade: TradeInConditionGrade;
  conditionDescription: string;
  imageUrl?: string;
  status: TradeInStatus;
  offeredCreditUsd?: number;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';
export type PaymentMethod = 'cod' | 'bank_transfer' | 'whatsapp_confirm';

export interface CustomerOrderRecord {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  itemsCount: number;
  itemsSummary: string;
  totalUsd: number;
  estimatedProfitUsd?: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  shippingNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PriceQuoteRecord {
  id: string;
  userId: string;
  customerName: string;
  referenceType: 'catalog' | 'import' | 'tradein';
  referenceId: string;
  title: string;
  amountUsd: number;
  notes?: string;
  status: 'sent' | 'accepted' | 'expired';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotificationRecord {
  id: string;
  userId: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  type: 'order' | 'import' | 'tradein' | 'quote' | 'promo';
  isRead: boolean;
  createdAt?: unknown;
}

export interface SiteSettingsRecord {
  id: string;
  heroTitleAr: string;
  heroTitleEn: string;
  heroSubtitleAr: string;
  heroSubtitleEn: string;
  announcementAr?: string;
  announcementEn?: string;
  whatsappNumber: string;
  chinaImportLeadDays?: string;
  updatedAt?: unknown;
}

export interface CartItem {
  part: SparePart;
  quantity: number;
}
