'use client';

import React from 'react';
import { UserCheck, Mail, Phone, ArrowRight, ArrowLeft, FileText, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface GuestInfoData {
  title: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  specialRequests: string;
}

interface Step5GuestInfoProps {
  data: GuestInfoData;
  onChange: (field: keyof GuestInfoData, val: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export const Step5GuestInfo: React.FC<Step5GuestInfoProps> = ({
  data,
  onChange,
  onBack,
  onNext,
}) => {
  const isFormValid =
    data.firstName.trim().length > 0 &&
    data.lastName.trim().length > 0 &&
    data.email.trim().includes('@') &&
    data.phone.trim().length >= 7;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormValid) {
      onNext();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-ivory-300 space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-charcoal-900">
          Step 5: Primary Guest Information
        </h2>
        <p className="text-xs text-charcoal-500 mt-1">
          Please provide the registered guest information for booking confirmation and arrival registry.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
        {/* Title */}
        <div className="space-y-1.5 sm:col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            Title
          </label>
          <select
            value={data.title}
            onChange={(e) => onChange('title', e.target.value)}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
          >
            <option value="Mr.">Mr.</option>
            <option value="Ms.">Ms.</option>
            <option value="Mrs.">Mrs.</option>
            <option value="Dr.">Dr.</option>
            <option value="Prof.">Prof.</option>
          </select>
        </div>

        {/* First Name */}
        <div className="space-y-1.5 sm:col-span-1.5 sm:col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            First Name *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Victoria"
            value={data.firstName}
            onChange={(e) => onChange('firstName', e.target.value)}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
          />
        </div>

        {/* Last Name */}
        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            Last Name *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Hawthorne"
            value={data.lastName}
            onChange={(e) => onChange('lastName', e.target.value)}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Email */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-gold-600" />
            Email Address *
          </label>
          <input
            type="email"
            required
            placeholder="e.g. victoria.h@luxurytravel.com"
            value={data.email}
            onChange={(e) => onChange('email', e.target.value)}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
          />
          <span className="text-[11px] text-charcoal-400">Confirmation dispatch and access code sent here</span>
        </div>

        {/* Phone */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700 flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-gold-600" />
            Mobile Telephone *
          </label>
          <input
            type="tel"
            required
            placeholder="e.g. +1 (555) 789-0123"
            value={data.phone}
            onChange={(e) => onChange('phone', e.target.value)}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
          />
          <span className="text-[11px] text-charcoal-400">For arrival concierge and chauffeur coordination</span>
        </div>
      </div>

      {/* Special Requests */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-700 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-gold-600" />
          Special Requests &amp; Dietary Preferences (Optional)
        </label>
        <textarea
          rows={3}
          placeholder="e.g. High floor preferred, extra hypoallergenic feather pillows, late checkout request..."
          value={data.specialRequests}
          onChange={(e) => onChange('specialRequests', e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-charcoal-300 bg-ivory-50 text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm"
        />
        <span className="text-[11px] text-charcoal-400">Subject to availability upon arrival</span>
      </div>

      <div className="pt-4 flex items-center justify-between">
        <Button variant="ghost" size="md" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Back
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!isFormValid}
          rightIcon={<ArrowRight className="w-4 h-4" />}
          className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold px-6"
        >
          Review Reservation
        </Button>
      </div>
    </form>
  );
};
