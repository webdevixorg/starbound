'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { toast } from 'react-toastify';

import SafeImage from '@/components/UI/SafeImage';
import { getPublicImageUrl } from '@/helpers/media';
import { formatDate, stripHtmlTags } from '@/helpers/common';
import {
  fetchPostsByAuthor,
  fetchPublicAuthor,
  PublicAuthor,
} from '@/services/api';
import { Post } from '@/types/types';

const PAGE_SIZE = 9;

const DEFAULT_BIO =
  'A passionate writer and expert in automotive industry, sharing insights and knowledge with our community.';

/* ----------------------------- Skeletons ----------------------------- */

const AuthorSkeleton: React.FC = () => (
  <main className="min-h-screen">
    <div className="h-56 sm:h-64 bg-gray-200 animate-pulse" />
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 -mt-20">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 flex flex-col sm:flex-row gap-6">
        <Skeleton width={128} height={128} borderRadius={24} />
        <div className="flex-1">
          <Skeleton width={240} height={32} />
          <Skeleton count={2} className="mt-3" />
          <div className="flex gap-3 mt-4">
            <Skeleton width={100} height={56} />
            <Skeleton width={100} height={56} />
            <Skeleton width={100} height={56} />
          </div>
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 mt-10">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <Skeleton height={180} />
            <div className="p-5">
              <Skeleton width="80%" height={20} />
              <Skeleton count={2} className="mt-2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </main>
);

/* ----------------------------- Post Card ----------------------------- */

