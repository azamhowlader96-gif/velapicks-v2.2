window.VELA_CONFIG = {
  brandName: "VELA PICKS",
  businessEmail: "contact@velapicks.com",
  siteUrl: "https://github.io",
  
  // SHA-256 Hash for Default Owner PIN: "2026"
  ownerPinHash: "91a73fd806ab2c005c13b4dc19130a884e909dea3f72d46e30266fe1a1f588d8",
  maxPinAttempts: 5,
  lockoutMinutes: 15,

  // Currency Settings
  exchangeRateBDT: 120,

  // Pre-configured Affiliate IDs
  affiliates: {
    amazonTag: "velapicks0a-20",
    darazId: "171412431",
    aliexpressId: "",
    ebayCampaignId: "",
    impactId: "",
    cjId: "",
    walmartId: "",
    rakutenId: "",
    rokomariId: ""
  },

  // CPC / CPM Ad Networks (Can also be updated live from Owner Panel)
  adNetworks: {
    adsterraTopBannerCode: "",
    adsterraNativeCode: "",
    adsterraSocialBarUrl: "",
    monetagScriptUrl: "",
    monetagZoneId: "",
    adsenseClient: ""
  },

  // Official Payout & Affiliate Dashboards for Owner Hub
  payoutDashboards: [
    { name: "Adsterra Publisher", url: "https://adsterra.com", note: "Min $5 (USDT/WebMoney/Payoneer)" },
    { name: "Monetag Publisher", url: "https://monetag.com", note: "Min $5 (USDT/Payoneer/Skrill)" },
    { name: "Google AdSense", url: "https://google.com", note: "Min $100 (Bank Wire)" },
    { name: "Amazon Associates", url: "https://amazon.com", note: "Payoneer / Bank" },
    { name: "Daraz Affiliate", url: "https://daraz.com.bd", note: "Local Bank / Mobile Banking" }
  ],

  // Fallback Banners when Ad Network slots are empty
  fallbackBanners: [
    {
      title: "Amazon Global Luxury & Tech Deals",
      subtitle: "Shop verified international brands with fast global shipping.",
      cta: "Explore Amazon Deals",
      url: "https://amazon.com"
    },
    {
      title: "Daraz Bangladesh Mega Flash Sale",
      subtitle: "Up to 60% off on Men's Fashion, Watches & Smart Gadgets.",
      cta: "Shop on Daraz BD",
      url: "https://daraz.com.bd"
    }
  ]
};
