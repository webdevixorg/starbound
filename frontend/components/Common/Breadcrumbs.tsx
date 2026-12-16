'use client';

import React from 'react';
import Link from 'next/link';
import { Post, Product } from '@/types/types';
import { usePathname } from 'next/navigation';

type BreadcrumbsProps = {
  product?: Product | null;
  post?: Post | null;
  optional?: string;
};

const formatSegmentLabel = (segment: string) =>
  segment
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const BreadcrumbsComponent = ({
  product,
  post,
  optional,
}: BreadcrumbsProps) => {
  const pathname = usePathname();
  const pathSegments = (pathname ?? '').split('/').filter(Boolean);
  const baseSegment = pathSegments[0] || '';
  const pageName = baseSegment ? formatSegmentLabel(baseSegment) : 'Home';
  const baseHref = baseSegment ? `/${baseSegment}` : '/';

  const extraSegments =
    !product && !post && !optional && pathSegments.length > 1
      ? pathSegments.slice(1)
      : [];

  // Compute category segment once
  const categoryData = React.useMemo(() => {
    let categories = product?.categories || post?.categories;
    if (!categories) return null;

    if (Array.isArray(categories)) {
      categories = categories.filter(
        (category: any) =>
          !category?.name?.toLowerCase().replace(/\s+/g, '').includes('autopart')
      );
      if (categories.length === 0) return null;
      const categoryNames = categories.map((c: any) => c.name).join(', ');
      const categorySlug = categories
        .map((c: any) => String(c.slug || '').trim().replace(/\s+/g, ''))
        .filter(Boolean)
        .join('_');
      return { name: categoryNames, slug: categorySlug };
    }

    if (
      typeof categories === 'string' &&
      (categories as string).toLowerCase().replace(/\s+/g, '').includes('autopart')
    ) {
      return null;
    }

    return {
      name: String(categories),
      slug: String(categories).trim().replace(/\s+/g, ''),
    };
  }, [product?.categories, post?.categories]);

  const titleText = product
    ? product.title || 'Loading...'
    : post
      ? post.title || 'Loading...'
      : 'Loading...';

  const separator = (
    <li aria-hidden="true" className="shrink-0 text-gray-400 select-none">
      /
    </li>
  );

  return (
    <nav
      aria-label="breadcrumb"
      className="w-full max-w-full overflow-hidden text-xs sm:text-sm text-gray-500"
    >
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
        <li className="shrink-0">
          <Link
            href="/"
            className="hover:text-[#C2002F] transition-colors font-medium"
          >
            Home
          </Link>
        </li>

        {baseSegment && (
          <>
            {separator}
            <li className="shrink-0">
              {extraSegments.length === 0 && !product && !post && !optional ? (
                <span
                  aria-current="page"
                  className="text-gray-900 font-semibold"
                >
                  {pageName}
                </span>
              ) : (
                <Link
                  href={baseHref}
                  className="hover:text-[#C2002F] transition-colors font-medium"
                >
                  {pageName}
                </Link>
              )}
            </li>
          </>
        )}

        {extraSegments.map((seg, idx) => {
          const isLast = idx === extraSegments.length - 1;
          const href = `/${pathSegments.slice(0, idx + 2).join('/')}`;
          const label = formatSegmentLabel(seg);
          return (
            <React.Fragment key={href}>
              {separator}
              <li className="min-w-0 max-w-full">
                {isLast ? (
                  <span
                    aria-current="page"
                    className="block truncate font-semibold text-gray-900"
                  >
                    {label}
                  </span>
                ) : (
                  <Link
                    href={href}
                    className="block truncate hover:text-[#C2002F] transition-colors font-medium"
                  >
                    {label}
                  </Link>
                )}
              </li>
            </React.Fragment>
          );
        })}

        {(product || post) && (
          <>
            {categoryData && (
              <>
                {separator}
                <li className="min-w-0 max-w-[180px] sm:max-w-xs">
                  <Link
                    href={`${baseHref}/categories/${categoryData.slug}`}
                    title={categoryData.name}
                    className="block truncate hover:text-[#C2002F] transition-colors font-medium"
                  >
                    {categoryData.name}
                  </Link>
                </li>
              </>
            )}
            {!product && (
              <>
                {separator}
                <li className="min-w-0 max-w-full flex-1 sm:flex-initial">
                  <span
                    aria-current="page"
                    title={titleText}
                    className="block truncate sm:whitespace-normal font-semibold text-gray-900"
                  >
                    {titleText}
                  </span>
                </li>
              </>
            )}
          </>
        )}

        {optional && (
          <>
            {separator}
            <li className="min-w-0 max-w-full">
              <Link
                href={optional}
                className="block truncate hover:text-[#C2002F] transition-colors font-medium"
              >
                {optional}
              </Link>
            </li>
          </>
        )}
      </ol>
    </nav>
  );
};

export default BreadcrumbsComponent;
