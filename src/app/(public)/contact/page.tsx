'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Sparkles,
  Send,
  CheckCircle2,
  Compass,
  Building2,
  Calendar,
} from 'lucide-react';

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    department: 'concierge',
    message: '',
  });

  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.email && formData.message) {
      setIsSubmitted(true);
    }
  };

  return (
    <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="mb-14 text-center max-w-3xl mx-auto">
        <Badge variant="gold" size="md" className="mb-3">
          <Sparkles className="w-3.5 h-3.5 mr-1 text-gold-600" />
          The Concierge Desk
        </Badge>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-charcoal-900 tracking-tight">
          Contact &amp; Private Inquiries
        </h1>
        <p className="mt-3 text-sm text-charcoal-600 leading-relaxed font-light">
          Whether arranging a confidential stay, reserving a private dining salon, or scheduling chauffeured airport transfers, our concierge team is at your command 24 hours daily.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left 7 Cols: Inquiry Form */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-8 sm:p-10 border border-ivory-300 shadow-sm space-y-6">
          <div>
            <span className="text-[10px] font-mono font-bold text-gold-700 uppercase tracking-widest">
              Direct Communication
            </span>
            <h2 className="font-serif text-2xl font-bold text-charcoal-900 mt-1">
              Transmit a Confidential Inquiry
            </h2>
            <p className="text-xs text-charcoal-500 mt-0.5">
              Inquiries are received directly by the Chief Concierge and General Manager’s office.
            </p>
          </div>

          {isSubmitted ? (
            <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-300 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
              </div>
              <h3 className="font-serif text-lg font-bold text-emerald-950">
                Inquiry Successfully Dispatched
              </h3>
              <p className="text-xs text-emerald-800 leading-relaxed max-w-md mx-auto">
                Thank you, <strong>{formData.name}</strong>. A dedicated concierge officer has received your dispatch and will reply to <strong>{formData.email}</strong> within four hours.
              </p>
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsSubmitted(false);
                    setFormData({ name: '', email: '', phone: '', department: 'concierge', message: '' });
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
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Lord Alistair Vance"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. alistair@vance-holdings.co.uk"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Telephone
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. +1 (555) 234-5678"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Department of Interest
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  >
                    <option value="concierge">Les Clefs d’Or Concierge</option>
                    <option value="reservations">Suite &amp; Penthouse Reservations</option>
                    <option value="dining">Private Dining &amp; Galas</option>
                    <option value="buyout">Full Hotel &amp; Floor Buyouts</option>
                    <option value="press">Press &amp; Strategic Partnerships</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                  Message / Special Request *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Detail dates of interest, specific suite preferences, security protocols, or event visions..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  rightIcon={<Send className="w-3.5 h-3.5" />}
                  className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold px-6"
                >
                  Transmit Inquiry
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Right 5 Cols: Coordinates & Interactive Map Placeholder */}
        <div className="lg:col-span-5 space-y-6">
          {/* Coordinates Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-ivory-300 shadow-sm space-y-4">
            <h3 className="font-serif text-lg font-bold text-charcoal-900">
              Address &amp; Direct Desks
            </h3>

            <div className="space-y-3 text-xs text-charcoal-700">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-gold-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-charcoal-900 block font-semibold">Physical Address</strong>
                  <span>14 Paramount Way, Bodija, Ibadan, Oyo State, Nigeria</span>
                  <span className="text-[11px] text-charcoal-500 block">Between 5th Ave and Avenue of the Americas</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-gold-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-charcoal-900 block font-semibold">Telephone Concierge</strong>
                  <span>+1 (555) 019-8800 (Main Front Desk / 24 Hours)</span>
                  <span className="text-[11px] text-charcoal-500 block">+1 (555) 019-8820 (Private Dining Bookings)</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-gold-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-charcoal-900 block font-semibold">Electronic Mail</strong>
                  <span>concierge@grandparamount.com</span>
                  <span className="text-[11px] text-charcoal-500 block">reservations@grandparamount.com</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-gold-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-charcoal-900 block font-semibold">Operating Schedule</strong>
                  <span>Check-In: 3:00 PM • Check-Out: 11:00 AM</span>
                  <span className="text-[11px] text-charcoal-500 block">Clefs d’Or Concierge on duty 24/7/365</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Map Graphic Card */}
          <div className="bg-navy-950 rounded-3xl p-6 text-ivory-100 border border-gold-500/20 shadow-md relative overflow-hidden space-y-4">
            <div className="flex items-center justify-between text-xs text-gold-400 font-mono">
              <span>LAT 40.7638° N</span>
              <span>LON 73.9782° W</span>
            </div>

            <div className="aspect-[16/9] rounded-2xl bg-navy-900 border border-navy-800 p-4 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#c5a880_1px,transparent_1px)] [background-size:16px_16px]" />

              <div className="my-auto text-center space-y-2 relative z-10">
                <div className="w-10 h-10 rounded-full bg-gold-500/20 text-gold-400 flex items-center justify-center mx-auto border border-gold-400/40 shadow-md">
                  <MapPin className="w-5 h-5 text-gold-400" />
                </div>
                <h4 className="font-serif text-base font-bold text-white">The Grand Paramount</h4>
                <p className="text-[11px] text-ivory-300">Central Park South Prestige District</p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[10px] text-ivory-400 border-t border-navy-800 pt-2 relative z-10">
                <div>
                  <span className="block font-semibold text-ivory-200">JFK Airport</span>
                  <span>45 mins</span>
                </div>
                <div>
                  <span className="block font-semibold text-ivory-200">LaGuardia</span>
                  <span>30 mins</span>
                </div>
                <div>
                  <span className="block font-semibold text-ivory-200">Grand Central</span>
                  <span>8 mins</span>
                </div>
              </div>
            </div>

            <div className="text-center pt-2">
              <Link href="/booking">
                <Button variant="primary" size="sm" className="w-full bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold">
                  Book a Suite Online
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
