import { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_FRONTEND_URL || 'https://logivis.com').replace(/\/+$/, '');
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '');

  try {
    // 1. Static Routes + High-Search Sri Lankan OBD-II DTC Reference Pages
    const topDtcCodes = [
      'P0300', 'P0301', 'P0302', 'P0303', 'P0304', 'P0171', 'P0172', 'P0101',
      'P0128', 'P0420', 'P0505', 'P0562', 'P0700', 'P0741', 'P0A80', 'P0A93',
      'P0AA6', 'P0A7F', 'P0A1F', 'P3000', 'P3190', 'P3191', 'P2711', 'P1890',
      'P3102', 'P312F', 'P3173', 'P31C2', 'P31E7', 'B29C1', 'C1201', 'C1241',
      'C1259', 'C1310', 'U0100', 'U0101', 'U0121', 'B0001',
    ];
    const staticRoutes = [
      '',
      '/about-us',
      '/shop',
      '/obd-codes',
      '/posts',
      '/help-center',
      '/contact-us',
      '/services',
      '/book-service',
      '/forum',
      '/how-to-videos',
      '/user-manuals',
      '/product-reviews',
      '/privacy-policy',
      '/terms-and-conditions',
      '/warranty',
      '/return-refund-policy',
      '/shipping-policy',
      ...topDtcCodes.map((c) => `/obd-codes/${c}`),
    ].map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: route === '' ? 1 : route === '/obd-codes' ? 0.9 : 0.8,
    }));

    // 2. Fetch Products
    let productRoutes: MetadataRoute.Sitemap = [];
    try {
      const productRes = await fetch(`${apiUrl}/products/f/`);
      if (productRes.ok) {
        const productData = await productRes.json();
        const products = productData.results || [];
        productRoutes = products.map((product: any) => ({
          url: `${baseUrl}/shop/${product.slug}`,
          lastModified: new Date(product.updated_at || Date.now()),
          changeFrequency: 'weekly' as const,
          priority: 0.8,
        }));
      }
    } catch (e) {
      console.error('Sitemap: Failed to fetch products', e);
    }

    // 3. Fetch Blog Posts
    let postRoutes: MetadataRoute.Sitemap = [];
    try {
      const postRes = await fetch(`${apiUrl}/posts/f/`);
      if (postRes.ok) {
        const postData = await postRes.json();
        const posts = postData.results || [];
        postRoutes = posts.map((post: any) => ({
          url: `${baseUrl}/posts/${post.slug}`,
          lastModified: new Date(post.updated_at || Date.now()),
          changeFrequency: 'weekly' as const,
          priority: 0.7,
        }));
      }
    } catch (e) {
      console.error('Sitemap: Failed to fetch posts', e);
    }

    return [...staticRoutes, ...productRoutes, ...postRoutes];
  } catch (error) {
    console.error('Error generating sitemap:', error);
    return [
      {
        url: baseUrl,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 1,
      },
    ];
  }
}
