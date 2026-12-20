'use client';

import { relayMetaCapiEvent } from '@/services/apiIntegrations';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    _fbq?: (...args: unknown[]) => void;
  }
}

export interface AnalyticsItem {
  id: string | number;
  name: string;
  price: number;
  quantity?: number;
  category?: string;
}

function makeEventId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function trackPageView(path: string): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', { page_path: path });
  }
  if (typeof window.fbq === 'function') {
    window.fbq('track', 'PageView');
  }
}

export function trackViewItem(item: AnalyticsItem): void {
  if (typeof window === 'undefined') return;
  const eventId = makeEventId('view');
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'view_item', {
      currency: 'LKR',
      value: item.price,
      items: [{ item_id: String(item.id), item_name: item.name, price: item.price, quantity: 1 }],
    });
  }
  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'ViewContent',
      {
        content_ids: [String(item.id)],
        content_name: item.name,
        content_type: 'product',
        value: item.price,
        currency: 'LKR',
      },
      { eventID: eventId },
    );
  }
}

export function trackAddToCart(item: AnalyticsItem): void {
  if (typeof window === 'undefined') return;
  const qty = item.quantity || 1;
  const val = item.price * qty;
  const eventId = makeEventId('atc');
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'add_to_cart', {
      currency: 'LKR',
      value: val,
      items: [{ item_id: String(item.id), item_name: item.name, price: item.price, quantity: qty }],
    });
  }
  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'AddToCart',
      {
        content_ids: [String(item.id)],
        content_name: item.name,
        content_type: 'product',
        value: val,
        currency: 'LKR',
      },
      { eventID: eventId },
    );
  }
}

export function trackBeginCheckout(items: AnalyticsItem[], totalValue: number): void {
  if (typeof window === 'undefined') return;
  const eventId = makeEventId('chk');
  const ids = items.map((i) => String(i.id));
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'begin_checkout', {
      currency: 'LKR',
      value: totalValue,
      items: items.map((i) => ({
        item_id: String(i.id),
        item_name: i.name,
        price: i.price,
        quantity: i.quantity || 1,
      })),
    });
  }
  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'InitiateCheckout',
      {
        content_ids: ids,
        content_type: 'product',
        value: totalValue,
        currency: 'LKR',
        num_items: items.reduce((acc, i) => acc + (i.quantity || 1), 0),
      },
      { eventID: eventId },
    );
  }
  relayMetaCapiEvent({
    event_name: 'InitiateCheckout',
    event_id: eventId,
    event_source_url: window.location.href,
    value: totalValue,
    currency: 'LKR',
    content_ids: ids,
  });
}

export function trackPurchase(params: {
  orderId: string | number;
  items: AnalyticsItem[];
  totalValue: number;
  email?: string;
  phone?: string;
}): void {
  if (typeof window === 'undefined') return;
  const eventId = `purchase_${params.orderId}`;
  const ids = params.items.map((i) => String(i.id));

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'purchase', {
      transaction_id: String(params.orderId),
      currency: 'LKR',
      value: params.totalValue,
      items: params.items.map((i) => ({
        item_id: String(i.id),
        item_name: i.name,
        price: i.price,
        quantity: i.quantity || 1,
      })),
    });
  }
  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'Purchase',
      {
        content_ids: ids,
        content_type: 'product',
        value: params.totalValue,
        currency: 'LKR',
      },
      { eventID: eventId },
    );
  }
  relayMetaCapiEvent({
    event_name: 'Purchase',
    event_id: eventId,
    event_source_url: window.location.href,
    email: params.email,
    phone: params.phone,
    value: params.totalValue,
    currency: 'LKR',
    order_id: String(params.orderId),
    content_ids: ids,
  });
}
