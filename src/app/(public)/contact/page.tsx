'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Send,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    department: 'reservations',
    message: '',
  });

  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) return;
    setIsSending(true);
    setSubmitError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not send message.');
      }
      setIsSubmitted(true);
    } catch (err: any) {
      setSubmitError(err.message || 'Unable to send message right now.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="mb-12 text-center max-w-2xl mx-auto space-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
          Elewuro, Akobo, Ibadan · Oyo State
        </span>
        <h1 className="text-3xl sm:text-5xl font-bold text-[#1E293B] tracking-tight">
          Contact Paramount Place
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] leading-relaxed font-light">
          Reach our front desk for room reservations, poolside passes, dining inquiries, or directions in Ibadan.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left 7 Cols: Nigerian Contact Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-[#E5D8B0] shadow-sm space-y-6">
          <div>
            <span className="text-[11px] font-semibold text-gold-700 uppercase tracking-[0.18em]">
              Send Us a Message
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1E293B] mt-1">
              Direct Inquiry Form
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Our Ibadan front desk and reservations team responds promptly, 24 hours a day.
            </p>
          </div>

          {isSubmitted ? (
            <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
              </div>
              <h3 className="text-lg font-bold text-emerald-950">
                Message Received
              </h3>
              <p className="text-xs sm:text-sm text-emerald-800 leading-relaxed max-w-md mx-auto">
                Thank you, <strong>{formData.name}</strong>. Our front desk team at Paramount Place has received your inquiry and will reply to <strong>{formData.email}</strong> shortly.
              </p>
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsSubmitted(false);
                    setFormData({
                      name: '',
                      email: '',
                      phone: '',
                      department: 'reservations',
                      message: '',
                    });
                  }}
                >
                  Send Another Message
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tunde Adebayo"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. tunde.adebayo@gmail.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Phone Number (Nigeria)
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. +234 803 123 4567"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                    Inquiry Type
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  >
                    <option value="reservations">Room &amp; Suite Reservations</option>
                    <option value="pool_pass">Swimming Pool Passes</option>
                    <option value="dining">Restaurant &amp; Lounge</option>
                    <option value="general">General Front Desk Inquiry</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                  Message / Request *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Share your preferred dates, room category, event details, or any questions for our Ibadan team..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                />
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {submitError}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSending}
                  rightIcon={<Send className="w-3.5 h-3.5" />}
                  className="bg-[#1E293B] hover:bg-[#334155] text-[#FDF8E7] font-bold px-6 min-h-[44px] disabled:opacity-60"
                >
                  {isSending ? 'Sending...' : 'Send Message'}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Right 5 Cols: Address & Real Google Map */}
        <div className="lg:col-span-5 space-y-6">
          {/* Address & Direct Desks Card */}
          <div className="bg-[#FBF5DF] rounded-2xl p-6 sm:p-7 border border-[#E5D8B0] shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-[#1E293B]">
              Address &amp; Front Desk
            </h3>

            <div className="space-y-3.5 text-xs sm:text-sm text-[#1E293B]">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-gold-700 shrink-0 mt-1" />
                <div>
                  <strong className="text-[#1E293B] block font-semibold">Physical Address</strong>
                  <span className="text-[#334155]">Elewuro, Akobo, Ibadan, Oyo State, Nigeria</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-gold-700 shrink-0 mt-1" />
                <div>
                  <strong className="text-[#1E293B] block font-semibold">Phone (24/7 Front Desk)</strong>
                  <a href="tel:07078819420" className="text-[#334155] hover:text-[#8E7322] transition-colors">
                    07078819420
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-gold-700 shrink-0 mt-1" />
                <div>
                  <strong className="text-[#1E293B] block font-semibold">Email</strong>
                  <a href="mailto:Paramountplace664@gmail.com" className="text-[#334155] hover:text-[#8E7322] transition-colors">
                    Paramountplace664@gmail.com
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-gold-700 shrink-0 mt-1" />
                <div>
                  <strong className="text-[#1E293B] block font-semibold">Check-In &amp; Check-Out</strong>
                  <span className="text-[#334155] block">Check-In &amp; Check-Out: 12:00 PM – 12:00 PM</span>
                  <span className="text-[#475569] text-xs block">24-Hour Reception</span>
                </div>
              </div>
            </div>
          </div>

          {/* Real Interactive Google Map */}
          <div className="bg-[#1E293B] rounded-2xl p-4 sm:p-5 text-[#FDF8E7] border border-[#E5D8B0]/30 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#E5C158]" />
                <span>Paramount Place Hotel · Ibadan</span>
              </span>
              <a
                href="https://www.google.com/maps/search/?api=1&query=Paramount+Place+Hotel,+Ibadan"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E5C158] hover:underline"
              >
                <span>Open in Maps</span>
                <ArrowRight className="w-3 h-3" />
              </a>
            </div>

            <div className="aspect-[16/11] w-full rounded-xl overflow-hidden border border-white/15 bg-navy-900">
              <iframe
                title="Paramount Place Hotel — Ibadan, Oyo State, Nigeria"
                src="https://maps.google.com/maps?q=Paramount%20Place%20Hotel,%20Ibadan&t=&z=16&ie=UTF8&iwloc=&output=embed"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
