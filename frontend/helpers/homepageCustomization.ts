/**
 * Homepage customization helper.
 *
 * Provides two public functions:
 *  - `getHomepageCustomization()` – returns runtime customization settings
 *    (e.g. a deal-of-the-week product override) that can be sourced from an
 *    API, a CMS, or hard-coded defaults.
 *  - `buildHomepageView(customization?)` – returns the full structural view
 *    model used by the homepage component (hero slides, etc.).
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface HeroSlide {
  badge: string;
  title: string;
  description: string;
  ctaText: string;
  link: string;
  image: string;
  /** When true the badge uses an inverted colour scheme (white text on brand bg). */
  invertBadge?: boolean;
}

export interface RightBanner {
  title: string;
  description?: string;
  subtitle: string;
  link: string;
  image: string;
  backgroundColor?: string;
  textColor?: 'dark' | 'light';
}

export interface SidebarBanner {
  title: string;
  subtitle: string;
  link: string;
  image: string;
}

export interface HomepageView {
  heroSlides: HeroSlide[];
  rightBanners?: [RightBanner, RightBanner];
  sidebarBanner?: SidebarBanner;
  tripleBanners?: [RightBanner, RightBanner, RightBanner];
  showTriplePromoBanners?: boolean;
}

export interface HomepageCustomization {
  /** Override the product used in the "Deal of the Week" section. */
  dealProductId?: number | null;
  /** Override hero slides (replaces the defaults when provided). */
  heroSlides?: HeroSlide[];
  /** Override the two side banners (top and bottom). */
  rightBanners?: [RightBanner, RightBanner];
  /** Override the sidebar banner next to latest products. */
  sidebarBanner?: SidebarBanner;
  /** Override the three promo banners below trending. */
  tripleBanners?: [RightBanner, RightBanner, RightBanner];
  /** Toggle visibility of the triple promo banners section. */
  showTriplePromoBanners?: boolean;
}

// ---------------------------------------------------------------------------
// Default hero slides
// ---------------------------------------------------------------------------

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    badge: 'New Arrivals',
    title: 'Discover\nOur Latest\nCollection',
    description: 'Explore our handpicked selection of premium products at unbeatable prices.',
    ctaText: 'Shop Now',
    link: '/shop',
    image: 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media/placeholders/hero-1.jpg',
    invertBadge: false,
  },
  {
    badge: 'Best Sellers',
    title: 'Top Rated\nProducts',
    description: 'Browse our most loved items, rated and reviewed by thousands of customers.',
    ctaText: 'View Collection',
    link: '/shop?filter=featured',
    image: 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media/placeholders/hero-2.jpg',
    invertBadge: true,
  },
  {
    badge: 'Special Offer',
    title: 'Up To 30%\nOff Selected\nItems',
    description: 'Limited-time deals on top brands — grab yours before stock runs out.',
    ctaText: 'See Deals',
    link: '/shop?filter=sale',
    image: 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media/placeholders/hero-3.jpg',
    invertBadge: false,
  },
];

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------

const CUSTOMIZATION_STORAGE_KEY = 'homepage_customization_v1';

/**
 * Returns the current homepage customization settings.
 *
 * Extend this function to read from an API, a CMS, or localStorage as needed.
 * Returns sensible defaults so the page always renders correctly.
 */
export function getHomepageCustomization(): HomepageCustomization {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(CUSTOMIZATION_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as HomepageCustomization;
      }
    } catch (e) {
      console.error('Error reading homepage customization from localStorage', e);
    }
  }

  return {
    dealProductId: null,
    heroSlides: undefined, // undefined → buildHomepageView will use DEFAULT_HERO_SLIDES
    rightBanners: undefined,
    sidebarBanner: undefined,
    tripleBanners: undefined,
    showTriplePromoBanners: true,
  };
}

/**
 * Saves the current homepage customization settings.
 */
export function saveHomepageCustomization(data: HomepageCustomization): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(data));
      window.dispatchEvent(new Event('homepageCustomizationChanged'));
    } catch (e) {
      console.error('Error saving homepage customization to localStorage', e);
    }
  }
}

export const DEFAULT_TRIPLE_BANNERS: RightBanner[] = [
  {
    subtitle: 'From Rs. 4,500',
    title: 'DISC BRAKE',
    description: 'FOR ANY VEHICLE',
    link: '/shop',
    image: 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media/placeholders/triple-banner-1.png',
    backgroundColor: '#f4f4f4',
    textColor: 'dark',
  },
  {
    subtitle: 'From Rs. 2,800',
    title: 'REAR SHOCK',
    description: 'TEMPLEHORSE 280MM',
    link: '/shop',
    image: 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media/placeholders/triple-banner-2.png',
    backgroundColor: '#e05c0b',
    textColor: 'light',
  },
  {
    subtitle: 'From Rs. 3,900',
    title: 'BLUE WHEEL',
    description: 'XP/RANGER XP 900',
    link: '/shop',
    image: 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media/placeholders/triple-banner-3.png',
    backgroundColor: '#f4f4f4',
    textColor: 'dark',
  },
];

/**
 * Builds the full structural view model for the homepage.
 *
 * @param customization - Optional customization object returned by
 *   `getHomepageCustomization()`.  When omitted, all defaults are used.
 */
export function buildHomepageView(customization?: HomepageCustomization): HomepageView {
  // Migration logic: If the saved triple banners don't have backgroundColor (meaning they are old),
  // override them with the defaults so the layout doesn't break.
  const hasValidTripleBanners = customization?.tripleBanners && customization.tripleBanners[0]?.backgroundColor;
  
  return {
    heroSlides: customization?.heroSlides ?? DEFAULT_HERO_SLIDES,
    rightBanners: customization?.rightBanners,
    sidebarBanner: customization?.sidebarBanner,
    tripleBanners: hasValidTripleBanners ? customization.tripleBanners : (DEFAULT_TRIPLE_BANNERS as [RightBanner, RightBanner, RightBanner]),
    showTriplePromoBanners: customization?.showTriplePromoBanners ?? true,
  };
}
