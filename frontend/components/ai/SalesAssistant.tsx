'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Product } from '@/types/types';
import { useCart } from '@/context/CartContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import useToast from '@/hooks/useToast';
import {
  AIPromotionsResponse,
  BundleOffer,
  SocialShareCardPayload,
  TierStatus,
  fetchAIPromotions,
  sendAIChatMessage,
} from '@/services/apiAiEngine';
import {
  BehavioralTriggerType,
  useBehavioralTriggers,
} from '@/hooks/useBehavioralTriggers';
import BundleCard from './BundleCard';
import SocialShareCard from './SocialShareCard';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  bundle_offer?: BundleOffer;
  social_share_card?: SocialShareCardPayload;
}

interface SalesAssistantProps {
  product: Product;
  relatedProducts?: Product[];
  externalPromotions?: AIPromotionsResponse | null;
  openSignal?: { nonce: number; prompt?: string } | null;
  quietMode?: boolean;
}

const getOrCreateSessionId = (): string => {
  if (typeof window === 'undefined') return 'ssr-session';
  const existing = sessionStorage.getItem('logivis_ai_session_id');
  if (existing) return existing;
  const created = `lgv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  sessionStorage.setItem('logivis_ai_session_id', created);
  return created;
};

const SalesAssistant: React.FC<SalesAssistantProps> = ({
  product,
  externalPromotions,
  openSignal,
  quietMode = false,
}) => {
  const { state: cartState, dispatch } = useCart();
  const { selectedVehicle } = useSelectedVehicle();
  const { showToast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [proactiveChip, setProactiveChip] = useState<{
    trigger: BehavioralTriggerType;
    text: string;
  } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);

  // Hydrated promo & social proof context from /api/ai/promotions/
  const [initialBundle, setInitialBundle] = useState<BundleOffer | null>(null);
  const [initialShareCard, setInitialShareCard] = useState<SocialShareCardPayload | null>(null);
  const [socialProofBadge, setSocialProofBadge] = useState<string>('');
  const [tierStatus, setTierStatus] = useState<TierStatus | null>(null);
  const [triggerPrompts, setTriggerPrompts] = useState<{
    dwell: string;
    add_to_cart: string;
    exit_intent: string;
  }>({
    dwell: 'Checking fitment for your vehicle? Let me confirm compatibility with your chassis code.',
    add_to_cart: 'Pair a matching maintenance item into the same parcel for an instant 10% bundle saving.',
    exit_intent:
      'Finalizing your maintenance kit today? Complete order within 2 hours for prioritized Island-wide Courier Dispatch.',
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastHandledSignalRef = useRef<number>(0);
  const cartItemCount = useMemo(
    () => cartState.items.reduce((sum, item) => sum + (item.quantity || 1), 0),
    [cartState.items]
  );

  const vehicleLabel = useMemo(() => {
    if (!selectedVehicle?.brand) return '';
    return [selectedVehicle.brand, selectedVehicle.model, selectedVehicle.chassisCode || selectedVehicle.engine]
      .filter(Boolean)
      .join(' ');
  }, [selectedVehicle]);

  // Capture ?promo=CREW5 referral code automatically on landing from shared WhatsApp links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const promo = params.get('promo');
    if (promo && promo.trim()) {
      dispatch({ type: 'SET_PROMO_CODE', payload: { promoCode: promo.trim().toUpperCase() } });
      showToast(`Shared deal code ${promo.trim().toUpperCase()} applied for checkout!`, 'success');
    }
  }, [dispatch, showToast]);

  // Sync externally hydrated promotions from ProductDetailView when provided
  useEffect(() => {
    if (!externalPromotions) return;
    setInitialBundle(externalPromotions.bundle_offer || null);
    setInitialShareCard(externalPromotions.social_share_card || null);
    setSocialProofBadge(externalPromotions.social_proof_badge || '');
    setTierStatus(externalPromotions.tier_status || null);
    if (externalPromotions.trigger_prompts) {
      setTriggerPrompts(externalPromotions.trigger_prompts);
    }
  }, [externalPromotions]);

  // Hydrate product promotions directly only when not supplied by parent
  useEffect(() => {
    if (externalPromotions !== undefined) return;
    let active = true;
    const hydrate = async () => {
      try {
        const res = await fetchAIPromotions({
          product_id: product.id,
          product_slug: product.slug,
          product_sku: product.sku,
          trigger_type: 'init',
          cart_items: cartState.items.map((i) => ({
            id: i.id,
            name: i.name,
            price: i.price,
            quantity: i.quantity,
          })),
          selected_vehicle: selectedVehicle
            ? {
                brand: selectedVehicle.brand,
                model: selectedVehicle.model,
                engine: selectedVehicle.engine,
                chassisCode: selectedVehicle.chassisCode,
              }
            : null,
        });
        if (!active) return;
        setInitialBundle(res.bundle_offer || null);
        setInitialShareCard(res.social_share_card || null);
        setSocialProofBadge(res.social_proof_badge || '');
        setTierStatus(res.tier_status || null);
        if (res.trigger_prompts) {
          setTriggerPrompts(res.trigger_prompts);
        }
      } catch {
        // Non-blocking fallback if backend is offline
      }
    };
    hydrate();
    return () => {
      active = false;
    };
  }, [externalPromotions, product.id, product.slug, product.sku, cartItemCount, cartState.items, selectedVehicle]);

  // Auto-scroll chat drawer
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, sending]);

  const sendMessageToAI = useCallback(
    async (text: string, triggerType: 'chat' | BehavioralTriggerType = 'chat', hideUserBubble = false) => {
      const cleaned = text.trim();
      if (!hideUserBubble && cleaned) {
        setMessages((prev) => [
          ...prev,
          { id: `u_${Date.now()}`, role: 'user', text: cleaned },
        ]);
      }

      setSending(true);
      try {
        const historyPayload = messages.slice(-6).map((m) => ({
          role: m.role,
          text: m.text,
        }));
        const res = await sendAIChatMessage({
          product_id: product.id,
          product_slug: product.slug,
          product_sku: product.sku,
          session_id: getOrCreateSessionId(),
          message: cleaned,
          trigger_type: triggerType,
          cart_items: cartState.items.map((i) => ({
            id: i.id,
            name: i.name,
            price: i.price,
            quantity: i.quantity,
          })),
          selected_vehicle: selectedVehicle
            ? {
                brand: selectedVehicle.brand,
                model: selectedVehicle.model,
                engine: selectedVehicle.engine,
                chassisCode: selectedVehicle.chassisCode,
              }
            : null,
          history: historyPayload,
        });

        if (res.social_proof_badge) setSocialProofBadge(res.social_proof_badge);
        if (res.tier_status) setTierStatus(res.tier_status);

        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: res.reply_text,
            bundle_offer: res.bundle_offer,
            social_share_card: res.social_share_card,
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            text: `I can help confirm fitment for ${product.title} (SKU: ${product.sku}). Share your exact chassis code (e.g., NHP10, RU3, GP5, MH34S) and I'll verify compatibility right away.`,
            bundle_offer: initialBundle || undefined,
            social_share_card: initialShareCard || undefined,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [
      messages,
      product.id,
      product.slug,
      product.sku,
      product.title,
      cartState.items,
      selectedVehicle,
      initialBundle,
      initialShareCard,
    ]
  );

  // Allow inline PDP links/buttons to open the assistant with an optional contextual question
  useEffect(() => {
    if (!openSignal || openSignal.nonce === lastHandledSignalRef.current) return;
    lastHandledSignalRef.current = openSignal.nonce;
    setIsOpen(true);
    setProactiveChip(null);
    if (openSignal.prompt && openSignal.prompt.trim()) {
      sendMessageToAI(openSignal.prompt.trim(), 'chat');
    } else if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'assistant',
          text: `Hi! I'm the Logivis Parts Specialist for ${product.title}. Tell me your vehicle make & chassis code (e.g., Toyota Aqua NHP10, Honda Vezel RU3, Suzuki Wagon R MH34S) to verify 100% genuine fitment or unlock a multi-item courier bundle.`,
          bundle_offer: initialBundle || undefined,
          social_share_card: initialShareCard || undefined,
        },
      ]);
    }
  }, [openSignal, sendMessageToAI, messages.length, product.title, initialBundle, initialShareCard]);

  // Wire client-side behavioral triggers (session-capped in quietMode to prevent popup fatigue)
  useBehavioralTriggers({
    productId: product.id,
    cartItemCount,
    isAssistantOpen: isOpen,
    onTrigger: (trigger) => {
      if (quietMode) {
        // Inline promo rail & post-add-to-cart sheet handle dwell/add-to-cart calmly;
        // allow at most 1 subtle exit-intent reminder per browser session.
        if (trigger !== 'exit_intent') return;
        if (typeof window !== 'undefined') {
          const shownKey = 'logivis_ai_exit_nudge_shown';
          if (sessionStorage.getItem(shownKey)) return;
          sessionStorage.setItem(shownKey, '1');
        }
      }
      const promptText = triggerPrompts[trigger];
      setProactiveChip({ trigger, text: promptText });
    },
  });

  const handleOpenAssistant = (fromTrigger?: BehavioralTriggerType) => {
    setIsOpen(true);
    setProactiveChip(null);

    if (messages.length === 0) {
      if (fromTrigger) {
        sendMessageToAI('', fromTrigger, true);
      } else {
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            text: `Hi! I'm the Logivis Parts Specialist for ${product.title}. Tell me your vehicle make & chassis code (e.g., Toyota Aqua NHP10, Honda Vezel RU3, Suzuki Wagon R MH34S) to verify 100% genuine fitment or unlock a multi-item courier bundle.`,
            bundle_offer: initialBundle || undefined,
            social_share_card: initialShareCard || undefined,
          },
        ]);
      }
    } else if (fromTrigger) {
      sendMessageToAI('', fromTrigger, true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || sending) return;
    const text = inputText;
    setInputText('');
    sendMessageToAI(text, 'chat');
  };

  const fallbackProductForBundle = {
    id: product.id,
    title: product.title,
    slug: product.slug,
    price: Number(product.price) || 0,
    image: product.images?.[0]?.image_path || '',
  };

  return (
    <div className="fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-50 flex flex-col items-end gap-2.5 max-w-[calc(100vw-1.5rem)]">
      {/* Proactive Behavioral Trigger Chip */}
      {!isOpen && proactiveChip && (
        <div
          role="status"
          className="w-72 sm:w-80 rounded-2xl bg-white/95 backdrop-blur-xl border border-[#FF003E]/40 shadow-xl p-3.5 text-left animate-fade-in"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C2002F]">
              <span className="w-2 h-2 rounded-full bg-[#ff003eeb] animate-pulse" />
              {proactiveChip.trigger === 'add_to_cart'
                ? 'Smart Parcel Bundle'
                : proactiveChip.trigger === 'exit_intent'
                  ? 'Island-Wide Express Dispatch'
                  : 'Fitment Specialist'}
            </span>
            <button
              type="button"
              onClick={() => setProactiveChip(null)}
              className="text-slate-400 hover:text-slate-700 text-xs font-bold leading-none"
              aria-label="Dismiss assistant prompt"
            >
              ✕
            </button>
          </div>
          <p className="text-xs text-[#0B1320] font-medium mt-1.5 leading-relaxed">
            {proactiveChip.text}
          </p>
          <button
            type="button"
            onClick={() => handleOpenAssistant(proactiveChip.trigger)}
            className="mt-2.5 w-full rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-heading font-bold text-[11px] uppercase tracking-wider py-2 px-3 transition-colors"
          >
            {proactiveChip.trigger === 'add_to_cart'
              ? 'View 10% Bundle Deal →'
              : 'Ask Parts Specialist →'}
          </button>
        </div>
      )}

      {/* Reactive Chat Drawer */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="Logivis AI Sales Assistant"
          className="w-[calc(100vw-2rem)] sm:w-[400px] h-[min(600px,calc(100vh-6rem))] rounded-3xl bg-white/95 backdrop-blur-xl border border-[#DCE3EC] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="bg-gradient-to-r from-[#C2002F] via-[#E10037] to-[#ff003eeb] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#00D4FF]" />
                <h3 className="font-heading text-sm font-bold truncate">
                  Logivis AI Parts Specialist
                </h3>
              </div>
              <p className="text-[11px] text-white/90 truncate mt-0.5">
                OEM Fitment &amp; Island-Wide Bundle Advisor
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-full hover:bg-white/15 text-white/90 transition-colors"
              aria-label="Close AI Sales Assistant"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Localized Social Proof & Tiered Savings Meter */}
          <div className="bg-[#F4F7FB] border-b border-[#DCE3EC] px-4 py-2.5 space-y-1.5">
            {socialProofBadge && (
              <p className="text-[11px] font-semibold text-[#2E6B12] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5CAA2E] shrink-0" />
                <span>{socialProofBadge}</span>
              </p>
            )}
            {tierStatus && (
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#334155]">
                <span>{tierStatus.label}</span>
                {cartState.promoCode && (
                  <span className="font-mono font-bold text-[#C2002F] bg-[#FFF0F3] border border-[#FF003E]/30 px-1.5 py-0.5 rounded">
                    {cartState.promoCode}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Chat Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 bg-white">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#ff003eeb] text-white rounded-br-md'
                      : 'bg-[#F4F7FB] border border-[#DCE3EC] text-[#0B1320] rounded-bl-md'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.role === 'assistant' && msg.bundle_offer?.is_available && (
                  <div className="w-full">
                    <BundleCard
                      bundle={msg.bundle_offer}
                      fallbackProduct={fallbackProductForBundle}
                    />
                  </div>
                )}

                {msg.role === 'assistant' && msg.social_share_card?.should_display && (
                  <div className="w-full">
                    <SocialShareCard
                      shareCard={msg.social_share_card}
                      productTitle={product.title}
                      bundleTotalLkr={msg.bundle_offer?.discounted_total_lkr}
                      vehicleLabel={vehicleLabel}
                    />
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F4F7FB] border border-[#DCE3EC] px-3.5 py-2 text-xs text-[#475569]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb] animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb] animate-bounce [animation-delay:120ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb] animate-bounce [animation-delay:240ms]" />
                <span className="ml-1 font-medium">Checking OEM catalog &amp; bundles...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3.5 py-2 border-t border-[#E8EEF5] bg-[#F8FAFC] flex items-center gap-1.5 overflow-x-auto">
            {[
              'Confirm fitment for my chassis',
              'Best bundle deal?',
              'Island-wide delivery time?',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={sending}
                onClick={() => sendMessageToAI(chip, 'chat')}
                className="shrink-0 rounded-full bg-white hover:bg-[#FFF0F3] border border-[#DCE3EC] hover:border-[#FF003E]/45 text-[11px] font-semibold text-[#334155] hover:text-[#C2002F] px-3 py-1 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-[#DCE3EC] bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask chassis fitment, SKU, or bundle..."
              aria-label="Message Logivis AI Sales Assistant"
              className="flex-1 rounded-xl border border-[#DCE3EC] bg-[#F4F7FB] px-3.5 py-2 text-xs text-[#0B1320] focus:bg-white focus:border-[#ff003eeb] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] disabled:opacity-50 text-white font-heading font-bold text-xs uppercase tracking-wider px-4 py-2 transition-colors"
            >
              Send
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Pill */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => handleOpenAssistant()}
          aria-label="Open AI Parts & Deals Assistant"
          className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white px-3 sm:px-4 py-2.5 text-xs font-heading font-bold shadow-lg border border-white/25 transition-all hover:scale-[1.02]"
        >
          <span className="w-2 h-2 rounded-full bg-[#00D4FF] animate-pulse" />
          <span className="sm:hidden">AI Advisor</span>
          <span className="hidden sm:inline">AI Parts &amp; Bundle Advisor</span>
        </button>
      )}
    </div>
  );
};

export default SalesAssistant;
