'use client';

import React, { useMemo, useEffect, useState } from 'react';
import { useCart } from '@/context/CartContext';
import { useRouter } from 'next/navigation';
import SafeImage from '@/components/UI/SafeImage';

import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import { formatCurrency } from '@/helpers/common';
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
  const router = useRouter();
  const { showModal } = useModal();
  const [isClient, setIsClient] = useState(false);
  const [shippingZone, setShippingZone] = useState<ShippingZoneId>('kandy-central');
  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>('standard');

  // Ensure we're on the client side
  useEffect(() => {
    setIsClient(true);
    const saved = loadSavedShippingPreference();
    setShippingZone(saved.zoneId);
    setShippingMethod(saved.methodId);
  }, []);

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
    <div className="container mx-auto p-4">
      <div className="mx-auto px-4 mt-6">
        <BreadcrumbsComponent />
      </div>

      {/* Title */}
      <div className="flex justify-between mx-auto px-4 mt-6">
        <h1 className="font-normal text-gray-900 dark:text-gray-100 mb-6 mt-6 text-left text-4xl leading-tight font-gliko">
          Shopping Cart
        </h1>
        <button
          onClick={() => router.back()}
          className="mb-4 text-blue-500 underline hover:text-blue-700 cursor-pointer"
        >
          Go Back
        </button>
      </div>

      <div className="mx-auto px-4 mb-8">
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
              className="group relative inline-flex items-center justify-center px-8 py-3.5 text-sm font-bold text-white transition-all duration-300 bg-[#e05c0b] rounded-full hover:bg-[#d05308] hover:shadow-lg hover:-translate-y-0.5 overflow-hidden"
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
          <div className="flex flex-col lg:flex-row justify-between">
            {/* Left Column: Cart Items */}
            <div className="lg:w-2/3 pr-4 mb-6 lg:mb-0">
              <div className="w-full">
                <div className="flex flex-col">
                  <div className="flex bg-gray-50 p-2 border-b">
                    <div className="flex-1 font-medium text-gray-500">
                      Product
                    </div>
                    <div className="flex-1 font-medium text-gray-500 text-right">
                      Price
                    </div>
                    <div className="flex-1 font-medium text-gray-500 text-right">
                      Quantity
                    </div>
                    <div className="flex-1 font-medium text-gray-500 text-right">
                      Total
                    </div>
                  </div>

                  {state.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex p-2 border-b items-center"
                    >
                      {/* Remove button */}
                      <button
                        className="remove flex items-center justify-center w-5 h-5 border-2 border-gray-600 rounded-full text-gray-600 hover:text-red-600 hover:border-red-600"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => handleRemove(item.id)}
                      >
                        <span className="text-lg">&#10005;</span>
                      </button>

                      {/* Product image and name */}
                      <div className="flex-1 flex items-center ml-4">
                        <div className="flex-shrink-0 h-10 w-10">
                          <SafeImage
                            alt={item.name}
                            className="h-10 w-10 rounded-full"
                            images={[
                              {
                                image_path: item.image,
                              },
                            ]}
                            width={400}
                            height={300}
                          />
                        </div>
                        <div className="ml-4 text-sm font-medium text-gray-900">
                          {item.name}
                        </div>
                      </div>

                      {/* Price */}
                      <div className="flex-1 text-right text-sm text-gray-900">
                        {formatCurrency(item.price)}
                      </div>

                      {/* Quantity controls */}
                      <div className="flex-1 text-right">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            type="button"
                            className="minus bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-1 px-2"
                            onClick={() => handleDecrement(item.id)}
                          >
                            -
                          </button>
                          <input
                            type="number"
                            className="input-text qty bg-gray-200 text-center py-1 px-1 w-10 mx-2"
                            value={item.quantity}
                            readOnly
                          />
                          <button
                            type="button"
                            className="plus bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-1 px-2"
                            onClick={() => handleIncrement(item.id)}
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* Total price */}
                      <div className="flex-1 text-right text-sm text-gray-900">
                        {formatCurrency(item.price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="actions-wrapper flex justify-between my-2">
                <button
                  onClick={handleShowModal}
                  className="mb-4 text-blue-500 underline hover:text-blue-700 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Right Column: Total and Checkout */}
            <div className="w-full lg:w-1/3 lg:pl-4">
              <div className="bg-white p-6 border rounded-xl shadow-sm space-y-4">
                <h2 className="text-lg font-bold">Cart Summary</h2>

                {/* Free Shipping > Rs. 5,000 Progress */}
                <div className="rounded-lg bg-orange-50/70 border border-orange-200 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-900">
                    <span>
                      {shippingCalc.qualifiesForFreeStandardShipping
                        ? 'Free Standard Shipping Unlocked!'
                        : `Free Shipping over ${formatCurrency(FREE_SHIPPING_THRESHOLD_LKR)}`}
                    </span>
                    <span className={shippingCalc.qualifiesForFreeStandardShipping ? 'text-emerald-600 font-bold' : 'text-[#e05c0b]'}>
                      {shippingCalc.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        shippingCalc.qualifiesForFreeStandardShipping ? 'bg-emerald-500' : 'bg-[#e05c0b]'
                      }`}
                      style={{ width: `${shippingCalc.progressPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-600">
                    {shippingCalc.qualifiesForFreeStandardShipping
                      ? 'Your cart qualifies for FREE island-wide standard courier from Kandy.'
                      : `Add ${formatCurrency(shippingCalc.amountRemainingForFreeShippingLkr)} more for FREE standard shipping.`}
                  </p>
                </div>

                {/* Zone & Method Strategy Selectors */}
                <div className="space-y-2 text-xs">
                  <div>
                    <label htmlFor="cart-shipping-zone" className="block font-medium text-gray-700 mb-1">
                      Delivery Zone
                    </label>
                    <select
                      id="cart-shipping-zone"
                      value={shippingZone}
                      onChange={(e) => handleZoneChange(e.target.value as ShippingZoneId)}
                      className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-900"
                    >
                      {SHIPPING_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cart-shipping-method" className="block font-medium text-gray-700 mb-1">
                      Shipping Strategy
                    </label>
                    <select
                      id="cart-shipping-method"
                      value={shippingMethod}
                      onChange={(e) => handleMethodChange(e.target.value as ShippingMethodId)}
                      className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-900"
                    >
                      {SHIPPING_METHODS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} ({m.description})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium text-gray-500">Subtotal</span>
                    <span className="text-gray-900 font-medium">
                      {formatCurrency(totalPrice)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-gray-500">Shipping ({shippingCalc.method.label})</span>
                    <span className={shippingCalc.isFreeShipping ? 'text-emerald-600 font-bold' : 'text-gray-900 font-medium'}>
                      {shippingCalc.isFreeShipping ? 'FREE' : formatCurrency(shippingCalc.shippingCostLkr)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t">
                  <div className="flex justify-between mb-1 font-bold text-base">
                    <span className="text-gray-900">Estimated Total</span>
                    <span className="text-[#e05c0b]">
                      {formatCurrency(shippingCalc.estimatedTotalLkr)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">ETA: {shippingCalc.etaLabel}</p>
                </div>

                <div className="mb-2">
                  <h3 className="text-sm font-semibold text-gray-900">Order Note</h3>
                  <textarea
                    className="mt-1.5 p-2.5 border border-gray-300 rounded-lg w-full text-sm"
                    placeholder="Enter special delivery instructions here..."
                  ></textarea>
                </div>

                <div className="flex justify-center">
                  <button
                    onClick={() => router.push('/shop/checkout')}
                    className="bg-[#e05c0b] hover:bg-black text-white font-semibold text-sm text-center py-2.5 px-4 rounded-lg mt-2 w-full transition-colors"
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
