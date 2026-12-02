import type { Brand, CatalogProduct, Condition, ProductSpecs, ProductVariant } from "../types";

type ProductSeed = {
  slug: string;
  brand: Brand;
  name: string;
  family: string;
  shortDescription: string;
  description: string;
  image: string;
  specs: ProductSpecs;
  highlights: string[];
  basePriceUsdCents: number;
  storage: string[];
  colors: Array<{ name: string; hex: string }>;
  featured?: boolean;
  newArrival?: boolean;
  video?: string;
};

const seeds: ProductSeed[] = [
  {
    slug: "iphone-16-pro-max",
    brand: "Apple",
    name: "iPhone 16 Pro Max",
    family: "iPhone 16",
    shortDescription: "The ultimate iPhone with a 6.9-inch display and A18 Pro.",
    description:
      "A Grade 5 titanium flagship with the largest iPhone display, Camera Control, all-day battery life, and Apple Intelligence. Professionally inspected and sealed for brand-new orders or certified with a full condition report.",
    image: "/images/iphone-16-pro-max.webp",
    specs: {
      display: '6.9" LTPO Super Retina XDR · 120Hz',
      chip: "Apple A18 Pro",
      camera: "48MP Fusion + 48MP Ultra Wide + 12MP 5× Telephoto",
      battery: "Up to 33 hours video playback",
      connectivity: "5G · Wi-Fi 7 · USB-C · Thread networking",
      sim: "Dual eSIM / Nano-SIM by region",
      os: "iOS 18, upgradeable"
    },
    highlights: ["A18 Pro performance", "Camera Control", "5× optical zoom", "Titanium design"],
    basePriceUsdCents: 119900,
    storage: ["256GB", "512GB", "1TB"],
    colors: [
      { name: "Desert Titanium", hex: "#b8a58c" },
      { name: "Natural Titanium", hex: "#a7a59d" },
      { name: "Black Titanium", hex: "#353637" },
      { name: "White Titanium", hex: "#e4e3dc" }
    ],
    featured: true,
    newArrival: true,
  },
  {
    slug: "iphone-16-pro",
    brand: "Apple",
    name: "iPhone 16 Pro",
    family: "iPhone 16",
    shortDescription: "Pro camera power in a remarkably pocketable 6.3-inch design.",
    description:
      "iPhone 16 Pro pairs A18 Pro, advanced Pro camera controls, and a durable titanium finish with a compact 6.3-inch ProMotion display.",
    image: "/images/iphone-16-pro.webp",
    specs: {
      display: '6.3" LTPO Super Retina XDR · 120Hz',
      chip: "Apple A18 Pro",
      camera: "48MP Fusion + 48MP Ultra Wide + 12MP 5× Telephoto",
      battery: "Up to 27 hours video playback",
      connectivity: "5G · Wi-Fi 7 · USB-C",
      sim: "Dual eSIM / Nano-SIM by region",
      os: "iOS 18, upgradeable"
    },
    highlights: ["ProMotion display", "A18 Pro", "4K 120 fps Dolby Vision", "Titanium"],
    basePriceUsdCents: 99900,
    storage: ["128GB", "256GB", "512GB", "1TB"],
    colors: [
      { name: "Desert Titanium", hex: "#b8a58c" },
      { name: "Natural Titanium", hex: "#a7a59d" },
      { name: "Black Titanium", hex: "#353637" }
    ],
    featured: true,
    newArrival: true
  },
  {
    slug: "iphone-16",
    brand: "Apple",
    name: "iPhone 16",
    family: "iPhone 16",
    shortDescription: "A beautiful aluminum design with A18 and Camera Control.",
    description:
      "iPhone 16 brings A18 performance, an advanced dual-camera system, Camera Control, and vibrant color to everyday flagship experiences.",
    image: "/images/iphone-16.webp",
    specs: {
      display: '6.1" Super Retina XDR · OLED',
      chip: "Apple A18",
      camera: "48MP Fusion + 12MP Ultra Wide",
      battery: "Up to 22 hours video playback",
      connectivity: "5G · Wi-Fi 7 · USB-C",
      sim: "Dual eSIM / Nano-SIM by region",
      os: "iOS 18, upgradeable"
    },
    highlights: ["A18 chip", "Camera Control", "2× optical-quality zoom", "Action button"],
    basePriceUsdCents: 79900,
    storage: ["128GB", "256GB", "512GB"],
    colors: [
      { name: "Ultramarine", hex: "#66759a" },
      { name: "Teal", hex: "#a8c8c1" },
      { name: "Pink", hex: "#e6c7c3" },
      { name: "Black", hex: "#333536" }
    ],
    featured: true,
    newArrival: true
  },
  {
    slug: "iphone-15-pro-max",
    brand: "Apple",
    name: "iPhone 15 Pro Max",
    family: "iPhone 15",
    shortDescription: "A17 Pro, titanium, and a 5× tetraprism camera.",
    description:
      "The iPhone 15 Pro Max delivers console-class A17 Pro graphics, a versatile Pro camera system, USB-C, and a premium titanium build.",
    image: "/images/iphone-15-pro-max.webp",
    specs: {
      display: '6.7" LTPO Super Retina XDR · 120Hz',
      chip: "Apple A17 Pro",
      camera: "48MP Main + 12MP Ultra Wide + 12MP 5× Telephoto",
      battery: "Up to 29 hours video playback",
      connectivity: "5G · Wi-Fi 6E · USB-C 3",
      sim: "Dual eSIM / Nano-SIM by region",
      os: "iOS 17, upgradeable"
    },
    highlights: ["A17 Pro", "5× optical zoom", "Titanium", "USB-C 3 speeds"],
    basePriceUsdCents: 94900,
    storage: ["256GB", "512GB", "1TB"],
    colors: [
      { name: "Natural Titanium", hex: "#a7a59d" },
      { name: "Blue Titanium", hex: "#444d59" },
      { name: "Black Titanium", hex: "#353637" }
    ],
    featured: true
  },
  {
    slug: "iphone-15",
    brand: "Apple",
    name: "iPhone 15",
    family: "iPhone 15",
    shortDescription: "Dynamic Island, 48MP photography, and USB-C.",
    description:
      "iPhone 15 combines a bright OLED display, Dynamic Island, a 48MP main camera, and dependable all-day battery life.",
    image: "/images/iphone-15.webp",
    specs: {
      display: '6.1" Super Retina XDR · OLED',
      chip: "Apple A16 Bionic",
      camera: "48MP Main + 12MP Ultra Wide",
      battery: "Up to 20 hours video playback",
      connectivity: "5G · Wi-Fi 6 · USB-C",
      sim: "Dual eSIM / Nano-SIM by region",
      os: "iOS 17, upgradeable"
    },
    highlights: ["Dynamic Island", "48MP camera", "2× telephoto crop", "USB-C"],
    basePriceUsdCents: 67900,
    storage: ["128GB", "256GB", "512GB"],
    colors: [
      { name: "Blue", hex: "#c5d3d8" },
      { name: "Pink", hex: "#e4ced0" },
      { name: "Black", hex: "#343638" }
    ],
    featured: true
  },
  {
    slug: "iphone-14",
    brand: "Apple",
    name: "iPhone 14",
    family: "iPhone 14",
    shortDescription: "Dependable dual-camera performance and all-day battery.",
    description:
      "A proven flagship with a bright OLED screen, advanced dual-camera system, Crash Detection, and excellent everyday performance.",
    image: "/images/iphone-14.webp",
    specs: {
      display: '6.1" Super Retina XDR · OLED',
      chip: "Apple A15 Bionic",
      camera: "12MP Main + 12MP Ultra Wide",
      battery: "Up to 20 hours video playback",
      connectivity: "5G · Wi-Fi 6 · Lightning",
      sim: "Dual SIM / eSIM by region",
      os: "iOS 16, upgradeable"
    },
    highlights: ["A15 Bionic", "Photonic Engine", "Crash Detection", "Ceramic Shield"],
    basePriceUsdCents: 54900,
    storage: ["128GB", "256GB", "512GB"],
    colors: [
      { name: "Midnight", hex: "#31353b" },
      { name: "Starlight", hex: "#e4dfd2" },
      { name: "Blue", hex: "#a9bfd2" }
    ]
  },
  {
    slug: "iphone-13",
    brand: "Apple",
    name: "iPhone 13",
    family: "iPhone 13",
    shortDescription: "A fan-favorite balance of value, camera quality, and battery.",
    description:
      "iPhone 13 remains a smart premium choice with Cinematic mode, a powerful A15 Bionic chip, and strong battery life.",
    image: "/images/iphone-13.webp",
    specs: {
      display: '6.1" Super Retina XDR · OLED',
      chip: "Apple A15 Bionic",
      camera: "12MP Wide + 12MP Ultra Wide",
      battery: "Up to 19 hours video playback",
      connectivity: "5G · Wi-Fi 6 · Lightning",
      sim: "Dual SIM / eSIM by region",
      os: "iOS 15, upgradeable"
    },
    highlights: ["Cinematic mode", "A15 Bionic", "Sensor-shift OIS", "Ceramic Shield"],
    basePriceUsdCents: 43900,
    storage: ["128GB", "256GB", "512GB"],
    colors: [
      { name: "Midnight", hex: "#31353b" },
      { name: "Blue", hex: "#4d677b" },
      { name: "Pink", hex: "#e3c8c8" }
    ],
    featured: true
  },
  {
    slug: "iphone-11",
    brand: "Apple",
    name: "iPhone 11",
    family: "iPhone 11",
    shortDescription: "An accessible iPhone with dual cameras and Face ID.",
    description:
      "A budget-friendly entry into iPhone with a capable dual-camera system, Face ID, and reliable everyday performance.",
    image: "/images/iphone-11.webp",
    specs: {
      display: '6.1" Liquid Retina IPS · LCD',
      chip: "Apple A13 Bionic",
      camera: "12MP Wide + 12MP Ultra Wide",
      battery: "Up to 17 hours video playback",
      connectivity: "4G LTE · Wi-Fi 6 · Lightning",
      sim: "Dual SIM / eSIM by region",
      os: "iOS 14, upgradeable"
    },
    highlights: ["Night mode", "Face ID", "Dual-camera system", "A13 Bionic"],
    basePriceUsdCents: 29900,
    storage: ["64GB", "128GB", "256GB"],
    colors: [
      { name: "Black", hex: "#242526" },
      { name: "Purple", hex: "#d4cbda" },
      { name: "Green", hex: "#d0ddcf" }
    ]
  },
  {
    slug: "iphone-se-2022",
    brand: "Apple",
    name: "iPhone SE (2022)",
    family: "iPhone SE",
    shortDescription: "Compact 4.7-inch iPhone with A15 Bionic and Touch ID.",
    description:
      "The most compact iPhone in our collection, pairing A15 Bionic performance with a familiar home button and Touch ID.",
    image: "/images/iphone-se.webp",
    specs: {
      display: '4.7" Retina HD · IPS',
      chip: "Apple A15 Bionic",
      camera: "12MP Wide with Smart HDR 4",
      battery: "Up to 15 hours video playback",
      connectivity: "5G · Wi-Fi 6 · Lightning",
      sim: "Nano-SIM + eSIM",
      os: "iOS 15, upgradeable"
    },
    highlights: ["A15 Bionic", "Touch ID", "Compact design", "5G"],
    basePriceUsdCents: 22900,
    storage: ["64GB", "128GB", "256GB"],
    colors: [
      { name: "Midnight", hex: "#31353b" },
      { name: "Starlight", hex: "#e4dfd2" },
      { name: "Red", hex: "#b83335" }
    ]
  },
  {
    slug: "samsung-galaxy-s25-ultra",
    brand: "Samsung",
    name: "Samsung Galaxy S25 Ultra",
    family: "Galaxy S",
    shortDescription: "Galaxy AI, Snapdragon 8 Elite, and a 200MP ProVisual camera.",
    description:
      "Samsung's premium S-series flagship with a refined titanium frame, integrated S Pen, Galaxy AI, and an expansive 6.9-inch anti-reflective display.",
    image: "/images/samsung-s25-ultra.webp",
    specs: {
      display: '6.9" Dynamic AMOLED 2X · 120Hz',
      chip: "Snapdragon 8 Elite for Galaxy",
      camera: "200MP Wide + 50MP Ultra Wide + dual telephoto",
      battery: "5,000mAh · 45W wired charging",
      connectivity: "5G · Wi-Fi 7 · UWB · USB-C",
      sim: "Dual Nano-SIM + eSIM by region",
      os: "Android 15 · One UI 7"
    },
    highlights: ["Galaxy AI", "200MP camera", "Built-in S Pen", "Titanium frame"],
    basePriceUsdCents: 129900,
    storage: ["256GB", "512GB", "1TB"],
    colors: [
      { name: "Titanium Silver Blue", hex: "#b8c2ca" },
      { name: "Titanium Black", hex: "#323537" },
      { name: "Titanium Gray", hex: "#7b7d7e" }
    ],
    featured: true,
    newArrival: true,
  },
  {
    slug: "samsung-galaxy-s24-ultra",
    brand: "Samsung",
    name: "Samsung Galaxy S24 Ultra",
    family: "Galaxy S",
    shortDescription: "A 200MP Galaxy AI flagship with S Pen and 5× optical zoom.",
    description:
      "Galaxy S24 Ultra combines a flat 6.8-inch QHD+ display, Snapdragon 8 Gen 3, S Pen, and a versatile quad-camera system.",
    image: "/images/samsung-s24-ultra.webp",
    specs: {
      display: '6.8" Dynamic AMOLED 2X · QHD+ · 120Hz',
      chip: "Snapdragon 8 Gen 3 for Galaxy",
      camera: "200MP Wide + 12MP Ultra Wide + 10MP 3× + 50MP 5×",
      battery: "5,000mAh · 45W wired charging",
      connectivity: "5G · Wi-Fi 7 · UWB · USB-C",
      sim: "Dual Nano-SIM + eSIM by region",
      os: "Android 14 · One UI 6.1"
    },
    highlights: ["Galaxy AI", "200MP camera", "S Pen", "5× optical zoom"],
    basePriceUsdCents: 104900,
    storage: ["256GB", "512GB", "1TB"],
    colors: [
      { name: "Titanium Gray", hex: "#7b7d7e" },
      { name: "Titanium Black", hex: "#323537" },
      { name: "Titanium Violet", hex: "#aaa2ad" }
    ],
    featured: true
  },
  {
    slug: "samsung-galaxy-z-fold-6",
    brand: "Samsung",
    name: "Samsung Galaxy Z Fold6",
    family: "Galaxy Z",
    shortDescription: "A pocketable 7.6-inch cinematic canvas with Galaxy AI.",
    description:
      "Unfold a large immersive workspace powered by Snapdragon 8 Gen 3, with a cover display for quick interactions and advanced multitasking.",
    image: "/images/samsung-z-fold-6.webp",
    specs: {
      display: '7.6" main + 6.3" cover · Dynamic AMOLED 2X · 120Hz',
      chip: "Snapdragon 8 Gen 3 for Galaxy",
      camera: "50MP Wide + 12MP Ultra Wide + 10MP 3× Telephoto",
      battery: "4,400mAh · 25W wired charging",
      connectivity: "5G · Wi-Fi 6E · UWB · USB-C",
      sim: "Dual Nano-SIM + eSIM by region",
      os: "Android 14 · One UI 6.1.1"
    },
    highlights: ["Foldable 7.6-inch display", "Galaxy AI", "Multitasking", "S Pen support"],
    basePriceUsdCents: 149900,
    storage: ["256GB", "512GB", "1TB"],
    colors: [
      { name: "Silver Shadow", hex: "#b7b9bb" },
      { name: "Navy", hex: "#343c50" },
      { name: "Pink", hex: "#d8bdc6" }
    ],
    featured: true,
    newArrival: true
  },
  {
    slug: "samsung-galaxy-z-flip-6",
    brand: "Samsung",
    name: "Samsung Galaxy Z Flip6",
    family: "Galaxy Z",
    shortDescription: "A compact foldable with FlexCam and a 50MP main camera.",
    description:
      "Galaxy Z Flip6 folds flagship photography and Galaxy AI into a pocket-sized design with a useful FlexWindow and hands-free FlexCam.",
    image: "/images/samsung-z-flip-6.webp",
    specs: {
      display: '6.7" main + 3.4" FlexWindow · AMOLED · 120Hz',
      chip: "Snapdragon 8 Gen 3 for Galaxy",
      camera: "50MP Wide + 12MP Ultra Wide",
      battery: "4,000mAh · 25W wired charging",
      connectivity: "5G · Wi-Fi 6E · USB-C",
      sim: "Nano-SIM + eSIM by region",
      os: "Android 14 · One UI 6.1.1"
    },
    highlights: ["Pocketable foldable", "FlexCam", "50MP camera", "Galaxy AI"],
    basePriceUsdCents: 89900,
    storage: ["256GB", "512GB"],
    colors: [
      { name: "Silver Shadow", hex: "#b7b9bb" },
      { name: "Blue", hex: "#8ca9bf" },
      { name: "Mint", hex: "#b8d6c8" }
    ],
    featured: true
  },
  {
    slug: "samsung-galaxy-a55",
    brand: "Samsung",
    name: "Samsung Galaxy A55 5G",
    family: "Galaxy A",
    shortDescription: "A metal-framed 120Hz favorite with 50MP OIS photography.",
    description:
      "Galaxy A55 brings a premium metal frame, vivid Super AMOLED display, optical image stabilization, and long software support to the mid-range.",
    image: "/images/samsung-a55.webp",
    specs: {
      display: '6.6" Super AMOLED · FHD+ · 120Hz',
      chip: "Exynos 1480",
      camera: "50MP OIS Wide + 12MP Ultra Wide + 5MP Macro",
      battery: "5,000mAh · 25W wired charging",
      connectivity: "5G · Wi-Fi 6 · USB-C",
      sim: "Hybrid dual Nano-SIM",
      os: "Android 14 · One UI 6.1"
    },
    highlights: ["Metal frame", "120Hz AMOLED", "50MP OIS", "IP67"],
    basePriceUsdCents: 39900,
    storage: ["128GB", "256GB"],
    colors: [
      { name: "Awesome Ice Blue", hex: "#b8d3df" },
      { name: "Awesome Navy", hex: "#333e55" },
      { name: "Awesome Lilac", hex: "#c6bad3" }
    ],
    featured: true
  },
  {
    slug: "samsung-galaxy-a35",
    brand: "Samsung",
    name: "Samsung Galaxy A35 5G",
    family: "Galaxy A",
    shortDescription: "A vibrant 120Hz display and 50MP OIS camera for less.",
    description:
      "Galaxy A35 offers dependable 5G performance, a bright Super AMOLED display, optical stabilization, and a large 5,000mAh battery.",
    image: "/images/samsung-a35.webp",
    specs: {
      display: '6.6" Super AMOLED · FHD+ · 120Hz',
      chip: "Exynos 1380",
      camera: "50MP OIS Wide + 8MP Ultra Wide + 5MP Macro",
      battery: "5,000mAh · 25W wired charging",
      connectivity: "5G · Wi-Fi 6 · USB-C",
      sim: "Hybrid dual Nano-SIM",
      os: "Android 14 · One UI 6.1"
    },
    highlights: ["120Hz AMOLED", "50MP OIS", "5,000mAh", "IP67"],
    basePriceUsdCents: 29900,
    storage: ["128GB", "256GB"],
    colors: [
      { name: "Ice Blue", hex: "#b8d3df" },
      { name: "Navy", hex: "#333e55" },
      { name: "Lilac", hex: "#c6bad3" }
    ]
  },
  {
    slug: "samsung-galaxy-a15",
    brand: "Samsung",
    name: "Samsung Galaxy A15",
    family: "Galaxy A",
    shortDescription: "Essential Galaxy style with Super AMOLED and 5,000mAh.",
    description:
      "An accessible Galaxy smartphone with a vivid Super AMOLED screen, versatile 50MP camera, and long-lasting battery.",
    image: "/images/samsung-a15.webp",
    specs: {
      display: '6.5" Super AMOLED · FHD+ · 90Hz',
      chip: "MediaTek Helio G99",
      camera: "50MP Wide + 5MP Ultra Wide + 2MP Macro",
      battery: "5,000mAh · 25W wired charging",
      connectivity: "4G LTE · Wi-Fi 5 · USB-C",
      sim: "Dual Nano-SIM + dedicated microSD",
      os: "Android 14 · One UI 6"
    },
    highlights: ["Super AMOLED", "50MP camera", "5,000mAh", "microSD support"],
    basePriceUsdCents: 17900,
    storage: ["128GB", "256GB"],
    colors: [
      { name: "Blue Black", hex: "#282c38" },
      { name: "Light Blue", hex: "#aec9d9" },
      { name: "Yellow", hex: "#e4d58f" }
    ],
    featured: true
  }
];

