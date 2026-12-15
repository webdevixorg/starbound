import { LOGIVIS_BRAND } from './brand';

export interface SiteSettingsShape {
  company: {
    name: string;
    address: string;
    phone: string;
    email: string;
    description: string;
    currency: string;
  };
  socials: {
    facebook: string;
    twitter: string;
    youtube: string;
    instagram: string;
  };
  links: {
    company: Array<{ label: string; href: string }>;
    support: Array<{ label: string; href: string }>;
    services: Array<{ label: string; href: string }>;
  };
}

export const siteSettings: SiteSettingsShape = {
  company: {
    name: LOGIVIS_BRAND.name,
    address: 'Island-Wide Courier Delivery, Sri Lanka',
    phone: LOGIVIS_BRAND.phoneDisplay,
    email: LOGIVIS_BRAND.email,
    description: LOGIVIS_BRAND.description,
    currency: LOGIVIS_BRAND.currencyCode,
  },
  socials: {
    facebook: LOGIVIS_BRAND.socials.facebook,
    twitter: LOGIVIS_BRAND.socials.tiktok,
    youtube: LOGIVIS_BRAND.socials.youtube,
    instagram: LOGIVIS_BRAND.socials.instagram,
  },
  links: {
    company: [
      { label: 'About Us', href: '/about-us' },
      { label: 'Shop All Parts', href: '/shop' },
      { label: 'Maintenance Guides', href: '/posts' },
      { label: 'Community Forum', href: '/forum' },
      { label: 'Send Feedback', href: '/feedback' },
    ],
    support: [
      { label: 'Contact Us', href: '/contact-us' },
      { label: 'Help Center', href: '/help-center' },
      { label: 'Warranty & Returns', href: '/warranty' },
      { label: 'Privacy Policy', href: '/privacy-policy' },
      { label: 'Terms of Use', href: '/terms-of-use' },
    ],
    services: [
      { label: 'Engine & Filters', href: '/shop?query=filter' },
      { label: 'Brake Pads & Maintenance', href: '/shop?query=brake' },
      { label: 'Ignition & Electrical', href: '/shop?query=spark%20plug' },
      { label: 'Wipers & Visibility', href: '/shop?query=wiper' },
      { label: 'Oils, CVT Fluids & Coolants', href: '/shop?query=oil' },
      { label: 'Car Care & Detailing', href: '/shop?query=car%20care' },
    ],
  },
};
