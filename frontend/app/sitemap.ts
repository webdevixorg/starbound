import { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_FRONTEND_URL || 'https://logivis.com').replace(/\/+$/, '');
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '');

  try {
    // 1. Static Routes
    const staticRoutes = [
      '',
      '/about',
      '/shop',
      '/posts',
      '/faqs',
    ].map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: route === '' ? 1 : 0.8,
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
