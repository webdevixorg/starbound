'use client';

import React, { useState } from 'react';
import emailjs from '@emailjs/browser';
import {
  NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
  NEXT_PUBLIC_EMAILJS_SERVICE_ID,
  NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
} from '@/utils/env';

interface ContactFormProps {
  companyEmail: string;
  supportEmail: string;
  companyPhone: string;
  whatsappHref?: string;
}

const ContactForm: React.FC<ContactFormProps> = ({
  supportEmail,
  companyPhone,
  whatsappHref = 'https://wa.me/94773700121',
}) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'general',
    message: '',
    website: '', // Honeypot anti-spam trap
  });

  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.website.trim()) {
      // Silently ignore spam bot submissions
      setSuccess('Message sent successfully!');
      return;
    }

    setSending(true);
    setSuccess(null);
    setError(null);

    try {
      const now = new Date();
      const formattedDateTime = now.toLocaleString();

      const templateParams = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        subject: formData.subject,
        message: formData.message,
        time: formattedDateTime,
      };

      const serviceID = NEXT_PUBLIC_EMAILJS_SERVICE_ID || 'service_anpa0zv';
      const templateID = NEXT_PUBLIC_EMAILJS_TEMPLATE_ID || 'template_gzsxzqj';
      const publicKey = NEXT_PUBLIC_EMAILJS_PUBLIC_KEY || 'X1AOdjNG_v4o0ZUC6';

      await emailjs.send(serviceID, templateID, templateParams, publicKey);

      setSuccess(`Message sent successfully at ${formattedDateTime}! Our team will reply shortly.`);
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: 'general',
        message: '',
        website: '',
      });
    } catch (err) {
      setError('Failed to send message right now. Please retry or message us directly on WhatsApp.');
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-none">
      {/* Contact Form Section */}
      <section id="contact-form" className="mb-12">
        <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#0B1320] mb-3">
          Send us a Message
        </h2>
        <p className="text-[#475569] leading-relaxed text-base mb-7">
          Fill out the form below and our Kandy automotive specialists will get back to you within 24 hours on business days. Include your chassis code for faster part matching.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Anti-spam honeypot */}
          <input
            type="text"
            name="website"
            value={formData.website}
            onChange={handleChange}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-2">
                Full Name *
              </label>
              <input
                name="name"
                type="text"
                required
                className="w-full border border-[#DCE3EC] bg-[#F8FAFC] focus:bg-white rounded-xl px-4 py-3 text-sm text-[#0B1320] focus:ring-2 focus:ring-[#ff003eeb]/25 focus:border-[#ff003eeb] outline-none transition-colors"
                placeholder="Enter your full name"
                value={formData.name}
                onChange={handleChange}
                disabled={sending}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-2">
                Email Address *
              </label>
              <input
                name="email"
                type="email"
                required
                className="w-full border border-[#DCE3EC] bg-[#F8FAFC] focus:bg-white rounded-xl px-4 py-3 text-sm text-[#0B1320] focus:ring-2 focus:ring-[#ff003eeb]/25 focus:border-[#ff003eeb] outline-none transition-colors"
                placeholder="Enter your email address"
                value={formData.email}
                onChange={handleChange}
                disabled={sending}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-2">
                Phone / WhatsApp Number
              </label>
              <input
                name="phone"
                type="tel"
                className="w-full border border-[#DCE3EC] bg-[#F8FAFC] focus:bg-white rounded-xl px-4 py-3 text-sm text-[#0B1320] focus:ring-2 focus:ring-[#ff003eeb]/25 focus:border-[#ff003eeb] outline-none transition-colors"
                placeholder="e.g., 077 123 4567"
                value={formData.phone}
                onChange={handleChange}
                disabled={sending}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-2">
                Subject *
              </label>
              <select
                name="subject"
                required
                className="w-full border border-[#DCE3EC] bg-[#F8FAFC] focus:bg-white rounded-xl px-4 py-3 text-sm text-[#0B1320] focus:ring-2 focus:ring-[#ff003eeb]/25 focus:border-[#ff003eeb] outline-none transition-colors"
                value={formData.subject}
                onChange={handleChange}
                disabled={sending}
              >
                <option value="general">General Inquiry</option>
                <option value="fitment">Chassis Fitment &amp; OEM Part Check</option>
                <option value="support">Order &amp; Delivery Support</option>
                <option value="billing">Billing Question</option>
                <option value="partnership">Workshop / B2B Partnership</option>
                <option value="feedback">Feedback</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-2">
              Message *
            </label>
            <textarea
              name="message"
              rows={5}
              required
              className="w-full border border-[#DCE3EC] bg-[#F8FAFC] focus:bg-white rounded-xl px-4 py-3 text-sm text-[#0B1320] focus:ring-2 focus:ring-[#ff003eeb]/25 focus:border-[#ff003eeb] outline-none transition-colors resize-y"
              placeholder="Tell us your vehicle model, chassis code, or how we can help..."
              value={formData.message}
              onChange={handleChange}
              disabled={sending}
            />
          </div>

          {error && (
            <div className="bg-[#FFF0F3] border border-[#FF003E]/30 rounded-xl p-4 text-sm text-[#990025] font-medium">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-[#EFF8E9] border border-[#5CAA2E]/35 rounded-xl p-4 text-sm text-[#2E6B12] font-medium">
              {success}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="w-full sm:w-auto bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] disabled:opacity-50 text-white font-heading font-bold text-sm uppercase tracking-wider px-8 py-3.5 rounded-xl transition-colors flex items-center justify-center shadow-xs"
              disabled={sending}
            >
              {sending ? 'Sending...' : 'Send Message'}
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto bg-[#5CAA2E] hover:bg-[#4B8F24] text-white font-heading font-bold text-sm uppercase tracking-wider px-6 py-3.5 rounded-xl transition-colors flex items-center justify-center shadow-xs"
            >
              Message on WhatsApp
            </a>
          </div>
        </form>
      </section>

      {/* Other Ways to Reach Us */}
      <section id="support-hours" className="mb-12">
        <h2 className="font-heading text-2xl font-bold text-[#0B1320] mb-5">
          Other Ways to Reach Us
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#FFF0F3]/60 border border-[#FF003E]/20 rounded-2xl p-6">
            <h4 className="font-heading font-bold text-[#0B1320] mb-2">Email Support</h4>
            <p className="text-sm text-[#475569] mb-4">
              Need an invoice, B2B parts quote, or order status update? Email our team directly.
            </p>
            <a
              href={`mailto:${supportEmail}`}
              className="inline-flex items-center text-[#C2002F] hover:underline font-semibold text-sm"
            >
              {supportEmail}
            </a>
          </div>

          <div className="bg-[#EFF8E9]/70 border border-[#5CAA2E]/25 rounded-2xl p-6">
            <h4 className="font-heading font-bold text-[#0B1320] mb-2">Direct Hotline &amp; WhatsApp</h4>
            <p className="text-sm text-[#475569] mb-4">
              For urgent fitment checks or same-day courier dispatch across Sri Lanka, call or WhatsApp us.
            </p>
            <a
              href={`tel:${companyPhone.replace(/\s+/g, '')}`}
              className="inline-flex items-center font-mono text-[#2E6B12] hover:underline font-bold text-sm"
            >
              {companyPhone}
            </a>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        className="bg-[#F8FAFC] rounded-2xl p-6 sm:p-8 border border-[#DCE3EC]"
      >
        <h2 className="font-heading text-2xl font-bold text-[#0B1320] mb-5">
          Frequently Asked Questions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-heading font-bold text-sm text-[#0B1320] mb-1.5">
              How quickly do you respond?
            </h4>
            <p className="text-[#475569] text-sm mb-4">
              WhatsApp fitment queries are usually answered within minutes during business hours; emails within 24 hours.
            </p>

            <h4 className="font-heading font-bold text-sm text-[#0B1320] mb-1.5">
              Do you deliver island-wide across Sri Lanka?
            </h4>
            <p className="text-[#475569] text-sm">
              Yes — 1 to 2 business day courier delivery across Sri Lanka, with free shipping on qualifying orders over Rs. 5,000.
            </p>
          </div>
          <div>
            <h4 className="font-heading font-bold text-sm text-[#0B1320] mb-1.5">
              How do I confirm a part fits my car?
            </h4>
            <p className="text-[#475569] text-sm mb-4">
              Share your chassis code (e.g., NHP10, RU3, MH55S) in the form or on WhatsApp and we verify OEM fitment before dispatch.
            </p>

            <h4 className="font-heading font-bold text-sm text-[#0B1320] mb-1.5">
              Can workshops order in bulk?
            </h4>
            <p className="text-[#475569] text-sm">
              Yes — select &ldquo;Workshop / B2B Partnership&rdquo; in the subject line for trade pricing and recurring supply.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ContactForm;
