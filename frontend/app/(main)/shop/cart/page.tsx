'use client';

import React, { useMemo, useEffect, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { useRouter } from 'next/navigation';
import SafeImage from '@/components/UI/SafeImage';

import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { fetchProductById } from '@/services/apiProducts';
import { useModal } from '@/context/ModalAlertContext';
import {
  FREE_SHIPPING_THRESHOLD_LKR,
  SHIPPING_METHODS,
  SHIPPING_ZONES,
  ShippingMethodId,
  ShippingZoneId,
  calculateShippingStrategy,
  loadSavedShippingPreference,
  saveShippingPreference,
} from '@/utils/shipping';

const CartPage: React.FC = () => {
  const { state, dispatch } = useCart();
  const { convertPrice } = useSiteSettings();
  const router = useRouter();
  const { showModal } = useModal();
  const [isClient, setIsClient] = useState(false);
  const [shippingZone, setShippingZone] = useState<ShippingZoneId>('island-wide');
  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>('standard');
  const [resolvedSlugs, setResolvedSlugs] = useState<Record<number, string>>({});

  // Ensure we're on the client side
  useEffect(() => {
    setIsClient(true);
    const saved = loadSavedShippingPreference();
    setShippingZone(saved.zoneId);
    setShippingMethod(saved.methodId);
  }, []);

  // Resolve slugs for legacy cart items saved without a slug so product names link directly to /shop/{slug}
  useEffect(() => {
    const missingIds = state.items
      .filter((item) => !item.slug && !resolvedSlugs[item.id])
      .map((item) => item.id);
    if (missingIds.length === 0) return;

    let cancelled = false;
    Promise.all(
      missingIds.map(async (id) => {
        try {
          const prod = await fetchProductById(id);
          return prod?.slug ? ([id, prod.slug] as const) : null;
        } catch {
          return null;
        }
      })
    ).then((pairs) => {
      if (cancelled) return;
      const updates: Record<number, string> = {};
      for (const pair of pairs) {
        if (pair) updates[pair[0]] = pair[1];
      }
      if (Object.keys(updates).length > 0) {
        setResolvedSlugs((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [state.items, resolvedSlugs]);

  const handleShowModal = () => {
    showModal('CONFIRM_ACTION', handleClearCart);
  };

  const handleIncrement = (id: number) => {
    dispatch({ type: 'INCREMENT_QUANTITY', payload: { id } });
  };

  const handleDecrement = (id: number) => {
    dispatch({ type: 'DECREMENT_QUANTITY', payload: { id } });
  };

  const handleRemove = (id: number) => {
    dispatch({ type: 'REMOVE_FROM_CART', payload: { id } });
  };

  const totalPrice = useMemo(
    () =>
      state.items.reduce(
        (total, item) => total + item.price * item.quantity,
        0
      ),
    [state.items]
  );

  const shippingCalc = useMemo(
    () => calculateShippingStrategy(totalPrice, shippingZone, shippingMethod),
    [totalPrice, shippingZone, shippingMethod]
  );

  const handleZoneChange = (zoneId: ShippingZoneId) => {
    setShippingZone(zoneId);
    saveShippingPreference(zoneId, shippingMethod);
  };

  const handleMethodChange = (methodId: ShippingMethodId) => {
    setShippingMethod(methodId);
    saveShippingPreference(shippingZone, methodId);
  };

  const handleClearCart = () => {
    // Only access localStorage on the client
    if (typeof window !== 'undefined') {
      localStorage.removeItem('cart');
    }
    dispatch({
      type: 'CLEAR_CART',
      payload: {},
    });
  };

  // Don't render until we're on the client (prevents hydration mismatch)
  if (!isClient) {
    return (
      <div className="container mx-auto p-4 animate-pulse">
        <div className="mx-auto px-4 mt-6">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
        </div>
        <div className="flex justify-between mx-auto px-4 mt-6">
          <div className="h-10 bg-gray-200 rounded w-1/3 mb-6 mt-6"></div>
        </div>
        <div className="mx-auto px-4 mb-8">
          <div className="flex flex-col lg:flex-row justify-between">
            <div className="lg:w-2/3 pr-4 mb-6 lg:mb-0">
              <div className="w-full">
                <div className="flex flex-col gap-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex p-4 border-b items-center gap-4">
                      <div className="w-5 h-5 bg-gray-200 rounded-full"></div>
                      <div className="flex-1 flex items-center">
                        <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
                        <div className="ml-4 h-4 bg-gray-200 rounded w-32"></div>
                      </div>
                      <div className="flex-1 flex justify-end">
                        <div className="h-4 bg-gray-200 rounded w-16"></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="w-full lg:w-1/3 lg:pl-4">
              <div className="bg-gray-50 p-6 border h-64 rounded">
                <div className="h-6 bg-gray-200 rounded w-1/2 mb-6"></div>
                <div className="h-4 bg-gray-200 rounded w-full mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-full mb-4"></div>
                <div className="h-10 bg-gray-200 rounded w-full mt-8"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-3 sm:px-4 py-4">
      <div className="mt-2 sm:mt-4">
        <BreadcrumbsComponent />
      </div>

      {/* Title */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4 mb-6">
        <div className="flex items-baseline gap-3">
          <h1 className="font-bold text-gray-900 text-2xl sm:text-3xl md:text-4xl leading-tight font-gliko">
            Shopping Cart
          </h1>
          {state.items.length > 0 && (
            <span className="rounded-full bg-[#FFF0F3] border border-[#FF003E]/30 px-2.5 py-0.5 text-xs font-semibold text-[#C2002F]">
              {state.items.reduce((sum, item) => sum + item.quantity, 0)} items
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => router.back()}
          className="text-sm font-semibold text-[#C2002F] hover:underline cursor-pointer"
        >
          &larr; Continue Shopping
        </button>
      </div>

      <div className="mb-10">
        {state.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-4">
            <div className="relative w-48 h-48 mb-8 flex items-center justify-center bg-gradient-to-tr from-gray-50 to-gray-100 rounded-full shadow-inner">
              <div className="absolute inset-0 bg-white/40 backdrop-blur-sm rounded-full"></div>
              <svg className="w-20 h-20 text-gray-300 drop-shadow-sm relative z-10" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
              </svg>
            </div>
            <h3 className="text-3xl font-extrabold text-gray-900 mb-3 tracking-tight">
              Your Cart is Empty
            </h3>
            <p className="text-gray-500 mb-8 max-w-sm text-center text-base leading-relaxed">
              Looks like you haven't added anything yet. Discover our latest collection and find something you love.
            </p>
            <button
              onClick={() => router.push('/shop')}
              className="group relative inline-flex items-center justify-center px-8 py-3.5 text-sm font-bold text-white transition-all duration-300 bg-[#ff003eeb] rounded-full hover:bg-[#C2002F] hover:shadow-lg hover:-translate-y-0.5 overflow-hidden"
            >
              <span className="relative z-10 flex items-center gap-2">
                Continue Shopping
                <svg className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row justify-between gap-6">
            {/* Left Column: Cart Items */}
            <div className="w-full lg:w-2/3">
              {/* Desktop Column Headers */}
              <div className="hidden md:grid md:grid-cols-[minmax(0,2.2fr)_100px_136px_110px] md:items-center md:gap-4 bg-gray-50 px-4 py-3 rounded-t-2xl border border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-500">
                <div>Product</div>
                <div className="text-right">Price</div>
                <div className="text-center">Quantity</div>
                <div className="text-right">Total</div>
              </div>

              <div className="space-y-3 md:space-y-0 md:border-x md:border-b md:border-gray-200 md:rounded-b-2xl md:divide-y md:divide-gray-200 bg-transparent md:bg-white">
                {state.items.map((item) => {
                  const itemSlug = item.slug || resolvedSlugs[item.id];
                  const itemHref = itemSlug
                    ? `/shop/${itemSlug}`
                    : `/shop?query=${encodeURIComponent(item.name)}`;

                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl md:rounded-none border border-gray-200 md:border-0 bg-white p-3.5 sm:p-4 shadow-sm md:shadow-none md:grid md:grid-cols-[minmax(0,2.2fr)_100px_136px_110px] md:items-center md:gap-4"
                    >
                      {/* Product Image, Clickable Name & Remove */}
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <Link
                          href={itemHref}
                          className="relative h-20 w-20 sm:h-16 sm:w-16 shrink-0 rounded-xl bg-gray-50 border border-gray-100 overflow-hidden block"
                          aria-label={`View ${item.name}`}
                        >
                          <SafeImage
                            alt={item.name}
                            className="object-contain p-1"
                            imagePath={item.image}
                            contentType="products"
                            contentId={item.id}
                            optimizedSize="thumb"
                            fill
                            sizes="80px"
                          />
                        </Link>

                        <div className="min-w-0 flex-1">
                          <Link
                            href={itemHref}
                            className="text-sm sm:text-base font-semibold text-gray-900 hover:text-[#C2002F] transition-colors leading-snug line-clamp-2 break-words block"
                          >
                            {item.name}
                          </Link>
                          <p className="md:hidden text-xs text-gray-500 mt-1">
                            Unit price:{' '}
                            <span className="font-semibold text-gray-700">
                              {convertPrice(item.price).formatted}
                            </span>
                          </p>
                        </div>

                        <button
                          type="button"
                          className="shrink-0 flex items-center justify-center w-8 h-8 rounded-full border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition-colors"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => handleRemove(item.id)}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>

                      {/* Desktop Unit Price */}
                      <div className="hidden md:block text-right text-sm font-medium text-gray-700">
                        {convertPrice(item.price).formatted}
                      </div>

                      {/* Mobile Action Row (Stepper + Line Total) / Desktop Columns */}
                      <div className="flex items-center justify-between pt-3 mt-3 border-t border-gray-100 md:border-t-0 md:pt-0 md:mt-0 md:contents">
                        <div className="flex items-center justify-start md:justify-center">
                          <div className="inline-flex items-center rounded-lg border border-gray-300 bg-gray-50 overflow-hidden">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="w-9 h-9 flex items-center justify-center text-gray-700 font-bold hover:bg-[#ff003eeb] hover:text-white transition-colors"
                              onClick={() => handleDecrement(item.id)}
                            >
                              &minus;
                            </button>
                            <input
                              type="number"
                              aria-label={`Quantity of ${item.name}`}
                              className="w-10 h-9 bg-white text-center text-sm font-semibold text-gray-900 border-x border-gray-300 focus:outline-none"
                              value={item.quantity}
                              readOnly
                            />
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.name}`}
                              className="w-9 h-9 flex items-center justify-center text-gray-700 font-bold hover:bg-[#ff003eeb] hover:text-white transition-colors"
                              onClick={() => handleIncrement(item.id)}
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="md:hidden block text-[11px] uppercase tracking-wider text-gray-400 font-medium">
                            Subtotal
                          </span>
                          <span className="text-base md:text-sm font-bold text-gray-900">
                            {convertPrice(item.price * item.quantity).formatted}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex items-center justify-between mt-4">
                <button
                  type="button"
                  onClick={handleShowModal}
                  className="text-sm font-semibold text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                >
                  Clear Cart
                </button>
              </div>
            </div>

            {/* Right Column: Total and Checkout */}
            <div className="w-full lg:w-1/3">
              <div className="bg-white p-5 sm:p-6 border border-gray-200 rounded-2xl shadow-sm space-y-4">
                <h2 className="text-lg font-bold text-gray-900">Cart Summary</h2>

                {/* Free Shipping > Rs. 5,000 Progress */}
                <div className="rounded-xl bg-orange-50/70 border border-orange-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-900">
                    <span>
                      {shippingCalc.qualifiesForFreeStandardShipping
                        ? 'Free Standard Shipping Unlocked!'
                        : `Free Shipping over ${convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted}`}
                    </span>
                    <span className={shippingCalc.qualifiesForFreeStandardShipping ? 'text-emerald-600 font-bold' : 'text-[#C2002F]'}>
                      {shippingCalc.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#E8EEF5] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        shippingCalc.qualifiesForFreeStandardShipping ? 'bg-[#059669]' : 'bg-[#ff003eeb]'
                      }`}
                      style={{ width: `${shippingCalc.progressPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#475569]">
                    {shippingCalc.qualifiesForFreeStandardShipping
                      ? 'Your cart qualifies for FREE island-wide standard courier across Sri Lanka.'
                      : `Add ${convertPrice(shippingCalc.amountRemainingForFreeShippingLkr).formatted} more for FREE island-wide standard shipping.`}
                  </p>
                </div>

                {/* Zone & Method Strategy Selectors */}
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label htmlFor="cart-shipping-zone" className="block font-medium text-[#334155] mb-1">
                      Delivery Zone
                    </label>
                    <select
                      id="cart-shipping-zone"
                      value={shippingZone}
                      onChange={(e) => handleZoneChange(e.target.value as ShippingZoneId)}
                      className="w-full rounded-lg border border-[#DCE4EE] bg-white px-2.5 py-2 text-xs text-[#0F172A] focus:border-[#ff003eeb] focus:outline-none"
                    >
                      {SHIPPING_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cart-shipping-method" className="block font-medium text-[#334155] mb-1">
                      Shipping Strategy
                    </label>
                    <select
                      id="cart-shipping-method"
                      value={shippingMethod}
                      onChange={(e) => handleMethodChange(e.target.value as ShippingMethodId)}
                      className="w-full rounded-lg border border-[#DCE4EE] bg-white px-2.5 py-2 text-xs text-[#0F172A] focus:border-[#ff003eeb] focus:outline-none"
                    >
                      {SHIPPING_METHODS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} ({m.description})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-[#E8EEF5] text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#475569]">Subtotal</span>
                    <span className="text-[#0F172A] font-medium">
                      {convertPrice(totalPrice).formatted}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-[#475569]">Shipping ({shippingCalc.method.label})</span>
                    <span className={shippingCalc.isFreeShipping ? 'text-[#047857] font-bold' : 'text-[#0F172A] font-medium'}>
                      {shippingCalc.isFreeShipping ? 'FREE' : convertPrice(shippingCalc.shippingCostLkr).formatted}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E8EEF5]">
                  <div className="flex justify-between mb-1 font-bold text-base">
                    <span className="text-[#0F172A]">Estimated Total</span>
                    <span className="text-[#C2002F]">
                      {convertPrice(shippingCalc.estimatedTotalLkr).formatted}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">ETA: {shippingCalc.etaLabel}</p>
                </div>

                <div className="mb-2">
                  <label htmlFor="cart-order-note" className="block text-sm font-semibold text-[#0F172A]">
                    Order Note
                  </label>
                  <textarea
                    id="cart-order-note"
                    className="mt-1.5 p-2.5 border border-[#DCE4EE] rounded-lg w-full text-sm focus:border-[#ff003eeb] focus:outline-none"
                    placeholder="Enter special delivery instructions here..."
                  ></textarea>
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => router.push('/shop/checkout')}
                    className="bg-[#ff003eeb] hover:bg-[#C2002F] text-white font-heading font-bold uppercase tracking-wider text-xs text-center py-3.5 px-4 rounded-xl mt-1 w-full transition-colors shadow-xs"
                  >
                    Proceed to Checkout
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartPage;
