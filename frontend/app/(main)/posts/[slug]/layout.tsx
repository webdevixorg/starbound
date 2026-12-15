import React from 'react';
import type { Metadata } from 'next';
import { fetchPostBySlug } from '@/services/api';
import { getPublicImageUrl } from '@/helpers/media';
import { LOGIVIS_BRAND, sanitizeEditorialHtml } from '@/config/brand';

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const resolvedParams = await params;
    const post = await fetchPostBySlug('post', resolvedParams.slug);

    if (!post) {
      return {
        title: 'Maintenance Guide Not Found',
      };
    }

    const featuredImage = post.images?.[0]?.image_path
      ? getPublicImageUrl('posts', post.id, post.images[0].image_path)
      : undefined;

    const cleanSnippet = sanitizeEditorialHtml(post.description || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const plainDescription =
      cleanSnippet.substring(0, 160) ||
      `${post.title} — Maintenance guide by the Logivis Technical Team.`;

    return {
      title: post.title,
      description: plainDescription,
      authors: [{ name: 'Logivis Technical Team' }],
      alternates: {
        canonical: `/posts/${resolvedParams.slug}`,
      },
      openGraph: {
        title: `${post.title} | ${LOGIVIS_BRAND.name}`,
        description: plainDescription,
        images: featuredImage ? [featuredImage] : [],
        type: 'article',
      },
      twitter: {
        card: 'summary_large_image',
        title: `${post.title} | ${LOGIVIS_BRAND.name}`,
        description: plainDescription,
        images: featuredImage ? [featuredImage] : [],
      },
    };
  } catch {
    return {
      title: 'Maintenance Guides & Technical Blog',
    };
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
