'use client';

import { useEffect, useRef } from 'react';

export type BehavioralTriggerType = 'dwell' | 'add_to_cart' | 'exit_intent';

interface UseBehavioralTriggersOptions {
  productId?: number;
  cartItemCount: number;
  isAssistantOpen: boolean;
  dwellDelayMs?: number;
  onTrigger: (trigger: BehavioralTriggerType) => void;
}

/**
 * Monitors client-side PDP shopping signals:
 * - Dwell / Idle Trigger (15–20s on PDP)
 * - Add-to-Cart Trigger (detects cart growth while browsing PDP)
 * - Exit-Intent / Tab Hesitation Trigger (desktop top-edge mouse leave or mobile tab defocus)
 */
export function useBehavioralTriggers({
  productId,
  cartItemCount,
  isAssistantOpen,
  dwellDelayMs = 16000,
  onTrigger,
}: UseBehavioralTriggersOptions) {
  const firedRef = useRef<Record<BehavioralTriggerType, boolean>>({
    dwell: false,
    add_to_cart: false,
    exit_intent: false,
  });
  const prevCartCountRef = useRef<number>(cartItemCount);
  const onTriggerRef = useRef(onTrigger);
  const isOpenRef = useRef(isAssistantOpen);

  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);

  useEffect(() => {
    isOpenRef.current = isAssistantOpen;
  }, [isAssistantOpen]);

  // Reset triggers when navigating to a different product
  useEffect(() => {
    firedRef.current = {
      dwell: false,
      add_to_cart: false,
      exit_intent: false,
    };
    prevCartCountRef.current = cartItemCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  // 1. Idle / Dwell Trigger (16 seconds default)
  useEffect(() => {
    if (!productId || firedRef.current.dwell) return;

    const timer = window.setTimeout(() => {
      if (!firedRef.current.dwell && !isOpenRef.current) {
        firedRef.current.dwell = true;
        onTriggerRef.current('dwell');
      }
    }, dwellDelayMs);

    return () => window.clearTimeout(timer);
  }, [productId, dwellDelayMs]);

  // 2. Add-to-Cart Trigger
  useEffect(() => {
    if (cartItemCount > prevCartCountRef.current && !firedRef.current.add_to_cart) {
      firedRef.current.add_to_cart = true;
      onTriggerRef.current('add_to_cart');
    }
    prevCartCountRef.current = cartItemCount;
  }, [cartItemCount]);

  // 3. Exit-Intent (desktop top viewport exit) & Tab Hesitation (mobile visibility defocus)
  useEffect(() => {
    if (!productId) return;

    const handleMouseOut = (event: MouseEvent) => {
      if (firedRef.current.exit_intent || isOpenRef.current) return;
      if (event.clientY <= 12 && !event.relatedTarget) {
        firedRef.current.exit_intent = true;
        onTriggerRef.current('exit_intent');
      }
    };

    const handleVisibilityChange = () => {
      if (firedRef.current.exit_intent || isOpenRef.current) return;
      if (document.visibilityState === 'visible') {
        firedRef.current.exit_intent = true;
        onTriggerRef.current('exit_intent');
      }
    };

    // Arm exit-intent after 5 seconds to avoid firing on initial page load
    const armTimer = window.setTimeout(() => {
      document.addEventListener('mouseout', handleMouseOut);
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }, 5000);

    return () => {
      window.clearTimeout(armTimer);
      document.removeEventListener('mouseout', handleMouseOut);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [productId]);
}
