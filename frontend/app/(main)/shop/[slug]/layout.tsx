import { Metadata } from 'next';
import { fetchProductBySlug } from '@/services/apiProducts';

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const resolvedParams = await params;
    
    // Ignore reserved static routes to prevent unnecessary API calls
    const reservedRoutes = ['cart', 'category', 'checkout', 'orders', 'wishlist'];
    if (reservedRoutes.includes(resolvedParams.slug)) {
      return {
        title: 'Starbound Shop',
      };
    }

    const product = await fetchProductBySlug(resolvedParams.slug);

    if (!product) {
      return {
        title: 'Product Not Found | Starbound Shop',
      };
    }

    return {
      title: `${product.title} | Starbound Shop`,
      description: product.description?.substring(0, 160) || `Buy ${product.title} at Starbound Shop`,
      alternates: {
        canonical: `/shop/${resolvedParams.slug}`,
      },
      openGraph: {
        title: product.title,
        description: product.description?.substring(0, 160),
        images: product.featured_image ? [product.featured_image] : [],
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: product.title,
        description: product.description?.substring(0, 160),
        images: product.featured_image ? [product.featured_image] : [],
      },
    };
  } catch {
    return {
      title: 'Starbound Shop',
    };
  }
}

export default function ShopProductLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