const storagePremium: Record<string, number> = {
  "64GB": 0,
  "128GB": 6000,
  "256GB": 14000,
  "512GB": 28000,
  "1TB": 50000
};

function createVariants(seed: ProductSeed): ProductVariant[] {
  const variants: ProductVariant[] = [];
  for (const condition of ["brand-new", "certified-pre-owned"] as Condition[]) {
    for (const [storageIndex, storage] of seed.storage.entries()) {
      for (const [colorIndex, color] of seed.colors.entries()) {
        if (condition === "certified-pre-owned" && (storageIndex > 1 || colorIndex > 1)) continue;
        const base = seed.basePriceUsdCents + (storagePremium[storage] ?? 0);
        const conditionFactor = condition === "brand-new" ? 1 : 0.78;
        const stock =
          condition === "brand-new"
            ? 4 + ((storageIndex + colorIndex + seed.slug.length) % 8)
            : 1 + ((storageIndex + colorIndex) % 3);
        variants.push({
          id: `${seed.slug}-${condition === "brand-new" ? "new" : "cpo"}-${storage.toLowerCase()}-${colorIndex + 1}`,
          productId: seed.slug,
          sku: `MTS-${seed.brand === "Apple" ? "APL" : "SAM"}-${seed.slug
            .replace(/^(iphone|samsung-galaxy)-/, "")
            .replace(/[^a-z0-9]/g, "")
            .slice(0, 12)
            .toUpperCase()}-${storage.replace("GB", "").replace("TB", "T")}-${colorIndex + 1}-${
            condition === "brand-new" ? "N" : "C"
          }`,
          storage,
          color: color.name,
          colorHex: color.hex,
          condition,
          priceUsdCents: Math.round((base * conditionFactor) / 100) * 100,
          stock
        });
      }
    }
  }
  return variants;
}

