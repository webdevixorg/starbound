import React, { useState, useEffect } from 'react';
import { Popover, Transition } from '@headlessui/react';
import { usePathname, useSearchParams } from 'next/navigation';
import ArrowDownIcon from '@/components/UI/Icons/ArrowDown';
import MegaMenu from './MegaMenu';
import ErrorBoundary from '@/components/UI/ErrorBoundary';
import Link from 'next/link';

interface SubItem {
  label: string;
  href: string;
}

interface MenuItem {
  title: string;
  href: string;
  items: SubItem[];
}

interface NavigationItemBase {
  label: string;
  href: string;
  direct?: boolean;
}

interface NavigationItemWithSubItems extends NavigationItemBase {
  subItems?: SubItem[];
  megaMenu?: undefined;
}

export interface MegaMenuImage {
  url: string;
  alt: string;
  href: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  price?: string;
  textColor?: string;
}

interface NavigationItemWithMegaMenu extends NavigationItemBase {
  megaMenu: boolean;
  items: MenuItem[];
  images?: MegaMenuImage[];
  products?: string[];
  layout?: 'default' | 'showcase' | 'shop-by' | 'categories-products';
  showcaseTitle?: string;
  showcaseDescription?: string;
  showcaseLinkText?: string;
  subItems?: undefined;
}

type NavigationItem = NavigationItemWithSubItems | NavigationItemWithMegaMenu;

interface NavigationProps {
  item: NavigationItem;
}

const Navigation: React.FC<NavigationProps> = ({ item }) => {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Close menu when URL changes
  useEffect(() => {
    setIsOpen(false);
  }, [pathname, searchParams]);

  const handleMouseEnter = () => {
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    setIsOpen(false);
  };

  return (
    <Popover
      as="li"
      className={`menu-item ${item.subItems ? 'relative' : ''}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {() => (
        <>
          {item.direct ? (
              <Link
                href={item.href}
                className="inline-flex items-center text-sm font-semibold text-[#0F172A] hover:text-[#0369A1] whitespace-nowrap px-3.5 py-2 rounded-lg hover:bg-white/80 transition duration-150 ease-in-out"
              >
                {item.label}
              </Link>
          ) : (
            <Popover.Button as="div" className="flex items-center">
              <Link
                href={item.href}
                className="inline-flex items-center text-sm font-semibold text-[#0F172A] hover:text-[#0369A1] whitespace-nowrap px-3.5 py-2 rounded-lg hover:bg-white/80 transition duration-150 ease-in-out"
              >
                {item.label} <ArrowDownIcon />
              </Link>
            </Popover.Button>
          )}
          {item.subItems && (
            <Transition
              show={isOpen}
              enter="transition ease-out duration-200"
              enterFrom="opacity-0 translate-y-2"
              enterTo="opacity-100 translate-y-0"
              leave="transition ease-in duration-150"
              leaveFrom="opacity-100 translate-y-0"
              leaveTo="opacity-0 translate-y-2"
            >
              <Popover.Panel className="absolute py-3 z-[100]">
                <ul className="py-2 bg-white/95 backdrop-blur-xl z-20 shadow-glass border border-slate-200/80 rounded-xl w-52">
                  {item.subItems.map((subItem) => (
                    <li key={subItem.href} className="px-1.5 py-0.5">
                      <a
                        className="block px-3 py-1.5 text-sm text-[#334155] hover:bg-[#F4F7FB] hover:text-[#0369A1] rounded-lg transition duration-150 ease-in-out"
                        href={subItem.href}
                      >
                        {subItem.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </Popover.Panel>
            </Transition>
          )}
          {item.megaMenu && (
            <ErrorBoundary>
              <MegaMenu
                isOpen={isOpen}
                menuItems={item.items}
                label={item.label}
                images={item.images}
                products={item.products}
                layout={item.layout}
                showcaseTitle={item.showcaseTitle}
                showcaseDescription={item.showcaseDescription}
                showcaseLinkText={item.showcaseLinkText}
              />
            </ErrorBoundary>
          )}
        </>
      )}
    </Popover>
  );
};

export default Navigation;
