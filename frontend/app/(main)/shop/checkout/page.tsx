'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { formatCurrency } from '@/helpers/common';
import { useCart } from '@/context/CartContext';
import { createOrder } from '@/services/apiProducts';
import { validateAIPromoCode } from '@/services/apiAiEngine';
import {
  extractApiError,
  initiateGatewayPayment,
  submitGatewayFormPost,
} from '@/services/apiIntegrations';
import { trackBeginCheckout, trackPurchase } from '@/utils/analytics';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import { countries } from '@/modules/country';
import SafeImage from '@/components/UI/SafeImage';
import { getPublicImageUrl } from '@/helpers/media';
import {
  SHIPPING_METHODS,
  SHIPPING_ZONES,
  ShippingMethodId,
  ShippingZoneId,
  calculateShippingStrategy,
  inferZoneFromCity,
  loadSavedShippingPreference,
  saveShippingPreference,
} from '@/utils/shipping';

const CheckoutPage: React.FC = () => {
  const router = useRouter();
  const contentRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const { state, dispatch } = useCart();
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [createAccount, setCreateAccount] = useState<boolean>(false);
  const [shipToDifferentAddress, setShipToDifferentAddress] =
    useState<boolean>(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<string>('payhere');
  const [couponCode, setCouponCode] = useState('');
  const [appliedPromoLabel, setAppliedPromoLabel] = useState('');
  const [promoStatus, setPromoStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [expressSubsidized, setExpressSubsidized] = useState(false);
  const [isClient, setIsClient] = useState(false);

  // Ensure we're on the client side to prevent hydration issues
  useEffect(() => {
    setIsClient(true);
    const saved = loadSavedShippingPreference();
    setShippingZone(saved.zoneId);
    setShippingMethod(saved.methodId);
  }, []);

  // Sync AI-applied bundle/social-share promo code from CartContext
  useEffect(() => {
    if (state.promoCode && !couponCode) {
      setCouponCode(state.promoCode);
    }
  }, [state.promoCode, couponCode]);

  const handleCreateAccountChange = () => {
    setCreateAccount(!createAccount);
  };

  const [billingData, setBillingData] = useState({
    firstName: '',
    lastName: '',
    companyName: '',
    address1: '',
    address2: '',
    city: '',
    zipCode: '',
    state: '',
    country: '',
    phone: '',
    email: '',
  });

  const [billingErrors, setBillingErrors] = useState({
    firstName: '',
    lastName: '',
    address1: '',
    city: '',
    zipCode: '',
    state: '',
    country: '',
    phone: '',
    email: '',
  });

  const [shippingData, setShippingData] = useState({
    shippingFirstName: '',
    shippingLastName: '',
    shippingCompanyName: '',
    shippingAddress1: '',
    shippingAddress2: '',
    shippingCity: '',
    shippingZipCode: '',
    shippingState: '',
    shippingCountry: '',
    shippingPhone: '',
    shippingEmail: '',
  });

  const [shippingErrors, setShippingErrors] = useState({
    shippingFirstName: '',
    shippingLastName: '',
    shippingAddress1: '',
    shippingCity: '',
    shippingZipCode: '',
    shippingState: '',
    shippingCountry: '',
    shippingPhone: '',
    shippingEmail: '',
  });

  const validateBillingData = () => {
    const requiredFields = [
      'firstName',
      'lastName',
      'address1',
      'city',
      'zipCode',
      'country',
      'phone',
      'email',
    ];

    let isValid = true;
    const newBillingErrors = { ...billingErrors };

    for (const field of requiredFields) {
      if (!billingData[field as keyof typeof billingData]) {
        newBillingErrors[field as keyof typeof billingErrors] =
          'This field is required';
        isValid = false;
      } else {
        newBillingErrors[field as keyof typeof billingErrors] = '';
      }
    }

    setBillingErrors(newBillingErrors);
    return isValid;
  };

  const validateShippingData = () => {
    const requiredFields = [
      'shippingFirstName',
      'shippingLastName',
      'shippingAddress1',
      'shippingCity',
      'shippingZipCode',
      'shippingCountry',
      'shippingPhone',
      'shippingEmail',
    ];

    let isValid = true;
    const newShippingErrors = { ...shippingErrors };

    for (const field of requiredFields) {
      if (!shippingData[field as keyof typeof shippingData]) {
        newShippingErrors[field as keyof typeof shippingErrors] =
          'This field is required';
        isValid = false;
      } else {
        newShippingErrors[field as keyof typeof shippingErrors] = '';
      }
    }

    setShippingErrors(newShippingErrors);
    return isValid;
  };

  const [subtotal, setSubtotal] = useState(0.0);
  const [discount, setDiscount] = useState(0.0);
  const [shippingZone, setShippingZone] = useState<ShippingZoneId>('island-wide');
  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>('standard');
  const [zoneManuallySelected, setZoneManuallySelected] = useState(false);
  const [shipping, setShipping] = useState(0.0);
  const [total, setTotal] = useState(0.0);

  const activeCity = shipToDifferentAddress ? shippingData.shippingCity : billingData.city;

  useEffect(() => {
    if (!zoneManuallySelected && activeCity.trim()) {
      const inferred = inferZoneFromCity(activeCity);
      setShippingZone(inferred);
    }
  }, [activeCity, zoneManuallySelected]);

  const computeTotals = React.useCallback(
    (cartSubtotal: number, nextDiscount: number, subsidizedExpress: boolean) => {
      const shippingCalc = calculateShippingStrategy(
        cartSubtotal,
        shippingZone,
        shippingMethod
      );
      const effectiveShipping =
        subsidizedExpress && shippingMethod === 'express'
          ? 0
          : shippingCalc.shippingCostLkr;
      setSubtotal(cartSubtotal);
      setDiscount(nextDiscount);
      setShipping(effectiveShipping);
      setTotal(Math.max(0, cartSubtotal + effectiveShipping - nextDiscount));
    },
    [shippingZone, shippingMethod]
  );

  const evaluatePromoDiscount = React.useCallback(
    async (codeToCheck: string, showFeedback: boolean) => {
      const cartSubtotal = state.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );
      const totalQty = state.items.reduce((sum, item) => sum + (item.quantity || 1), 0);
      const normalized = codeToCheck.trim().toUpperCase();

      if (showFeedback) setValidatingPromo(true);
      try {
        const res = await validateAIPromoCode({
          promo_code: normalized,
          cart_items: state.items.map((i) => ({
            id: i.id,
            name: i.name,
            price: i.price,
            quantity: i.quantity,
          })),
          subtotal_lkr: cartSubtotal,
        });

        setAppliedPromoLabel(res.applied_label || '');
        setExpressSubsidized(Boolean(res.express_delivery_subsidized));
        computeTotals(cartSubtotal, res.discount_lkr || 0, Boolean(res.express_delivery_subsidized));

        if (res.valid && res.promo_code) {
          dispatch({ type: 'SET_PROMO_CODE', payload: { promoCode: res.promo_code } });
        }
        if (showFeedback || normalized) {
          setPromoStatus({
            type: res.valid ? 'success' : 'error',
            text: res.message || (res.valid ? 'Discount applied.' : 'Invalid promo code.'),
          });
        } else if (res.applied_label) {
          setPromoStatus({ type: 'success', text: res.applied_label });
        } else {
          setPromoStatus(null);
        }
      } catch {
        // Offline / fallback tiered calculation matching backend rules
        let pct = totalQty >= 3 ? 12 : totalQty === 2 ? 8 : 0;
        let label =
          totalQty >= 3
            ? 'Level 3 Unlocked — 12% Off + Subsidized Express Courier'
            : totalQty === 2
              ? 'Level 2 Unlocked — 8% Instant Rebate'
              : '';
        if (normalized === 'COMBO10' && totalQty >= 2 && pct < 10) {
          pct = 10;
          label = 'Smart Service Combo (COMBO10 — 10% Off)';
        } else if (normalized === 'CREW5') {
          pct = Math.min(15, pct + 5);
          label = label ? `${label} + CREW5 (5% Off)` : 'Car Club Share Unlock (CREW5 — 5% Off)';
        }
        const fallbackDiscount = Math.round(cartSubtotal * (pct / 100));
        setAppliedPromoLabel(label);
        setExpressSubsidized(totalQty >= 3);
        computeTotals(cartSubtotal, fallbackDiscount, totalQty >= 3);
      } finally {
        if (showFeedback) setValidatingPromo(false);
      }
    },
    [state.items, dispatch, computeTotals]
  );

  useEffect(() => {
    evaluatePromoDiscount(state.promoCode || couponCode, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.items, state.promoCode, shippingZone, shippingMethod]);

  const handleApplyPromoCode = () => {
    evaluatePromoDiscount(couponCode, true);
  };

  const handleInputChange =
    <T extends Record<string, string>>(
      setter: React.Dispatch<React.SetStateAction<T>>
    ) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { name, value } = e.target;
      setter(
        (prevData: T) =>
          ({
            ...prevData,
            [name]: value,
          }) as T
      );
    };

  const handleshipToDifferentAddressChange = () => {
    setShipToDifferentAddress(!shipToDifferentAddress);
  };

  const handleCouponCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCouponCode(e.target.value);
  };

  const handlePaymentMethodChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setSelectedPaymentMethod(e.target.value);
  };

  const calculateHeight = (id: string) => {
    const element = contentRefs.current[id];
    return element ? `${element.scrollHeight}px` : '0px';
  };

  const paymentMethods = [
    {
      id: 'payhere',
      label: 'PayHere — Visa, Mastercard, LankaQR, Frimi & eZ Cash',
      details:
        'Pay securely in LKR via PayHere (Sri Lanka Central Bank approved). Supports Visa, Mastercard, Amex, LankaQR, Frimi, Genie, and eZ Cash.',
    },
    {
      id: 'koko',
      label: 'Koko — Pay in 3 Interest-Free Installments',
      details:
        'Split your auto parts order into 3 easy interest-free monthly installments with Koko BNPL.',
    },
    {
      id: 'mintpay',
      label: 'Mintpay — 3 Monthly Installments',
      details:
        'Buy now and pay in 3 interest-free installments via Mintpay Sri Lanka.',
    },
    {
      id: 'cod',
      label: 'Cash on delivery (Island-Wide)',
      details: 'Pay in cash when your order arrives at your doorstep anywhere in Sri Lanka.',
    },
    {
      id: 'bank',
      label: 'Direct bank transfer',
      details:
        'Make your payment directly into our bank account. Please use your Order ID as the payment reference. Your order will not be shipped until the funds have cleared in our account.',
    },
  ];

  const handlePlaceOrder = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!termsAccepted) {
      setErrorMessage(
        'Please accept the terms and conditions before placing the order.'
      );
      return;
    }

    const isBillingValid = validateBillingData();
    const isShippingValid = shipToDifferentAddress
      ? validateShippingData()
      : true;

    if (!isBillingValid || !isShippingValid) {
      setErrorMessage('Please fill out all required billing information.');
      return;
    }

    const orderItems = state.items.map((item) => ({
      id: item.id.toString(),
      quantity: item.quantity,
    }));

    const analyticsItems = state.items.map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price || 0),
      quantity: item.quantity,
    }));
    const estimatedTotal = analyticsItems.reduce(
      (sum, item) => sum + item.price * (item.quantity || 1),
      0
    );
    trackBeginCheckout(analyticsItems, estimatedTotal);

    const transactionData = {
      billing_data: billingData,
      ...(shipToDifferentAddress && { shippingData }),
      order_data: orderItems,
      selected_payment_method: selectedPaymentMethod,
      shipToDifferentAddress,
      ...(couponCode && { couponCode }),
    };

    try {
      const result = await createOrder(transactionData);
      const createdOrderId = result.id ?? result.order_id;

      trackPurchase({
        orderId: createdOrderId,
        items: analyticsItems,
        totalValue: estimatedTotal,
        email: billingData.email,
        phone: billingData.phone,
      });

      // Clear the cart from localStorage (client-side only)
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cart');
      }

      // Clear cart from context
      dispatch({ type: 'CLEAR_CART', payload: {} });

      // Redirect to live Sri Lankan payment gateway when selected
      if (
        selectedPaymentMethod === 'payhere' ||
        selectedPaymentMethod === 'koko' ||
        selectedPaymentMethod === 'mintpay'
      ) {
        try {
          const gatewaySession = await initiateGatewayPayment(
            createdOrderId,
            selectedPaymentMethod
          );
          if (gatewaySession.action_url && gatewaySession.fields) {
            submitGatewayFormPost(gatewaySession.action_url, gatewaySession.fields);
            return;
          }
        } catch (gwErr) {
          console.warn(
            'Payment gateway not live yet; falling back to order-received page:',
            extractApiError(gwErr, 'Gateway unavailable')
          );
        }
      }

      // Navigate to the OrderReceived page using Next.js router
      router.push(`/shop/checkout/order-received/${createdOrderId}`);
    } catch (error) {
      console.error('Error:', error);
      if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('An unknown error occurred.');
      }
    }
  };

  // Don't render until we're on the client (prevents hydration mismatch)
  if (!isClient) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="flex flex-wrap lg:flex-nowrap gap-8">
            <div className="w-full lg:w-2/3 space-y-4">
              <div className="h-6 bg-gray-200 rounded w-1/3"></div>
              <div className="h-4 bg-gray-200 rounded w-full"></div>
              <div className="h-4 bg-gray-200 rounded w-full"></div>
            </div>
            <div className="w-full lg:w-1/3">
              <div className="h-6 bg-gray-200 rounded w-1/2 mb-4"></div>
              <div className="space-y-2">
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-full"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mx-auto mt-6">
        <BreadcrumbsComponent />
      </div>

      {/* Title */}
      <div className="mx-auto mt-6">
        <h1 className="font-normal text-gray-900 dark:text-gray-100 mb-6 mt-6 text-left text-4xl leading-tight font-gliko">
          Check Out
        </h1>
      </div>

      <div className="flex flex-wrap lg:flex-nowrap gap-8">
        {/* Left Column: Billing & Shipping Information */}
        <div className="w-full lg:w-2/3 bg-white">
          {/* Billing Section */}
          <div className="billing-fields mb-10">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">
              Billing Information
            </h2>

            <div className="billing-fields-field-wrapper space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label
                    htmlFor="firstName"
                    className="block text-sm font-medium text-gray-700"
                  >
                    First Name <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="text"
                    id="firstName"
                    name="firstName"
                    value={billingData.firstName}
                    onChange={handleInputChange(setBillingData)}
                    className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="First name"
                    required
                  />
                  {billingErrors.firstName && (
                    <p className="text-red-600 text-sm mt-1">
                      {billingErrors.firstName}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="lastName"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Last Name <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="text"
                    id="lastName"
                    name="lastName"
                    value={billingData.lastName}
                    onChange={handleInputChange(setBillingData)}
                    className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Last name"
                    required
                  />
                  {billingErrors.lastName && (
                    <p className="text-red-600 text-sm mt-1">
                      {billingErrors.lastName}
                    </p>
                  )}
                </div>
              </div>

              <div className="mb-4">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-gray-700"
                >
                  Email Address <abbr className="text-red-500 ml-1">*</abbr>
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={billingData.email}
                  onChange={handleInputChange(setBillingData)}
                  className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Email address"
                  required
                />
                {billingErrors.email && (
                  <p className="text-red-600 text-sm mt-1">
                    {billingErrors.email}
                  </p>
                )}
              </div>

              <div className="mb-4">
                <label
                  htmlFor="phone"
                  className="block text-sm font-medium text-gray-700"
                >
                  Phone Number <abbr className="text-red-500 ml-1">*</abbr>
                </label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={billingData.phone}
                  onChange={handleInputChange(setBillingData)}
                  className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Phone number"
                  required
                />
                {billingErrors.phone && (
                  <p className="text-red-600 text-sm mt-1">
                    {billingErrors.phone}
                  </p>
                )}
              </div>

              <div className="mb-4">
                <label
                  htmlFor="companyName"
                  className="block text-sm font-medium text-gray-700"
                >
                  Company Name (Optional)
                </label>
                <input
                  type="text"
                  id="companyName"
                  name="companyName"
                  value={billingData.companyName}
                  onChange={handleInputChange(setBillingData)}
                  className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Company name"
                />
              </div>

              <div className="mb-4">
                <label
                  htmlFor="address1"
                  className="block text-sm font-medium text-gray-700"
                >
                  Address Line 1 <abbr className="text-red-500 ml-1">*</abbr>
                </label>
                <input
                  type="text"
                  id="address1"
                  name="address1"
                  value={billingData.address1}
                  onChange={handleInputChange(setBillingData)}
                  className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Address Line 1"
                  required
                />
                {billingErrors.address1 && (
                  <p className="text-red-600 text-sm mt-1">
                    {billingErrors.address1}
                  </p>
                )}
              </div>

              <div className="mb-4">
                <label
                  htmlFor="address2"
                  className="block text-sm font-medium text-gray-700"
                >
                  Address Line 2 (Optional)
                </label>
                <input
                  type="text"
                  id="address2"
                  name="address2"
                  value={billingData.address2}
                  onChange={handleInputChange(setBillingData)}
                  className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Apartment, suite, unit, etc."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label
                    htmlFor="city"
                    className="block text-sm font-medium text-gray-700"
                  >
                    City <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="text"
                    id="city"
                    name="city"
                    value={billingData.city}
                    onChange={handleInputChange(setBillingData)}
                    className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="City"
                    required
                  />
                  {billingErrors.city && (
                    <p className="text-red-600 text-sm mt-1">
                      {billingErrors.city}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="state"
                    className="block text-sm font-medium text-gray-700"
                  >
                    State/Province <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="text"
                    id="state"
                    name="state"
                    value={billingData.state}
                    onChange={handleInputChange(setBillingData)}
                    className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="State or Province"
                    required
                  />
                  {billingErrors.state && (
                    <p className="text-red-600 text-sm mt-1">
                      {billingErrors.state}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label
                    htmlFor="zipCode"
                    className="block text-sm font-medium text-gray-700"
                  >
                    ZIP/Postal Code <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="text"
                    id="zipCode"
                    name="zipCode"
                    value={billingData.zipCode}
                    onChange={handleInputChange(setBillingData)}
                    className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="ZIP or Postal Code"
                    required
                  />
                  {billingErrors.zipCode && (
                    <p className="text-red-600 text-sm mt-1">
                      {billingErrors.zipCode}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="country"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Country <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <select
                    id="country"
                    name="country"
                    value={billingData.country}
                    onChange={handleInputChange(setBillingData)}
                    className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  >
                    <option value="">Select Country</option>
                    {countries.map((country) => (
                      <option key={country.code} value={country.code}>
                        {country.name}
                      </option>
                    ))}
                  </select>
                  {billingErrors.country && (
                    <p className="text-red-600 text-sm mt-1">
                      {billingErrors.country}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Account Creation Section */}
          <div className="account-fields mb-6">
            <div className="flex items-center mb-4">
              <input
                className="mr-2"
                id="createaccount"
                type="checkbox"
                name="createaccount"
                checked={createAccount}
                onChange={handleCreateAccountChange}
              />
              <label
                htmlFor="createaccount"
                className="text-sm font-medium text-gray-700"
              >
                Create an account?
              </label>
            </div>

            <div
              ref={(el) => {
                contentRefs.current['createAccount'] = el;
              }}
              className="overflow-hidden transition-all duration-200 ease-in-out"
              style={{
                maxHeight: createAccount
                  ? calculateHeight('createAccount')
                  : '0px',
                opacity: createAccount ? 1 : 0,
              }}
            >
              <div className="space-y-4 p-4 bg-gray-50 rounded">
                <div>
                  <label
                    htmlFor="account-username"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Account username{' '}
                    <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="text"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    name="account-username"
                    id="account-username"
                    placeholder="Username"
                    autoComplete="username"
                  />
                </div>
                <div>
                  <label
                    htmlFor="account-password"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Create account password{' '}
                    <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="password"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    name="account-password"
                    id="account-password"
                    placeholder="Password"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Shipping Section */}
          <div className="shipping-fields mb-6">
            <div className="flex items-center mb-4">
              <input
                id="ship-to-different-address-checkbox"
                type="checkbox"
                name="ship-to-different-address"
                checked={shipToDifferentAddress}
                onChange={handleshipToDifferentAddressChange}
                className="mr-2"
              />
              <label
                htmlFor="ship-to-different-address-checkbox"
                className="text-sm font-medium text-gray-700"
              >
                Ship to a different address?
              </label>
            </div>

            <div
              ref={(el) => {
                contentRefs.current['shippingAddressSection'] = el;
              }}
              className="overflow-hidden transition-all duration-200 ease-in-out"
              style={{
                maxHeight: shipToDifferentAddress
                  ? calculateHeight('shippingAddressSection')
                  : '0px',
                opacity: shipToDifferentAddress ? 1 : 0,
              }}
            >
              <div className="p-4 bg-gray-50 rounded space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Shipping Information
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="shippingFirstName"
                      className="block text-sm font-medium text-gray-700"
                    >
                      First Name <abbr className="text-red-500 ml-1">*</abbr>
                    </label>
                    <input
                      type="text"
                      id="shippingFirstName"
                      name="shippingFirstName"
                      value={shippingData.shippingFirstName}
                      onChange={handleInputChange(setShippingData)}
                      className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="First name"
                      required
                    />
                    {shippingErrors.shippingFirstName && (
                      <p className="text-red-600 text-sm mt-1">
                        {shippingErrors.shippingFirstName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="shippingLastName"
                      className="block text-sm font-medium text-gray-700"
                    >
                      Last Name <abbr className="text-red-500 ml-1">*</abbr>
                    </label>
                    <input
                      type="text"
                      id="shippingLastName"
                      name="shippingLastName"
                      value={shippingData.shippingLastName}
                      onChange={handleInputChange(setShippingData)}
                      className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Last name"
                      required
                    />
                    {shippingErrors.shippingLastName && (
                      <p className="text-red-600 text-sm mt-1">
                        {shippingErrors.shippingLastName}
                      </p>
                    )}
                  </div>
                </div>

                {/* Add remaining shipping fields with similar pattern */}
                <div>
                  <label
                    htmlFor="shippingAddress1"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Address Line 1 <abbr className="text-red-500 ml-1">*</abbr>
                  </label>
                  <input
                    type="text"
                    id="shippingAddress1"
                    name="shippingAddress1"
                    value={shippingData.shippingAddress1}
                    onChange={handleInputChange(setShippingData)}
                    className="mt-2 p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Address Line 1"
                    required
                  />
                  {shippingErrors.shippingAddress1 && (
                    <p className="text-red-600 text-sm mt-1">
                      {shippingErrors.shippingAddress1}
                    </p>
                  )}
                </div>

                {/* Continue with other shipping fields... */}
              </div>
            </div>
          </div>

          {/* Order Notes */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Order Notes
            </h3>
            <p className="text-sm text-gray-600 mb-2">
              Add special instructions for your seller...
            </p>
            <textarea
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              rows={4}
              placeholder="Enter special instructions here..."
            />
          </div>
        </div>

        {/* Right Column: Order Summary */}
        <div className="w-full lg:w-1/3 h-fit">
          <div className="bg-white p-6 border rounded-lg sticky top-4">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Order Summary
            </h2>

            {/* Cart Items */}
            <div className="space-y-4 mb-6">
              {state.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center space-x-3 pb-4 border-b"
                >
                  <div className="relative">
                    <SafeImage
                      alt={item.name}
                      className="h-12 w-12 rounded object-cover"
                      images={[
                        {
                          image_path: getPublicImageUrl(
                            'products',
                            item.id,
                            item.image
                          ),
                        },
                      ]}
                      width={48}
                      height={48}
                    />
                    <span className="absolute -top-2 -right-2 bg-[#ff003eeb] text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {item.name}
                    </p>
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {formatCurrency(item.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon Code */}
            <div className="mb-6">
              <div className="flex space-x-2">
                <input
                  type="text"
                  name="couponCode"
                  className="flex-1 p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 uppercase font-mono text-sm"
                  placeholder="Promo code (e.g. COMBO10, CREW5)"
                  value={couponCode}
                  onChange={handleCouponCodeChange}
                />
                <button
                  type="button"
                  disabled={validatingPromo}
                  onClick={handleApplyPromoCode}
                  className="px-4 py-2 bg-[#ff003eeb] text-white font-semibold text-sm rounded hover:bg-[#C2002F] disabled:opacity-50 transition-colors"
                >
                  {validatingPromo ? '...' : 'Apply'}
                </button>
              </div>
              {promoStatus && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    promoStatus.type === 'success' ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {promoStatus.text}
                </p>
              )}
            </div>

            {/* Shipping Strategy Selector */}
            <div className="space-y-2 mb-4 pb-4 border-b text-xs">
              <div>
                <label htmlFor="checkout-shipping-zone" className="block font-medium text-gray-700 mb-1">
                  Delivery Zone
                </label>
                <select
                  id="checkout-shipping-zone"
                  value={shippingZone}
                  onChange={(e) => {
                    const nextZone = e.target.value as ShippingZoneId;
                    setZoneManuallySelected(true);
                    setShippingZone(nextZone);
                    saveShippingPreference(nextZone, shippingMethod);
                  }}
                  className="w-full p-2 border border-gray-300 rounded text-xs bg-white"
                >
                  {SHIPPING_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="checkout-shipping-method" className="block font-medium text-gray-700 mb-1">
                  Shipping Method
                </label>
                <select
                  id="checkout-shipping-method"
                  value={shippingMethod}
                  onChange={(e) => {
                    const nextMethod = e.target.value as ShippingMethodId;
                    setShippingMethod(nextMethod);
                    saveShippingPreference(shippingZone, nextMethod);
                  }}
                  className="w-full p-2 border border-gray-300 rounded text-xs bg-white"
                >
                  {SHIPPING_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} — {m.description}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Order Totals */}
            <div className="space-y-2 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm items-start gap-2">
                <div className="flex flex-col">
                  <span className="text-gray-600">Discount</span>
                  {appliedPromoLabel && (
                    <span className="text-[11px] font-semibold text-emerald-700">
                      {appliedPromoLabel}
                    </span>
                  )}
                </div>
                <span className="font-medium text-emerald-700">-{formatCurrency(discount)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Shipping</span>
                <span className={`font-medium ${shipping === 0 ? 'text-emerald-600 font-bold' : ''}`}>
                  {shipping === 0
                    ? expressSubsidized
                      ? 'FREE (Level 3 Express)'
                      : 'FREE (Over Rs. 5,000)'
                    : formatCurrency(shipping)}
                </span>
              </div>
              <div className="border-t pt-2">
                <div className="flex justify-between text-lg font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>
            </div>

            {/* Payment Methods */}
            <div className="space-y-4 mb-6">
              <h3 className="font-medium text-gray-900">Payment Method</h3>
              {paymentMethods.map((method) => {
                const isSelected = selectedPaymentMethod === method.id;
                return (
                  <div key={method.id} className="space-y-2">
                    <div className="flex items-center">
                      <input
                        id={`payment-method-${method.id}`}
                        type="radio"
                        className="mr-2"
                        name="payment-method"
                        value={method.id}
                        checked={isSelected}
                        onChange={handlePaymentMethodChange}
                      />
                      <label
                        htmlFor={`payment-method-${method.id}`}
                        className="text-sm font-medium"
                      >
                        {method.label}
                      </label>
                    </div>
                    <div
                      ref={(el) => {
                        contentRefs.current[method.id] = el;
                      }}
                      className="overflow-hidden transition-all duration-200 ease-in-out"
                      style={{
                        maxHeight: isSelected
                          ? calculateHeight(method.id)
                          : '0px',
                        opacity: isSelected ? 1 : 0,
                      }}
                    >
                      <p className="text-xs text-gray-600 ml-6 p-2 bg-gray-50 rounded">
                        {method.details}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Privacy Policy */}
            <div className="mb-4">
              <p className="text-xs text-gray-600">
                Your personal data will be used to process your order, support
                your experience throughout this website, and for other purposes
                described in our{' '}
                <a
                  href="/privacy-policy"
                  className="text-blue-500 hover:underline"
                >
                  privacy policy
                </a>
                .
              </p>
            </div>

            {/* Terms and Conditions */}
            <div className="mb-4">
              <div className="flex items-start space-x-2">
                <input
                  type="checkbox"
                  id="terms"
                  name="terms"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-1"
                />
                <label htmlFor="terms" className="text-xs text-gray-600">
                  I accept the{' '}
                  <a
                    href="/terms-of-use"
                    className="text-blue-500 hover:underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    terms and conditions
                  </a>{' '}
                  <abbr className="text-red-500">*</abbr>
                </label>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800">
                {errorMessage}
              </div>
            )}

            {/* Place Order Button */}
            <button
              type="submit"
              className="w-full bg-[#ff003eeb] text-white font-medium py-3 px-6 rounded-lg shadow hover:bg-[#C2002F] active:bg-[#990025] transition-colors focus:outline-none focus:ring-2 focus:ring-[#ff003eeb] focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handlePlaceOrder}
              disabled={!termsAccepted}
            >
              Place Order
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
