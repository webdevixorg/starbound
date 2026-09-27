import React from 'react';
import type { Metadata } from 'next';
import { fetchPostBySlug } from '@/services/api';
import { getPublicImageUrl } from '@/helpers/media';

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const resolvedParams = await params;
    const post = await fetchPostBySlug('post', resolvedParams.slug);

    if (!post) {
      return {
        title: 'Post Not Found | Starbound Blog',
      };
    }

    const featuredImage = post.images?.[0]?.image_path 
      ? getPublicImageUrl('posts', post.id, post.images[0].image_path)
      : undefined;

    // Use a basic regex to strip HTML tags from description if needed, or just use title
    const plainDescription = post.title || 'Read this post on Starbound Blog';

    return {
      title: `${post.title} | Starbound Blog`,
      description: plainDescription.substring(0, 160),
      alternates: {
        canonical: `/posts/${resolvedParams.slug}`,
      },
      openGraph: {
        title: post.title,
        description: plainDescription.substring(0, 160),
        images: featuredImage ? [featuredImage] : [],
        type: 'article',
      },
      twitter: {
        card: 'summary_large_image',
        title: post.title,
        description: plainDescription.substring(0, 160),
        images: featuredImage ? [featuredImage] : [],
      },
    };
  } catch {
    return {
      title: 'Starbound Blog',
    };
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