export const CATALOG: CatalogProduct[] = seeds.map((seed, index) => ({
  id: seed.slug,
  slug: seed.slug,
  brand: seed.brand,
  name: seed.name,
  family: seed.family,
  shortDescription: seed.shortDescription,
  description: seed.description,
  image: seed.image,
  gallery: [seed.image],
  video: seed.video,
  specs: seed.specs,
  highlights: seed.highlights,
  featured: seed.featured ?? false,
  newArrival: seed.newArrival ?? false,
  createdAt: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
  variants: createVariants(seed)
}));

export function getProductBySlug(slug: string) {
  return CATALOG.find((product) => product.slug === slug);
}

export function getVariantById(id: string) {
  for (const product of CATALOG) {
    const variant = product.variants.find((item) => item.id === id);
    if (variant) return { product, variant };
  }
  return undefined;
}

export function getFeaturedProducts(limit = 8) {
  return CATALOG.filter((product) => product.featured).slice(0, limit);
}

export function getRelatedProducts(product: CatalogProduct, limit = 4) {
  return CATALOG.filter((item) => item.id !== product.id && item.brand === product.brand).slice(0, limit);
}

export function getStartingPrice(product: CatalogProduct) {
  return Math.min(...product.variants.map((variant) => variant.priceUsdCents));
}

