
'use client';

import { useMemo, useState, useEffect } from 'react';



import {
  Sun,
  Moon,
  Search,

  Globe,
  ChevronDown,
  UserRound,
  Truck,
  Package,

  RotateCcw,
  MapPin,
  ArrowRight,
  Menu,

  Building2,

} from 'lucide-react';

import { useTheme } from '@teispace/next-themes';
import { Sora } from 'next/font/google';

const sora = Sora({
  subsets: ['latin'],
  display: 'swap',
});

import { MarketplaceHeader } from '@/components/layout/MarketplaceHeader';
import { apiRequest } from '@/src/lib/api';

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

type TransportService = {
  id: string;
  title: string;
  vehicle_type: string;
  capacity_tons: number;
  origin_region: string;
  destination_region: string;
  corridor_label: string;
  estimated_transit: string;
  rate_tzs: number;
  image_url?: string | null;
  description?: string;
  is_available: boolean;
  status: string;
};

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/api\/v1\/?$/, '');

const resolveMediaUrl = (url?: string | null) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
};

const getVehicleCategory = (vehicleType: string) => {
  const value = vehicleType.toLowerCase();

  if (value.includes('van') || value.includes('pickup')) return 'van';
  if (value.includes('box') || value.includes('canter')) return 'box';
  if (value.includes('tipper') || value.includes('dump')) return 'tipper';
  if (value.includes('flatbed') || value.includes('trailer')) return 'flatbed';
  if (value.includes('crane') || value.includes('hiab')) return 'crane';

  return 'other';
};

const vehicleOptions = [
  { value: 'van', label: 'Pickup & Light Vans' },
  { value: 'box', label: 'Box & Canter Trucks' },
  { value: 'tipper', label: 'Tipper & Dump Trucks' },
  { value: 'flatbed', label: 'Flatbed & Semi-Trailers' },
  { value: 'crane', label: 'Crane / Self-Loader Trucks' },
];

const payloadOptions = ['1-5T', '5-15T', '15-30T', '30T+'];

