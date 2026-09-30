'use client';

import Link from 'next/link'; // Add this import
import { Post, Product } from '@/types/types';
import { usePathname } from 'next/navigation';

type BreadcrumbsProps = {
  product?: Product | null;
  post?: Post | null;
  optional?: string;
};

const BreadcrumbsComponent = ({
  product,
  post,
  optional,
}: BreadcrumbsProps) => {
  const pathname = usePathname();
  const pathSegments = (pathname ?? '').split('/').filter(Boolean);
  const pageName =
    pathSegments[0]?.charAt(0).toUpperCase() + pathSegments[0]?.slice(1) ||
    'Home';
  const baseHref = `/${pathSegments[0]}`;

  // Helper function to render the category breadcrumb
  const renderCategory = () => {
    let categories = product?.categories || post?.categories;
    
    if (categories) {
      if (Array.isArray(categories)) {
        categories = categories.filter((category: any) => !category?.name?.toLowerCase().replace(/\s+/g, '').includes('autopart'));
        if (categories.length === 0) return null;
      } else if (typeof categories === 'string' && (categories as string).toLowerCase().replace(/\s+/g, '').includes('autopart')) {
        return null;
      }

      const categoryNames = Array.isArray(categories)
        ? categories.map((category) => category.name).join(', ')
        : categories;

      const categorySlug = Array.isArray(categories)
        ? categories
            .map((category) => category.slug.trim().replace(/\s+/g, ''))
            .join('_') // Remove spaces and replace hyphens with underscores
        : categories; // Remove spaces and replace hyphens if it's a single category

      return (
        <li>
          <Link
            href={`${baseHref}/categories/${categorySlug}`}
            className="underline"
          >
            {categoryNames}
          </Link>
        </li>
      );
    }
    return null;
  };

  // Helper function to render the product/post title
  const renderTitle = () => {
    if (product) {
      return product.title || 'Loading...';
    } else if (post) {
      return post.title || 'Loading...';
    }
    return 'Loading...';
  };

  return (
    <nav aria-label="breadcrumb" className="text-sm">
      <ol className="inline-flex space-x-2">
        <li>
          <Link href="/" className="underline">
            Home
          </Link>
        </li>
        <li>
          <span className="text-gray-500">/</span>
        </li>
        <li>
          <Link href={baseHref} className="underline">
            {pageName}
          </Link>
        </li>

        {(product || post) && (
          <>
            <li>
              <span className="text-gray-500">/</span>
            </li>
            {renderCategory()}
            {renderCategory() && (
              <li>
                <span className="text-gray-500">/</span>
              </li>
            )}
            <li>
              <span className="text-gray-700">{renderTitle()}</span>
            </li>
          </>
        )}

        {optional && (
          <>
            <li>
              <span className="text-gray-500">/</span>
            </li>
            <li>
              <Link href={optional} className="underline">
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
