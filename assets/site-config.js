/*
  Public runtime configuration. Keep secrets out of this file.
  The Render web service serves the storefront and the PostgreSQL-backed API from one origin.
  Leave backendUrl empty when the frontend is served by the same Render web service.
*/
window.REL_CONFIG = {
  siteUrl: "https://ramat-essence-luxe-iilz.onrender.com",
  backendUrl: "",
  brand: {
    name: "Ramat Essence Luxe",
    tagline: "Discover your signature. Define your presence."
  },
  contact: {
    email: "ramatluxeessence44@gmail.com",
    secondaryEmail: "Kadriramat44@gmail.com",
    whatsapp: "2349066197997"
  },
  social: {
    instagram: "",
    facebook: "",
    tiktok: "https://www.tiktok.com/@ramatessenceluxe?_r=1&_t=ZS-9CJ69UiLa0C"
  },
  payments: {
    currency: "NGN",
    paystackPublicKey: "",
    bankName: "",
    accountName: "",
    accountNumber: ""
  },
  delivery: {
    zones: []
  },
  seo: {
    title: "Ramat Essence Luxe | Luxury fragrance store",
    description: "Original branded perfumes delivered across supported locations in Nigeria.",
    keywords: "original perfumes Nigeria, luxury fragrance store, perfume delivery Nigeria"
  },
  analytics: {
    ga4MeasurementId: "",
    metaPixelId: "",
    googleAdsId: "",
    googleAdsConversionLabel: "",
    googleSearchConsoleVerification: "",
    merchantCenterId: ""
  }
};