export default function TransportServicesPage() {
 const { resolvedTheme, setTheme } = useTheme();

const [mounted, setMounted] = useState(false);

useEffect(() => {
  setMounted(true);
}, []);

const isDark = mounted && resolvedTheme === 'dark';
  const [locale, setLocale] = useState('English');
  const [currency, setCurrency] = useState('TZS');
  const [localeOpen, setLocaleOpen] = useState(false);

  const [transportServices, setTransportServices] = useState<TransportService[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState('');

  useEffect(() => {
    let active = true;

    const loadTransportServices = async () => {
      try {
        setServicesLoading(true);
        setServicesError('');

        const response = await apiRequest<ApiEnvelope<TransportService[]>>(
          '/transport-services/available'
        );

        if (active) {
          setTransportServices(
            response.success && Array.isArray(response.data)
              ? response.data
              : []
          );
        }
      } catch (error) {
        if (active) {
          setServicesError(
            error instanceof Error
              ? error.message
              : 'Unable to load transport services.'
          );
        }
      } finally {
        if (active) setServicesLoading(false);
      }
    };

    loadTransportServices();

    return () => {
      active = false;
    };
  }, []);


  const [pickup, setPickup] = useState('All Regions');
  const [dropoff, setDropoff] = useState('All Regions');
  const [appliedPickup, setAppliedPickup] = useState('All Regions');
  const [appliedDropoff, setAppliedDropoff] = useState('All Regions');

  const [vehicleTypes, setVehicleTypes] = useState<string[]>([]);

  const [payloads, setPayloads] = useState<string[]>([]);

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('best');
  const [applied, setApplied] = useState(false);


  const theme = isDark
    ? {
        page: 'bg-[#0B1120] text-slate-50',
        panel: 'bg-[#111827] border-slate-800',
        panelAlt: 'bg-[#1F2937]',
        heading: 'text-white',
        body: 'text-slate-300',
        muted: 'text-slate-400',
        border: 'border-slate-800',
        input:
          'bg-[#111827] border-slate-700 text-slate-100 placeholder:text-slate-400',
        soft: 'bg-[#0F172A]',
        button: 'bg-blue-600 text-white hover:bg-blue-500',
        secondary:
          'border-slate-700 bg-[#111827] text-slate-100 hover:bg-slate-800',
        chip: 'bg-blue-950 text-blue-300',
      }
    : {
        page: 'bg-[#F8FAFC] text-[#0F172A]',
        panel: 'bg-white border-[#E2E8F0]',
        panelAlt: 'bg-[#F1F5F9]',
        heading: 'text-[#0F172A]',
        body: 'text-[#475569]',
        muted: 'text-[#64748B]',
        border: 'border-[#E2E8F0]',
        input:
          'bg-white border-[#D1D5DB] text-[#0F172A] placeholder:text-[#64748B]',
        soft: 'bg-[#F8FAFC]',
        button: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
        secondary:
          'border-[#D1D5DB] bg-white text-[#0F172A] hover:bg-[#F1F5F9]',
        chip: 'bg-blue-50 text-blue-700',
      };

  const field = `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${theme.input}`;

  const originRegions = useMemo(
    () => [...new Set(transportServices.map((service) => service.origin_region.trim()).filter(Boolean))].sort(),
    [transportServices]
  );

  const destinationRegions = useMemo(
    () => [...new Set(transportServices.map((service) => service.destination_region.trim()).filter(Boolean))].sort(),
    [transportServices]
  );

  const filteredFleets = useMemo(() => {
    let result = [...transportServices];

    const query = search.trim().toLowerCase();

    if (query) {
      result = result.filter((service) =>
        [service.title, service.vehicle_type, service.corridor_label, service.origin_region, service.destination_region]
          .join(" ")
          .toLowerCase()
          .includes(query)
      );
    }

    if (applied) {
      const normalizedPickup = appliedPickup.trim().toLowerCase();
      const normalizedDropoff = appliedDropoff.trim().toLowerCase();

      if (normalizedPickup !== 'all regions') {
        result = result.filter(
          (service) => service.origin_region.trim().toLowerCase() === normalizedPickup
        );
      }

      if (normalizedDropoff !== 'all regions') {
        result = result.filter(
          (service) => service.destination_region.trim().toLowerCase() === normalizedDropoff
        );
      }
    }

    if (vehicleTypes.length > 0) {
      result = result.filter((service) =>
        vehicleTypes.includes(getVehicleCategory(service.vehicle_type))
      );
    }

    if (payloads.length > 0) {
      const ranges: Record<string, [number, number]> = {
        '1-5T': [1, 5],
        '5-15T': [5, 15],
        '15-30T': [15, 30],
        '30T+': [30, Number.POSITIVE_INFINITY],
      };

      result = result.filter((service) =>
        payloads.some((payload) => {
          const range = ranges[payload];
          return range &&
            service.capacity_tons >= range[0] &&
            service.capacity_tons <= range[1];
        })
      );
    }

    if (sort === 'rate') {
      result.sort((a, b) => a.rate_tzs - b.rate_tzs);
    }

    if (sort === 'payload') {
      result.sort((a, b) => b.capacity_tons - a.capacity_tons);
    }

    return result;
  }, [transportServices, search, vehicleTypes, payloads, sort, applied, appliedPickup, appliedDropoff]);

  const toggleVehicle = (value: string) => {
    setVehicleTypes((previous) =>
      previous.includes(value)
        ? previous.filter((item) => item !== value)
        : [...previous, value],
    );
  };

  const togglePayload = (value: string) => {
    setPayloads((previous) =>
      previous.includes(value)
        ? previous.filter((item) => item !== value)
        : [...previous, value],
    );
  };

  const resetFilters = () => {
    setPickup('All Regions');
    setDropoff('All Regions');
    setAppliedPickup('All Regions');
    setAppliedDropoff('All Regions');
    setVehicleTypes([]);
    setPayloads([]);
    setSearch('');
    setApplied(false);
  };

  const scrollToFleet = () => {
    document
      .getElementById('fleet-grid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
return (
    <div
      className={`${sora.className} min-h-screen font-sans antialiased transition-colors 
      duration-200 ${
        theme.page
      } ${
        isDark
          ? 'bg-gradient-to-br from-slate-950 via-[#0B1120] to-slate-900'
          : 'bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20'
      }`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-24 -left-20 h-96 w-96 scale-150 rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl ${
          isDark ? 'opacity-10' : 'opacity-100'
        }`}
      />

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-12 right-0 h-96 w-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl ${
          isDark ? 'opacity-10' : 'opacity-100'
        }`}
      />

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-1/3 h-96 w-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl ${
          isDark ? 'opacity-10' : 'opacity-100'
        }`}
      />

      <MarketplaceHeader />

      <div className="h-12" />



      {/* Hero */}
      <section
        className={`border-b px-4 py-14 ${theme.border}`}
        style={{
          backgroundColor: isDark ? '#111827' : '#F8FAFC',
          backgroundImage: isDark
            ? 'linear-gradient(to right,rgba(51,65,85,.22) 1px,transparent 1px),linear-gradient(to bottom,rgba(51,65,85,.22) 1px,transparent 1px)'
            : 'linear-gradient(to right,rgba(203,213,225,.28) 1px,transparent 1px),linear-gradient(to bottom,rgba(203,213,225,.28) 1px,transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      >
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 text-center">
          <h1 className={`text-3xl font-bold leading-tight tracking-tight md:text-5xl ${theme.heading}`}>
            Find available trucks.{' '}
            <span className="text-blue-600">
              Compare transport options.
            </span>{' '}
            Across Tanzania.
          </h1>

          <p className={`max-w-3xl text-sm leading-6 md:text-base ${theme.body}`}>
            Explore available tippers, flatbeds, box trucks,
            and cargo vans across Tanzania. Compare their capacities,
            routes, and listed rates.
          </p>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              scrollToFleet();
            }}
            className={`mt-3 flex w-full max-w-3xl flex-col gap-3 rounded-xl border p-3 
               sm:flex-row sm:items-center ${theme.panel}`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 px-2">
                <Search size={18} className={theme.muted} />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="What are you transporting? (e.g. 20 tons cement, Dar to Dodoma)"
                  className={`w-full border-0 bg-transparent py-2 text-sm outline-none ${theme.heading}`}
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-yellow-300 to-amber-500 px-6 py-3 text-sm font-bold text-black"
            >
              <Search size={17} />
              Find Trucks
            </button>
          </form>
        </div>
      </section>

      {/* Main workspace */}
      <main className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
        <div className="flex flex-col items-start gap-6 lg:flex-row">
          {/* Sidebar filters */}
          <aside className={`flex w-full shrink-0 flex-col gap-5 rounded-xl border p-4 lg:sticky lg:top-28 lg:w-[280px] ${theme.panel}`}>
            <div className={`flex items-center justify-between border-b pb-3 ${theme.border}`}>
              <h2 className={`text-sm font-semibold ${theme.heading}`}>
                Filter Fleet &amp; Routes
              </h2>

              <button
                onClick={resetFilters}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Reset all
              </button>
            </div>

            <div>
              <p className={`text-xs font-semibold ${theme.heading}`}>
                Find Transport
              </p>
              <p className={`mt-1 text-xs ${theme.body}`}>
                Browse available trucks and compare transport services.
              </p>
            </div>

            <div className="space-y-3">
              <p className={`text-xs font-semibold ${theme.heading}`}>
                Origin &amp; Destination Corridor
              </p>

              <label className={`block text-xs ${theme.body}`}>
                Pickup Region
                <select
                  value={pickup}
                  onChange={(event) => setPickup(event.target.value)}
                  className={`${field} mt-1`}
                >
                  {['All Regions', ...originRegions].map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>

              <label className={`block text-xs ${theme.body}`}>
                Drop-off Region
                <select
                  value={dropoff}
                  onChange={(event) => setDropoff(event.target.value)}
                  className={`${field} mt-1`}
                >
                  {['All Regions', ...destinationRegions].map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <p className={`mb-3 text-xs font-semibold ${theme.heading}`}>
                Vehicle &amp; Body Type
              </p>

              <div className="space-y-3">
                {vehicleOptions.map((item) => (
                  <label
                    key={item.value}
                    className={`flex cursor-pointer items-start gap-2 text-xs ${theme.body}`}
                  >
                    <input
                      type="checkbox"
                      checked={vehicleTypes.includes(item.value)}
                      onChange={() => toggleVehicle(item.value)}
                      className="mt-0.5 rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className={`mb-2 text-xs font-semibold ${theme.heading}`}>
                Payload Capacity Range
              </p>

              <div className="grid grid-cols-4 gap-1">
                {payloadOptions.map((item) => (
                  <button
                    key={item}
                    onClick={() => togglePayload(item)}
                    className={`rounded-lg border px-1 py-2 text-[11px] font-semibold ${
                      payloads.includes(item)
                        ? isDark
                          ? 'border-blue-500 bg-blue-950 text-blue-300'
                          : 'border-blue-600 bg-blue-50 text-blue-700'
                        : `${theme.border} ${theme.soft} ${theme.body}`
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className={`flex flex-col gap-2 border-t pt-4 ${theme.border}`}>
              <button
                onClick={() => {
                  setAppliedPickup(pickup);
                  setAppliedDropoff(dropoff);
                  setApplied(true);
                  scrollToFleet();
                }}
                className={`w-full rounded-lg px-4 py-3 text-sm font-semibold ${theme.button}`}
              >
                Apply Filters
              </button>
            </div>
          </aside>

          {/* Fleet results */}
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${theme.panel}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={theme.body}>
                  {filteredFleets.length} available transport services
                </span>

                {applied && appliedPickup !== 'All Regions' && (
                  <span className={`rounded-full px-3 py-1 ${theme.chip}`}>
                    From: {appliedPickup}
                  </span>
                )}

                {applied && appliedDropoff !== 'All Regions' && (
                  <span className={`rounded-full px-3 py-1 ${theme.chip}`}>
                    To: {appliedDropoff}
                  </span>
                )}
              </div>

              <label className={`flex items-center gap-2 text-xs ${theme.muted}`}>
                Sort by:

                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  className={`rounded-lg border px-2 py-2 ${theme.input}`}
                >
                  <option value="best">Best Match</option>
                  <option value="rate">Lowest Listed Rate</option>
                  <option value="payload">Highest Payload</option>
                  <option value="rating">Top Rated</option>
                </select>
              </label>
            </div>

            {/* Vehicle categories */}
            <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {vehicleOptions
                .filter((item) =>
                  transportServices.some(
                    (service) => getVehicleCategory(service.vehicle_type) === item.value
                  )
                )
                .map((item) => {
                  const Icon = item.value === 'box' ? Package : Truck;
                  const count = transportServices.filter(
                    (service) => getVehicleCategory(service.vehicle_type) === item.value
                  ).length;

                  return (
                    <button
                      key={item.value}
                      onClick={() => {
                        setVehicleTypes([item.value]);
                        scrollToFleet();
                      }}
                      className={`flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors hover:border-blue-500 ${theme.panel}`}
                    >
                      <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${theme.chip}`}>
                        <Icon size={20} />
                      </span>

                      <span className={`text-xs font-semibold ${theme.heading}`}>
                        {item.label}
                      </span>

                      <span className={`text-xs ${theme.muted}`}>
                        {count} available services
                      </span>
                    </button>
                  );
                })}
            </section>
            {/* Live transport services */}
            <section
              id="fleet-grid"
              className="grid scroll-mt-28 grid-cols-1 gap-4 md:grid-cols-2"
            >
              {servicesLoading && (
                <div className={`col-span-full rounded-xl border p-8 text-center text-sm ${theme.panel} ${theme.body}`}>
                  Loading available transport services...
                </div>
              )}

              {!servicesLoading && servicesError && (
                <div className="col-span-full rounded-xl border border-red-300 p-8 text-center text-sm text-red-600">
                  {servicesError}
                </div>
              )}

              {!servicesLoading && !servicesError && filteredFleets.map((service) => (
                <article
                  key={service.id}
                  className={`flex h-full flex-col gap-4 rounded-xl border p-5 transition-colors hover:border-blue-500 ${theme.panel}`}
                >
                  {service.image_url ? (
                    <img
                      src={resolveMediaUrl(service.image_url)}
                      alt={service.title}
                      className="h-48 w-full rounded-lg object-cover"
                    />
                  ) : (
                    <div className={`flex h-48 w-full items-center justify-center rounded-lg ${theme.soft}`}>
                      <Truck size={48} className={theme.muted} />
                    </div>
                  )}

                  <div className="flex flex-col gap-3">
                    <h3 className={`text-base font-semibold ${theme.heading}`}>
                      {service.title}
                    </h3>

                    <p className={`text-sm ${theme.body}`}>
                      {service.vehicle_type} Â· Capacity: {service.capacity_tons} tonnes
                    </p>

                    <div className={`flex items-center gap-2 rounded-lg px-3 py-3 text-xs ${theme.soft} ${theme.body}`}>
                      <MapPin size={15} className="shrink-0 text-blue-500" />
                      {service.corridor_label || `${service.origin_region} â†’ ${service.destination_region}`}
                    </div>

                    <div className={`flex flex-wrap justify-between gap-2 text-xs ${theme.body}`}>
                      <span>Transit: {service.estimated_transit || 'Not specified'}</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Available
                      </span>
                    </div>

                    {service.description && (
                      <p className={`text-sm ${theme.body}`}>
                        {service.description}
                      </p>
                    )}

                    <div className={`border-t pt-3 ${theme.border}`}>
                      <span className={`text-sm font-semibold ${theme.heading}`}>
                        {service.rate_tzs > 0
                          ? `Listed rate: TZS ${service.rate_tzs.toLocaleString()}`
                          : 'Rate not specified'}
                      </span>
                    </div>
                  </div>

                  <a
                    href="/Login"
                    className={`mt-auto block rounded-lg px-3 py-3 text-center text-xs font-semibold ${theme.button}`}
                  >
                    Sign in to continue
                  </a>
                </article>
              ))}

              {!servicesLoading && !servicesError && filteredFleets.length === 0 && (
                <div className={`col-span-full rounded-xl border p-8 text-center text-sm ${theme.panel} ${theme.body}`}>
                  No available transport services match your filters.
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className={`border-t ${theme.panel} ${theme.border}`}>
        <div className="mx-auto max-w-7xl px-4 py-12 lg:px-6">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
            <div className="flex flex-col gap-4">
              <a
                href="/"
                className={`flex items-center gap-2 text-xl font-bold ${theme.heading}`}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <Building2 size={21} />
                </span>
                Makutanoni
              </a>

              <p className={`text-xs leading-5 ${theme.body}`}>
                Connecting contractors, developers, retailers, businesses,
                and households with verified suppliers and transporters â€”
                from quote to proof of delivery.
              </p>
            </div>

            <div>
              <h2 className={`mb-3 text-sm font-semibold ${theme.heading}`}>
                Marketplace
              </h2>

              <ul className={`space-y-2 text-xs ${theme.body}`}>
                <li><a href="/construction-materials">Construction Materials</a></li>
                <li><a href="/building-materials">Building Supplies</a></li>
                <li><a href="/">Steel, Cement &amp; Aggregates</a></li>
                <li><a href="/">Electrical &amp; Plumbing</a></li>
                <li><a href="/">Wholesale &amp; General Goods</a></li>
              </ul>
            </div>

            <div>
              <h2 className={`mb-3 text-sm font-semibold ${theme.heading}`}>
                For Buyers
              </h2>

              <ul className={`space-y-2 text-xs ${theme.body}`}>
                
                <li><a href="/">Browse Trusted Suppliers</a></li>
                <li><a href="#fleet-grid">Browse Available Transport</a></li>
                <li><a href="/">Explore Building Materials</a></li>
                <li><a href="/payment-tracking">Payment Tracking</a></li>
              </ul>
            </div>

            <div>
              <h2 className={`mb-3 text-sm font-semibold ${theme.heading}`}>
                Suppliers &amp; Fleet
              </h2>

              <ul className={`space-y-2 text-xs ${theme.body}`}>
                <li><a href="/register">Become a Verified Supplier</a></li>
                <li><a href="/register">Register as a Transporter</a></li>
                <li><a href="/transporter/services">Transporter Services Dashboard</a></li>
                <li><a href="/register">Account Registration</a></li>
              </ul>
            </div>

            <div>
              <h2 className={`mb-3 text-sm font-semibold ${theme.heading}`}>
                Support &amp; Company
              </h2>

              <ul className={`space-y-2 text-xs ${theme.body}`}>
                <li><a href="/">How It Works</a></li>
                <li><a href="/">Browse Building Materials</a></li>
                <li><a href="/">Contact &amp; Support</a></li>
                <li><a href="/">Terms of Service &amp; Privacy Policy</a></li>
              </ul>
            </div>
          </div>

          <div className={`mt-10 flex flex-col items-center justify-between gap-3 border-t pt-5 text-xs sm:flex-row ${theme.border} ${theme.muted}`}>
            <p>Â© 2026 Makutanoni. All rights reserved.</p>
            <p>Serving Tanzania â€¢ Transport Services Directory</p>
          </div>
        </div>
      </footer>
    </div>
  );
}


