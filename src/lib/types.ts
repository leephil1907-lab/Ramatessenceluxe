export interface Variant {
  size: string;
  priceNgn: number;
  stock: number;
}

export interface ScentNotes {
  top: string[];
  heart: string[];
  base: string[];
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  inspiredBy: string;
  category: string;
  scentFamily: string;
  gender: string;
  concentration: string;
  longevityHours: string;
  priceNgn: number;
  defaultSize: string;
  sizeMl: number;
  imageUrl: string;
  gallery: string[];
  badge: string;
  featured: boolean;
  bestseller: boolean;
  newArrival: boolean;
  active: boolean;
  shortDescription: string;
  description: string;
  notes: ScentNotes;
  variants: Variant[];
  defaultVariant: Variant;
  stock: number;
  rating: number | null;
  reviewsCount: number;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  feeNgn: number;
  eta?: string;
}

export interface HeroSlide {
  image: string;
  caption?: string;
  position?: string;
  mobilePosition?: string;
}

export interface PublicConfig {
  currency: string;
  siteUrl: string;
  brand: {
    name: string;
    tagline: string;
    slogan: string;
    heroTitle: string;
    heroSubtitle: string;
    heroSlides: HeroSlide[];
    cacLabel: string;
    cacRegNumber: string;
    cacBusinessName: string;
  };
  contact: {
    email: string;
    secondaryEmail?: string;
    whatsapp: string;
    whatsappDigits: string;
    whatsappDisplay: string;
    supportHours: string;
  };
  social: {
    instagram: string;
    facebook: string;
    tiktok: string;
    googleBusiness?: string;
  };
  payments: {
    currency: string;
    paystackPublicKey: string;
    bankName: string;
    accountName: string;
    accountNumber: string;
  };
  delivery: {
    zones: DeliveryZone[];
    freeShippingThresholdNgn: number;
    note: string;
  };
  returnPolicy: string;
  reviewsGallery: string[];
  tracking: {
    metaPixelId: string;
    gaMeasurementId: string;
  };
  seo: {
    title: string;
    description: string;
  };
  integrations: {
    paystackEnabled: boolean;
    bankTransferEnabled: boolean;
    whatsappEnabled: boolean;
    emailEnabled: boolean;
  };
  databaseReady: boolean;
}

export interface CartItem {
  productId: string;
  size: string;
  quantity: number;
}

export interface ResolvedCartItem {
  product: Product;
  size: string;
  quantity: number;
  variant: Variant;
  unitPriceNgn: number;
  lineTotalNgn: number;
  maxStock: number;
}

export interface OrderItem {
  id?: string;
  productId: string | null;
  name: string;
  size: string;
  quantity: number;
  unitPriceNgn: number;
  lineTotalNgn: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  city: string;
  deliveryZone: string;
  deliveryZoneId: string;
  notes: string;
  paymentMethod: 'paystack' | 'bank_transfer' | 'whatsapp' | string;
  paymentStatus: 'pending' | 'awaiting_verification' | 'paid' | 'failed' | 'refunded' | string;
  orderStatus: 'pending' | 'processing' | 'shipped' | 'delivered' | 'fulfilled' | 'cancelled' | 'refunded' | string;
  paystackReference: string | null;
  subtotalNgn: number;
  deliveryFeeNgn: number;
  totalNgn: number;
  currency: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  stockRestored?: boolean;
  items: OrderItem[];
  receiptCount?: number;
  receipts?: ReceiptRef[];
  timeline?: { event: string; at: string; meta?: Record<string, unknown> }[];
  invoice?: { id: string; invoiceNumber: string } | null;
}

export interface ReceiptRef {
  id: string;
  filename?: string;
  url?: string;
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string | null;
  productSlug: string | null;
  productName: string;
  customerName: string;
  location: string;
  rating: number;
  title: string;
  body: string;
  comment: string;
  verifiedPurchase: boolean;
  status: string;
  createdAt: string;
  customerEmail?: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  category: string;
  metaDescription: string;
  excerpt: string;
  coverImage: string;
  coverAlt: string;
  author: string;
  readingMinutes: number;
  publishedAt: string;
  updatedAt: string;
  intro: unknown;
  sections: unknown;
  conclusion: unknown;
  published: boolean;
}

export interface User {
  id: string;
  email: string;
  role: 'customer' | 'admin' | string;
  fullName: string;
  phone: string;
  address: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode?: string;
  country?: string;
  createdAt?: string;
}

export interface InvoiceSnapshot {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  city?: string;
  orderNumber?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  items?: { name: string; size?: string; quantity: number; unitPriceNgn: number; lineTotalNgn: number }[];
  subtotalNgn?: number;
  shippingNgn?: number;
  totalNgn?: number;
  total?: number;
  note?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string | null;
  customerEmail: string;
  customerName?: string;
  total: number;
  snapshot: InvoiceSnapshot;
  createdAt: string;
}

export interface EmailLog {
  id: string;
  recipient: string;
  subject: string;
  status: string;
  providerId?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

export interface Subscriber {
  id: string;
  email: string;
  source: string;
  status: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface WholesaleInquiry {
  id: string;
  customerName: string;
  customerEmail: string;
  message: string;
  estimatedUnits: number | null;
  status: string;
  createdAt: string;
}

export interface AdminOverview {
  stats: {
    productsTotal: number;
    productsActive: number;
    ordersTotal: number;
    paidOrdersCount: number;
    revenuePaidNgn: number;
    awaitingActionOrders: number;
    reviewsPending: number;
    subscribersActive: number;
    subscribersTotal: number;
    messagesUnread: number;
    messagesTotal: number;
    wholesaleUnread: number;
    wholesaleTotal: number;
  };
  recentOrders: Order[];
  lowStock: { id: string; productId: string; productName: string; slug: string; size: string; stock: number; priceNgn: number; imageUrl: string }[];
  recentReviews: Review[];
  integrations: { emailConfigured: boolean; emailProvider: string; paystackConfigured: boolean };
}

export interface SettingsSections {
  brand: { name: string; tagline: string; slogan: string; heroTitle: string; heroSubtitle: string; heroSlides: HeroSlide[]; cacLabel: string; cacRegNumber: string; cacBusinessName: string };
  contact: { email: string; secondaryEmail: string; whatsapp: string; supportHours: string };
  social: { instagram: string; facebook: string; tiktok: string; googleBusiness?: string };
  payments: { currency: string; paystackPublicKey: string; bankName: string; accountName: string; accountNumber: string };
  delivery: { zones: DeliveryZone[]; freeShippingThresholdNgn: number; note: string };
  returnPolicy: string;
  reviewsGallery: string[];
  seo: { title: string; description: string };
  tracking: { metaPixelId: string; gaMeasurementId: string };
}

export interface AdminSettingsResponse {
  settings: SettingsSections;
  publicConfig: PublicConfig;
  integrations: {
    email: { configured: boolean; provider: string; from: string };
    paystack: { secretConfigured: boolean; publicKeyConfigured: boolean };
  };
  database: string;
}