const AuthorPostCard: React.FC<{ post: Post }> = ({ post }) => {
  const excerpt = stripHtmlTags(post.description || '').slice(0, 140);
  const category = post.categories?.[0];

  return (
    <article className="group bg-white rounded-2xl border border-gray-200/70 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 focus-within:ring-2 focus-within:ring-[#ff003eeb]">
      <Link
        href={`/posts/${post.slug}`}
        className="block focus:outline-none"
        aria-label={`Read article: ${post.title}`}
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-gray-100">
          <SafeImage
            alt={post.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            images={[
              {
                image_path: getPublicImageUrl(
                  'posts',
                  post.id,
                  post.images?.[0]?.image_path
                ),
              },
            ]}
            fallback="/images/placeholders/612x612.png"
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          {category && (
            <span className="absolute top-3 left-3 px-3 py-1 text-xs font-semibold text-white bg-[#FF003E]/90 rounded-full backdrop-blur-sm">
              {category.name}
            </span>
          )}
        </div>
        <div className="p-5">
          <time
            dateTime={post.created_at}
            className="text-xs font-medium uppercase tracking-wide text-gray-500"
          >
            {formatDate(post.created_at)}
          </time>
          <h3 className="mt-2 text-lg font-bold text-gray-900 leading-snug line-clamp-2 group-hover:text-[#C2002F] transition-colors">
            {post.title}
          </h3>
          {excerpt && (
            <p className="mt-2 text-sm text-gray-600 line-clamp-3">{excerpt}…</p>
          )}
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#C2002F]">
            Read article
            <svg
              className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </span>
        </div>
      </Link>
    </article>
  );
};

/* ------------------------------- Page -------------------------------- */

const AuthorPage: React.FC = () => {
  const params = useParams<{ slug: string }>();
  const authorSlug = params?.slug;

  const [author, setAuthor] = useState<PublicAuthor | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!authorSlug) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const [authorData, postData] = await Promise.all([
          fetchPublicAuthor(authorSlug),
          fetchPostsByAuthor(authorSlug, 1, PAGE_SIZE),
        ]);
        if (!active) return;
        setAuthor(authorData);
        setPosts(postData.results || []);
        setHasMore(Boolean(postData.next));
        setPage(1);
      } catch (error: any) {
        if (!active) return;
        if (error?.response?.status === 404) {
          setNotFound(true);
        } else {
          toast.error('Unable to load author profile. Please try again.');
          setNotFound(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [authorSlug]);

  useEffect(() => {
    if (author) {
      document.title = `${author.full_name} – Author | Logivis Automotive`;
    }
  }, [author]);

  const loadMore = useCallback(async () => {
    if (!authorSlug || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const data = await fetchPostsByAuthor(authorSlug, next, PAGE_SIZE);
      setPosts((prev) => [...prev, ...(data.results || [])]);
      setHasMore(Boolean(data.next));
      setPage(next);
    } catch {
      toast.error('Could not load more articles.');
    } finally {
      setLoadingMore(false);
    }
  }, [authorSlug, page, loadingMore]);

  if (loading) return <AuthorSkeleton />;

  if (notFound || !author) {
    return (
      <main className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="mx-auto mb-6 w-20 h-20 rounded-3xl bg-gradient-to-br from-[#FF003E] to-orange-400 flex items-center justify-center shadow-lg shadow-orange-500/30">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Author not found</h1>
          <p className="mt-2 text-gray-600">
            This author doesn&apos;t exist or hasn&apos;t published any articles yet.
          </p>
          <Link
            href="/posts"
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#ff003eeb] text-white font-semibold hover:bg-[#C2002F] hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#ff003eeb]"
          >
            Browse all posts
          </Link>
        </div>
      </main>
    );
  }

  const bio = author.profile?.bio?.trim() || DEFAULT_BIO;
  const avatar = getPublicImageUrl(
    'profiles',
    author.id,
    author.profile?.image_path || ''
  );
  const memberSince = new Date(author.date_joined).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  return (
    <main className="min-h-screen pb-16">
      {/* Hero banner */}
      <section
        aria-hidden="true"
        className="relative h-56 sm:h-64 overflow-hidden bg-gradient-to-br from-gray-900 via-slate-800 to-gray-900"
      >
        <div className="absolute -top-24 -right-16 w-96 h-96 rounded-full bg-[#FF003E]/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-10 w-96 h-96 rounded-full bg-orange-400/20 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)] [background-size:24px_24px]" />
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 -mt-24 relative">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex items-center gap-2 text-sm text-white/80">
            <li><Link href="/" className="hover:text-white">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href="/posts" className="hover:text-white">Posts</Link></li>
            <li aria-hidden="true">/</li>
            <li className="text-white font-medium truncate" aria-current="page">{author.full_name}</li>
          </ol>
        </nav>

        {/* Author card */}
        <header className="bg-white/90 backdrop-blur-xl rounded-2xl border border-gray-200/60 shadow-xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row gap-6 sm:items-start">
            <div className="relative flex-shrink-0 self-center sm:self-start">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden ring-4 ring-white shadow-lg relative bg-gray-100">
                <SafeImage
                  alt={`Portrait of ${author.full_name}`}
                  className="w-full h-full object-cover"
                  images={[{ image_path: avatar }]}
                  fallback="/images/placeholders/612x612.png"
                  fill
                  sizes="128px"
                  priority
                />
              </div>
              <span
                className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-gradient-to-br from-[#FF003E] to-orange-400 flex items-center justify-center shadow-lg ring-2 ring-white"
                title="Verified author"
              >
                <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span className="sr-only">Verified author</span>
              </span>
            </div>

            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C2002F]">Author</p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-gray-900">{author.full_name}</h1>
              <p className="mt-3 text-gray-600 leading-relaxed max-w-2xl mx-auto sm:mx-0">{bio}</p>

              {/* Stats */}
              <dl className="mt-6 grid grid-cols-3 gap-3 max-w-md mx-auto sm:mx-0">
                <div className="rounded-xl bg-orange-50 border border-orange-100 px-3 py-3 text-center">
                  <dt className="text-xs text-gray-600">Articles</dt>
                  <dd className="text-xl font-bold text-gray-900">{author.post_count}</dd>
                </div>
                <div className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-3 text-center">
                  <dt className="text-xs text-gray-600">Topics</dt>
                  <dd className="text-xl font-bold text-gray-900">{author.categories.length}</dd>
                </div>
                <div className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-3 text-center">
                  <dt className="text-xs text-gray-600">Joined</dt>
                  <dd className="text-sm font-bold text-gray-900 leading-7">{memberSince}</dd>
                </div>
              </dl>

              {/* Topics */}
              {author.categories.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2 justify-center sm:justify-start" aria-label="Topics written about">
                  {author.categories.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/posts?category=${c.slug}`}
                        className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700 hover:bg-[#ff003eeb] hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff003eeb]"
                      >
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </header>

        {/* Articles */}
        <section className="mt-12" aria-labelledby="author-articles-heading">
          <div className="flex items-end justify-between mb-6">
            <h2 id="author-articles-heading" className="text-2xl font-bold text-gray-900">
              Articles by {author.first_name || author.full_name}
            </h2>
            <span className="text-sm text-gray-500">{author.post_count} published</span>
          </div>

          {posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
              <p className="text-gray-600">No published articles yet.</p>
              <Link href="/posts" className="mt-4 inline-block font-semibold text-[#C2002F] hover:underline">
                Explore other posts
              </Link>
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {posts.map((post) => (
                  <AuthorPostCard key={post.id} post={post} />
                ))}
              </div>

              {hasMore && (
                <div className="mt-10 text-center">
                  <button
                    id="author-load-more"
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gray-900 text-white font-semibold hover:bg-[#ff003eeb] disabled:opacity-60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#ff003eeb]"
                  >
                    {loadingMore ? 'Loading…' : 'Load more articles'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
};

export default AuthorPage;
