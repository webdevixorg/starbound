'use client';

import React, { useState } from 'react';

const NewsletterSection: React.FC = () => {
  const [email, setEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Subscribed:', email);
    setEmail('');
    alert('Thank you for subscribing!');
  };

  return (
    <section className="py-20 bg-[#0B192C] text-white overflow-hidden relative">
      <div className="absolute top-0 right-0 -mt-20 -mr-20 w-96 h-96 bg-[#00D4FF] rounded-full opacity-10 blur-3xl"></div>
      <div className="absolute bottom-0 left-0 -mb-20 -ml-20 w-96 h-96 bg-[#ff003eeb] rounded-full opacity-15 blur-3xl"></div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="font-heading text-4xl md:text-5xl font-bold uppercase tracking-tight mb-6">
            Join the <span className="text-[#ff003eeb]">Logivis Automotive</span> Community
          </h2>
          <p className="text-lg text-slate-300 mb-10 max-w-2xl mx-auto">
            Get genuine restock notices, service reminders, and Sri Lankan vehicle care guides
            delivered straight to your inbox.
          </p>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col md:flex-row gap-4 max-w-2xl mx-auto"
          >
            <input
              type="email"
              placeholder="Your email address"
              aria-label="Your email address"
              className="flex-grow px-6 py-4 bg-white/5 border border-white/15 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-[#ff003eeb] transition-colors"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button
              type="submit"
              className="px-10 py-4 bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-bold uppercase tracking-widest rounded-lg transition-all duration-300 shadow-xl"
            >
              Subscribe
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};

export default NewsletterSection;