export function getTradeInBaseValue(slug: string) {
  const product = getProductBySlug(slug);
  if (!product) return 20000;
  const newest = Math.max(...product.variants.map((variant) => variant.priceUsdCents));
  return Math.round((newest * 0.56) / 100) * 100;
}

export const TRADE_IN_MODELS = CATALOG.filter((product) =>
  ["iphone-16-pro-max", "iphone-16-pro", "iphone-15-pro-max", "iphone-14", "iphone-13", "iphone-12", "iphone-11", "samsung-galaxy-s25-ultra", "samsung-galaxy-s24-ultra", "samsung-galaxy-z-fold-6", "samsung-galaxy-z-flip-6", "samsung-galaxy-a55"].includes(
    product.slug
  )
);

export const REVIEWS = [
  {
    id: "review-1",
    customerName: "Amina N.",
    country: "Uganda",
    rating: 5,
    title: "Clear communication from Mombasa to Kampala",
    body: "The team confirmed the exact iPhone, battery condition, and MTN payment steps before dispatch. My phone arrived safely and the reference number made follow-up easy.",
    productName: "iPhone 15 Pro Max",
    verified: true,
    createdAt: "2026-09-18T10:00:00Z"
  },
  {
    id: "review-2",
    customerName: "Brian K.",
    country: "Kenya",
    rating: 5,
    title: "Professional and transparent",
    body: "I inspected my Samsung at the Mombasa shop. No pressure, clear warranty terms, and they helped move everything from my old phone.",
    productName: "Galaxy S24 Ultra",
    verified: true,
    createdAt: "2026-10-02T12:30:00Z"
  },
  {
    id: "review-3",
    customerName: "Chipo M.",
    country: "Zimbabwe",
    rating: 5,
    title: "The pro-forma invoice made everything easier",
    body: "I knew the device specification, USD total, Mukuru steps, and delivery estimate before paying. The update at each stage was excellent.",
    productName: "iPhone 14",
    verified: true,
    createdAt: "2026-10-21T08:15:00Z"
  }
] as const;