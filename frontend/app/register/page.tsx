
'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Truck, ShoppingCart, Loader2 } from 'lucide-react';
import { MarketplaceHeader } from '@/components/layout/MarketplaceHeader';
import { apiRequest, saveAccessToken, saveAuthUser } from '@/src/lib/api';

type AccountRole = 'buyer' | 'supplier' | 'transporter';

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

type LoginResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string;
    role: string;
  };
};

export default function RegisterPage() {
  const router = useRouter();

  const [role, setRole] = useState<AccountRole>('buyer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showPendingPopup, setShowPendingPopup] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    company_name: '',
    tin_number: '',
    brela_number: '',
    depot_location: '',
    region: '',
    fleet_type: '',
    capacity_tons: '',
    primary_corridors: '',
    vehicle_plate: '',
    settlement_method: 'bank',
    settlement_bank: '',
    settlement_account: '',
    settlement_provider: '',
    settlement_phone: '',
  });

  function updateField(
    field: keyof typeof form,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError('');
    setMessage('');

    if (form.password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    setLoading(true);

    try {
      // 1. Create the user account.
      await apiRequest<ApiResponse<unknown>>('/auth/register', {
        method: 'POST',
        body: {
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password,
        },
      });

      // 2. Log in to obtain the access token.
      const loginResponse =
        await apiRequest<ApiResponse<LoginResponse>>('/auth/login', {
          method: 'POST',
          body: {
            identifier: form.email.trim() || form.phone.trim(),
            password: form.password,
          },
        });

      const accessToken = loginResponse.data.access_token;

      saveAccessToken(accessToken);
saveAuthUser(loginResponse.data.user);

      // 3. Submit the selected business application.
      if (role === 'supplier') {
        await apiRequest<ApiResponse<unknown>>('/suppliers', {
          method: 'POST',
          body: {
            company_name: form.company_name.trim(),
            tin_number: form.tin_number.trim(),
            brela_number: form.brela_number.trim(),
            depot_location: form.depot_location.trim(),
            region: form.region.trim(),
            settlement_method: form.settlement_method,
            settlement_bank: form.settlement_method === 'bank' ? form.settlement_bank.trim() : null,
            settlement_account: form.settlement_method === 'bank' ? form.settlement_account.trim() : null,
            settlement_provider: form.settlement_method === 'mobile_money' ? form.settlement_provider : null,
            settlement_phone: form.settlement_method === 'mobile_money' ? form.settlement_phone.trim() : null,
          },
        });
      }

      if (role === 'transporter') {
        const corridors = form.primary_corridors
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);

        await apiRequest<ApiResponse<unknown>>('/transporters', {
          method: 'POST',
          body: {
            company_name: form.company_name.trim(),
            tin_number: form.tin_number.trim(),
            fleet_type: form.fleet_type.trim(),
            capacity_tons: Number(form.capacity_tons),
            primary_corridors: corridors,
            vehicle_plate: form.vehicle_plate.trim() || null,
            settlement_method: form.settlement_method,
            settlement_bank: form.settlement_method === 'bank' ? form.settlement_bank.trim() : null,
            settlement_account: form.settlement_method === 'bank' ? form.settlement_account.trim() : null,
            settlement_provider: form.settlement_method === 'mobile_money' ? form.settlement_provider : null,
            settlement_phone: form.settlement_method === 'mobile_money' ? form.settlement_phone.trim() : null,
          },
        });
      }

      if (role === 'buyer') {
        setMessage('Your buyer account has been created successfully.');

        // Preserve the existing buyer redirect.
        window.setTimeout(() => {
          router.push('/');
        }, 4000);
      } else {
        setShowPendingPopup(true);
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Registration failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900

    bg-gradient-to-br from-ambient-yellow/20
     via-ambient-blue/15 to-ambient-pink/20
     dark:text-slate-100">


        <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150 
        rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />



      <MarketplaceHeader />
      

      <div className='h-29'/>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">

        <div className="lg:col-span-5 h-full min-h-full flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <img
            src="/images/makutano-partners.png"
            alt="Makutanoni account onboarding"
            className="w-full flex-1 min-h-[260px] object-cover"
          />

          <div className="p-6 space-y-2">
            <h1 className="text-xl font-bold">
              Join Makutanoni Tanzania
            </h1>

            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create a Buyer, Material Supplier, or Freight Transporter account.
              Supplier and transporter applications require administrator approval.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 h-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
        >

          {/* Account type */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'buyer', label: 'Buyer', icon: ShoppingCart },
              { id: 'supplier', label: 'Supplier', icon: Building2 },
              { id: 'transporter', label: 'Transporter', icon: Truck },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id as AccountRole)}
                  className={`p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 ${
                    role === item.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Personal information */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold">Personal Information</h2>

            <input
              required
              value={form.full_name}
              onChange={(e) => updateField('full_name', e.target.value)}
              type="text"
              placeholder="Full Name"
              autoComplete="name"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />

            <input
              required
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              type="email"
              placeholder="Email Address"
              autoComplete="email"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />

            <input
              required
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              type="tel"
              placeholder="+255 7XX XXX XXX"
              autoComplete="tel"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />

            <input
              required
              minLength={8}
              value={form.password}
              onChange={(e) => updateField('password', e.target.value)}
              type="password"
              placeholder="Password (minimum 8 characters)"
              autoComplete="new-password"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>

          {/* Supplier application */}
          {role === 'supplier' && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold">
                Supplier Business Information
              </h2>

              <input
                required
                value={form.company_name}
                onChange={(e) => updateField('company_name', e.target.value)}
                placeholder="Registered Company Name"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                value={form.tin_number}
                onChange={(e) => updateField('tin_number', e.target.value)}
                placeholder="TIN Number"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                value={form.brela_number}
                onChange={(e) => updateField('brela_number', e.target.value)}
                placeholder="BRELA Registration Number"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                value={form.depot_location}
                onChange={(e) => updateField('depot_location', e.target.value)}
                placeholder="Depot Location"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                value={form.region}
                onChange={(e) => updateField('region', e.target.value)}
                placeholder="Region (e.g. Dar es Salaam)"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
          )}

          {/* Transporter application */}
          {role === 'transporter' && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold">
                Transport Business Information
              </h2>

              <input
                required
                value={form.company_name}
                onChange={(e) => updateField('company_name', e.target.value)}
                placeholder="Registered Company Name"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                value={form.tin_number}
                onChange={(e) => updateField('tin_number', e.target.value)}
                placeholder="TIN Number"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                value={form.fleet_type}
                onChange={(e) => updateField('fleet_type', e.target.value)}
                placeholder="Fleet Type (e.g. Heavy Trucks)"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                type="number"
                min="1"
                value={form.capacity_tons}
                onChange={(e) => updateField('capacity_tons', e.target.value)}
                placeholder="Total Capacity (Tons)"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                required
                value={form.primary_corridors}
                onChange={(e) => updateField('primary_corridors', e.target.value)}
                placeholder="Routes separated by commas (Dar es Salaam, Dodoma)"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <input
                value={form.vehicle_plate}
                onChange={(e) => updateField('vehicle_plate', e.target.value)}
                placeholder="Vehicle Registration Number (Optional)"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
          )}

          {/* Settlement details */}
          {(role === 'supplier' || role === 'transporter') && (
            <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <h2 className="text-sm font-bold">Settlement Details</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Provide the account where your approved payments should be sent.
              </p>

              <select
                required
                value={form.settlement_method}
                onChange={(e) => updateField('settlement_method', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="bank">Bank Account</option>
                <option value="mobile_money">Mobile Money</option>
              </select>

              {form.settlement_method === 'bank' ? (
                <>
                  <input
                    required
                    value={form.settlement_bank}
                    onChange={(e) => updateField('settlement_bank', e.target.value)}
                    placeholder="Bank Name"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                  <input
                    required
                    value={form.settlement_account}
                    onChange={(e) => updateField('settlement_account', e.target.value)}
                    placeholder="Bank Account Number"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </>
              ) : (
                <>
                  <select
                    required
                    value={form.settlement_provider}
                    onChange={(e) => updateField('settlement_provider', e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value="">Select Mobile Money Provider</option>
                    <option value="mpesa">M-Pesa</option>
                    <option value="mixx_by_yas">Mixx by Yas</option>
                    <option value="airtel_money">Airtel Money</option>
                    <option value="halopesa">HaloPesa</option>
                    <option value="azampesa">AzamPesa</option>
                  </select>
                  <input
                    required
                    type="tel"
                    value={form.settlement_phone}
                    onChange={(e) => updateField('settlement_phone', e.target.value)}
                    placeholder="Mobile Money Number (07XXXXXXXX or +2557XXXXXXXX)"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </>
              )}
            </div>
          )}
          {/* Settlement details */}
          {(role === 'supplier' || role === 'transporter') && (
            <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <h2 className="text-sm font-bold">Settlement Details</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Provide the account where your approved payments should be sent.
              </p>

              <select
                required
                value={form.settlement_method}
                onChange={(e) => updateField('settlement_method', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="bank">Bank Account</option>
                <option value="mobile_money">Mobile Money</option>
              </select>

              {form.settlement_method === 'bank' ? (
                <>
                  <input required value={form.settlement_bank}
                    onChange={(e) => updateField('settlement_bank', e.target.value)}
                    placeholder="Bank Name"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                  <input required value={form.settlement_account}
                    onChange={(e) => updateField('settlement_account', e.target.value)}
                    placeholder="Bank Account Number"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </>
              ) : (
                <>
                  <select required value={form.settlement_provider}
                    onChange={(e) => updateField('settlement_provider', e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value="">Select Mobile Money Provider</option>
                    <option value="mpesa">M-Pesa</option>
                    <option value="mixx_by_yas">Mixx by Yas</option>
                    <option value="airtel_money">Airtel Money</option>
                    <option value="halopesa">HaloPesa</option>
                    <option value="azampesa">AzamPesa</option>
                  </select>
                  <input required type="tel" value={form.settlement_phone}
                    onChange={(e) => updateField('settlement_phone', e.target.value)}
                    placeholder="07XXXXXXXX or +2557XXXXXXXX"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </>
              )}
            </div>
          )}
          {/* Feedback */}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm dark:bg-red-950/30 dark:text-red-400">
              {error}
            </div>
          )}

          {message && (
            <div className="p-3 rounded-lg bg-green-50 text-green-700 text-sm dark:bg-green-950/30 dark:text-green-400">
              {message}
              <p className="mt-1 text-xs">
                Redirecting to the marketplace...
              </p>
            </div>
          )}

          {showPendingPopup && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="pending-verification-title"
                className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900"
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/40">
                  <Building2 className="h-7 w-7" />
                </div>

                <h2 id="pending-verification-title" className="text-center text-xl font-bold text-slate-900 dark:text-white">
                  Application Pending Verification
                </h2>

                <p className="mt-3 text-center text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Your {role} application has been submitted successfully and is waiting
                  for administrator verification. You will receive an update through
                  your notifications when your application is reviewed.
                </p>

                <button
                  type="button"
                  onClick={() => router.push(`/application-pending?type=${role}`)}
                  className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Continue to Verification Status
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || Boolean(message)}
            className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}

            {loading
              ? 'Creating Account...'
              : `Create ${role.charAt(0).toUpperCase() + role.slice(1)} Account`}
          </button>

          <p className="text-xs text-center text-slate-500">
            Already registered?{' '}
            <Link href="/Login" className="text-blue-600 font-semibold">
              Sign In
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
