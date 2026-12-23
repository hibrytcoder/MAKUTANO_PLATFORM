'use client';

import Image from 'next/image';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@teispace/next-themes';
import { useRouter } from 'next/navigation';
import { PromoAdCard as PromoCard } from '@/components/layout/MegaMenuAdvertisement';
import CartPopup from '@/components/cart/CartPopup';
import { useCart } from '@/components/cart/CartProvider';
import {
  getAuthUser,
  getAccessToken,
  clearAuth,
  apiRequest,
  type AuthUser,
} from '@/src/lib/api';
import MessageNavButton from '@/components/messages/MessageNavButton';


import {
  Building2,
  Bell,
  Sun,
  Moon,
  Flag,
  Languages,
  ChevronDown,
  ReceiptText,
  UserCircle,
  UserRound,
  Menu,
  Upload,
  Store,
  X,
  ArrowRight,
  ShoppingCart,
  LogOut,
} from 'lucide-react';

// ============================================
// TYPES
// ============================================

type MenuKey =
  | 'categories'
  | 'suppliers'
  | 'trusted'
  | 'how'
  | 'help'
  | 'sell';

type MenuItem = {
  title: string;
  description: string;
  href: string;
};

type MenuGroup = {
  heading: string;
  items: MenuItem[];
};

type MenuPromo = {
  badgeText: string;
  headline: string;
  subcopy: string;
  highlightLabel: string;
  highlightValue: string;
  ctaLabel: string;
  href: string;
};

type BuyerInvoice = {
  id: string;
  invoice_number: string;
  total_payable_tzs: number;
  status: string;
  issued_at: string;
  delivery_site?: string;
};

type BuyerInvoiceResponse = {
  success: boolean;
  data: BuyerInvoice[];
};

type BuyerNotification = {
  id: string;
  order_id: string | null;
  type: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

type BuyerNotificationResponse = {
  success: boolean;
  data: BuyerNotification[];
};

type BuyerUnreadCountResponse = {
  success: boolean;
  data: { unread_count: number };
};

// ============================================
// MEGA MENU DATA
// ============================================

const megaMenus: Record<
  MenuKey,
  {
    title: string;
    subtitle: string;
    groups: MenuGroup[];
    promo?: MenuPromo;
  }
> = {
  categories: {
    title: 'Explore Construction Materials',
    subtitle:
      'Discover building materials and supplies for every construction project.',

    groups: [
      {
        heading: 'Structural Materials',
        items: [
          {
            title: 'Cement & Concrete',
            description: 'Cement and concrete products',
            href: '/products',
          },
          {
            title: 'Steel & Reinforcement',
            description: 'Steel bars and reinforcement',
            href: '/products',
          },
          {
            title: 'Bricks & Blocks',
            description: 'Building blocks and bricks',
            href: '/products',
          },
          {
            title: 'Roofing Materials',
            description: 'Roofing sheets and accessories',
            href: '/products',
          },
        ],
      },

      {
        heading: 'Finishing Materials',
        items: [
          {
            title: 'Tiles & Flooring',
            description: 'Floor and wall finishing',
            href: '/products',
          },
          {
            title: 'Paints & Coatings',
            description: 'Interior and exterior paints',
            href: '/products',
          },
          {
            title: 'Doors & Windows',
            description: 'Doors, windows and fittings',
            href: '/products',
          },
          {
            title: 'Electrical Supplies',
            description: 'Electrical construction supplies',
            href: '/products',
          },
        ],
      },

      {
        heading: 'Building Equipment',
        items: [
          {
            title: 'Tools & Equipment',
            description: 'Construction tools and equipment',
            href: '/products',
          },
          {
            title: 'Plumbing Supplies',
            description: 'Pipes and plumbing materials',
            href: '/products',
          },
          {
            title: 'Safety Equipment',
            description: 'Personal protective equipment',
            href: '/products',
          },
          {
            title: 'Hardware',
            description: 'General building hardware',
            href: '/products',
          },
        ],
      },
    ],
  },

  suppliers: {
    title: 'Find Building Suppliers',
    subtitle:
      'Connect with businesses supplying construction materials across Tanzania.',

    groups: [
      {
        heading: 'Discover Suppliers',
        items: [
          {
            title: 'All Suppliers',
            description: 'Explore available suppliers',
            href: '/suppliers',
          },
          {
            title: 'Wholesale Suppliers',
            description: 'Bulk material suppliers',
            href: '/suppliers',
          },
          {
            title: 'Local Suppliers',
            description: 'Find suppliers near your project',
            href: '/suppliers',
          },
        ],
      },

      {
        heading: 'Buying Options',
        items: [
          {
            title: 'Browse Products',
            description: 'Explore available products',
            href: '/products',
          },
          {
            title: 'Compare Suppliers',
            description: 'Compare available businesses',
            href: '/suppliers',
          },
          {
            title: 'Request a Quotation',
            description: 'Submit your material requirements',
            href: '/rfq',
          },
        ],
      },
    ],

    promo: {
      badgeText: 'FEATURED DEPOT',
      headline: 'Bulk Cement 42.5N & Steel Rebar Direct Dispatch',
      subcopy: 'Request instant TZS proforma quotes from verified Dar es Salaam depots.',
      highlightLabel: 'B2B BULK TIER',
      highlightValue: 'TZS 16,800 / BAG',
      ctaLabel: 'Request Quote',
      href: '/rfq',
    },
  },

  trusted: {
    title: 'Trusted Suppliers',
    subtitle:
      'Discover businesses with verified identities and trusted marketplace profiles.',

    groups: [
      {
        heading: 'Verification',
        items: [
          {
            title: 'Verified Businesses',
            description: 'Explore verified suppliers',
            href: '/suppliers',
          },
          {
            title: 'Supplier Profiles',
            description: 'View business information',
            href: '/suppliers',
          },
        ],
      },

      {
        heading: 'Buyer Protection',
        items: [
          {
            title: 'Secure Transactions',
            description: 'Learn about transaction protection',
            href: '/how-it-works',
          },
          {
            title: 'Order Tracking',
            description: 'Follow your order progress',
            href: '/buyer/orders',
          },
        ],
      },
    ],

    promo: {
      badgeText: 'ESCROW PROTECTED',
      headline: '100% Payment Hold Until Site Proof of Delivery',
      subcopy: 'TIN & BRELA vetted suppliers paid only after you sign off on delivery.',
      highlightLabel: 'BUYER PROTECTION',
      highlightValue: '0% DISPUTE LOSS',
      ctaLabel: 'Explore Verified',
      href: '/suppliers',
    },
  },

  how: {
    title: 'How Makutanoni Works',
    subtitle:
      'Understand how buyers, suppliers and transport providers work together.',

    groups: [
      {
        heading: 'For Buyers',
        items: [
          {
            title: 'Find Materials',
            description: 'Discover construction materials',
            href: '/products',
          },
          {
            title: 'Place Orders',
            description: 'Purchase materials from suppliers',
            href: '/how-it-works',
          },
          {
            title: 'Track Orders',
            description: 'Follow your purchases',
            href: '/buyer/orders',
          },
        ],
      },

      {
        heading: 'For Businesses',
        items: [
          {
            title: 'Become a Supplier',
            description: 'Start selling on Makutanoni',
            href: '/seller/register',
          },
          {
            title: 'Transport Services',
            description: 'Deliver construction materials',
            href: '/transport',
          },
          {
            title: 'Business Dashboard',
            description: 'Manage your business',
            href: '/seller/dashboard',
          },
        ],
      },
    ],

    promo: {
      badgeText: 'FAST CORRIDORS',
      headline: 'Book 15TÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“30T Flatbeds & Tippers With Your Order',
      subcopy: 'Combined material + haulage proforma from Dar to Dodoma, Arusha & Mwanza.',
      highlightLabel: 'FLEET DISPATCH',
      highlightValue: '24ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“48 HRS TRANSIT',
      ctaLabel: 'Book Transport',
      href: '/transport',
    },
  },

  help: {
    title: 'How Can We Help?',
    subtitle:
      'Find assistance with your marketplace activities.',

    groups: [
      {
        heading: 'Customer Support',
        items: [
          {
            title: 'Help Center',
            description: 'Get help using Makutanoni',
            href: '/help',
          },
          {
            title: 'Contact Support',
            description: 'Get assistance from our team',
            href: '/help',
          },
          {
            title: 'Frequently Asked Questions',
            description: 'Find answers to common questions',
            href: '/help',
          },
        ],
      },

      {
        heading: 'Orders & Payments',
        items: [
          {
            title: 'Order Assistance',
            description: 'Get help with your orders',
            href: '/buyer/orders',
          },
          {
            title: 'Payments',
            description: 'Understand payment processes',
            href: '/help',
          },
          {
            title: 'Delivery Assistance',
            description: 'Get help with deliveries',
            href: '/transport',
          },
        ],
      },
    ],

    promo: {
      badgeText: 'DISPATCH DESK',
      headline: 'Need Proforma or Escrow Settlement Support?',
      subcopy: 'Our Dar es Salaam ops team assists with M-Pesa, Tigo Pesa & CRDB transfers.',
      highlightLabel: 'RESPONSE TIME',
      highlightValue: 'UNDER 15 MINS',
      ctaLabel: 'Contact Desk',
      href: '/help',
    },
  },

  sell: {
    title: 'Grow Your Business With Makutanoni',
    subtitle:
      'Reach construction buyers and provide transport services through one marketplace.',

    groups: [
      {
        heading: 'For Suppliers',
        items: [
          {
            title: 'Register as a Supplier',
            description: 'Create your business account',
            href: '/seller/register',
          },
          {
            title: 'Manage Products',
            description: 'Manage your product listings',
            href: '/seller/dashboard',
          },
          {
            title: 'Manage Orders',
            description: 'Handle incoming orders',
            href: '/seller/orders',
          },
        ],
      },

      {
        heading: 'For Transport Providers',
        items: [
          {
            title: 'Join as a Transporter',
            description: 'Provide delivery services',
            href: '/seller/register',
          },
          {
            title: 'Transport Services',
            description: 'Explore delivery opportunities',
            href: '/transport',
          },
        ],
      },
    ],

    promo: {
      badgeText: 'PARTNER ONBOARDING',
      headline: 'List Depot Stock or Register Your Fleet Today',
      subcopy: 'Zero listing fees and guaranteed split-escrow payouts on confirmed POD.',
      highlightLabel: 'SETTLEMENT SPEED',
      highlightValue: 'SAME-DAY PAYOUT',
      ctaLabel: 'Register Now',
      href: '/seller/register',
    },
  },
};

// ============================================
// NAVIGATION ITEMS
// ============================================

const navItems: {
  key: MenuKey;
  label: string;
}[] = [
  { key: 'categories', label: 'All Categories' },
  { key: 'suppliers', label: 'Building Suppliers' },
  { key: 'trusted', label: 'Trusted Suppliers' },
  { key: 'how', label: 'How It Works' },
  { key: 'help', label: 'Help Center' },
  
];

// ============================================
// MARKETPLACE HEADER
// ============================================

export function MarketplaceHeader() {
  const headerRef = useRef<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const updateHeight = () => {
      setHeaderHeight(header.getBoundingClientRect().height);
    };

    updateHeight();

    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);

    return () => observer.disconnect();
  }, []);
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const { items: cartItems, updateQuantity, removeFromCart } = useCart();

  const [mounted, setMounted] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [language, setLanguage] = useState('English');
  const [currency, setCurrency] = useState('TZS');

  const [languageOpen, setLanguageOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<MenuKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [buyerInvoices, setBuyerInvoices] = useState<BuyerInvoice[]>([]);
  const [isInvoiceMenuOpen, setIsInvoiceMenuOpen] = useState(false);

  const [buyerNotifications, setBuyerNotifications] = useState<BuyerNotification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = useState(false);



  useEffect(() => {
    setMounted(true);
    setAuthUser(getAuthUser());

    const syncAuth = () => setAuthUser(getAuthUser());

    window.addEventListener('auth-change', syncAuth);
    window.addEventListener('storage', syncAuth);

    return () => {
      window.removeEventListener('auth-change', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    if (
      !authUser ||
      authUser.role.toLowerCase() !== 'buyer' ||
      !getAccessToken()
    ) {
      setBuyerInvoices([]);
      setIsInvoiceMenuOpen(false);
      return;
    }

    let active = true;

    const loadInvoices = async () => {
      try {
        const response = await apiRequest<BuyerInvoiceResponse>(
          `/proformas/buyer/${authUser.id}`
        );

        if (active) {
          setBuyerInvoices(
            (response.data ?? []).filter(
              (invoice) => invoice.status === 'awaiting_payment'
            )
          );
        }
      } catch (error) {
        console.error('Unable to load buyer invoices:', error);
      }
    };

    loadInvoices();

    const interval = window.setInterval(loadInvoices, 45000);
    window.addEventListener('focus', loadInvoices);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', loadInvoices);
    };
  }, [authUser?.id, authUser?.role]);

  useEffect(() => {
    if (
      !authUser ||
      authUser.role.toLowerCase() !== 'buyer' ||
      !getAccessToken()
    ) {
      setBuyerNotifications([]);
      setUnreadNotificationCount(0);
      setIsNotificationMenuOpen(false);
      return;
    }

    let active = true;

    const loadNotifications = async () => {
      try {
        const [listResult, countResult] = await Promise.all([
          apiRequest<BuyerNotificationResponse>("/notifications?limit=30"),
          apiRequest<BuyerUnreadCountResponse>("/notifications/unread-count"),
        ]);

        if (!active) return;

        setBuyerNotifications(
          Array.isArray(listResult.data) ? listResult.data : []
        );
        setUnreadNotificationCount(
          Number(countResult.data?.unread_count || 0)
        );
      } catch (error) {
        console.error("Unable to load buyer notifications:", error);
      }
    };

    void loadNotifications();

    const interval = window.setInterval(() => {
      void loadNotifications();
    }, 30000);

    window.addEventListener("focus", loadNotifications);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", loadNotifications);
    };
  }, [authUser?.id, authUser?.role]);

  async function openBuyerNotification(notification: BuyerNotification) {
    if (!notification.read_at) {
      try {
        await apiRequest<{ success: boolean; data: null }>(
          `/notifications/${notification.id}/read`,
          { method: "PATCH" }
        );

        setBuyerNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, read_at: new Date().toISOString() }
              : item
          )
        );

        setUnreadNotificationCount((count) => Math.max(0, count - 1));
      } catch (error) {
        console.error("Could not mark notification as read:", error);
      }
    }

    setIsNotificationMenuOpen(false);

    if (notification.order_id) {
      router.push(`/orders/${notification.order_id}`);
    }
  }

  const isDark = mounted && theme === 'dark';

  function toggleMenu(key: MenuKey) {
    setActiveMenu((current) =>
      current === key ? null : key
    );
  }

  function closeMenus() {
    setActiveMenu(null);
    setLanguageOpen(false);
  }

  function handleLogout() {
    clearAuth();
    setAuthUser(null);
    setIsCartOpen(false);
    setMobileOpen(false);
    router.replace('/');
    router.refresh();
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeMenus();
        setMobileOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <>
<header
  ref={headerRef}
  className="
    fixed top-0 left-0 right-0 z-50
    w-full
    border-b border-slate-200
    bg-white/95 backdrop-blur
    dark:border-slate-800
    dark:bg-[#111827]/95
  "
>
      {/* PRIMARY NAVIGATION */}
      <div className="
        mx-auto flex max-w-7xl
        flex-wrap items-center justify-between
        gap-4 px-4 py-3 lg:px-6
      ">
        {/* BRAND */}
        <Link
          href="/"
          onClick={closeMenus}
          className="flex items-center gap-2"
        >


          <Image
            src="/images/makutano-logo.jpg"
            alt="Makutano logo"
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
            priority
          />
          <span className="
            text-xl font-bold tracking-tight
            text-slate-900 dark:text-white
          ">
            Makutanoni
          </span>
        </Link>

        {/* HEADER ACTIONS */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* THEME SWITCH */}
          <div className="
            flex items-center rounded-full
            border border-slate-200
            bg-slate-100 p-1
            dark:border-slate-700
            dark:bg-[#0B1120]
          ">
            <button
              type="button"
              aria-label="Switch to light mode"
              onClick={() => setTheme('light')}
              className={`
                flex h-8 w-8 items-center justify-center
                rounded-full transition
                ${
                  !isDark
                    ? 'bg-white text-amber-500 shadow'
                    : 'text-slate-400 hover:text-white'
                }
              `}
            >
              <Sun size={17} />
            </button>

            <button
              type="button"
              aria-label="Switch to dark mode"
              onClick={() => setTheme('dark')}
              className={`
                flex h-8 w-8 items-center justify-center
                rounded-full transition
                ${
                  isDark
                    ? 'bg-slate-800 text-yellow-400 shadow'
                    : 'text-slate-500 hover:text-slate-900'
                }
              `}
            >
              <Moon size={17} />
            </button>
          </div>

          {/* DELIVERY REGION */}
          <button
            type="button"
            className="
              hidden items-center gap-2
              rounded-lg px-2 py-2 text-sm
              text-slate-700 hover:bg-slate-100
              dark:text-slate-200
              dark:hover:bg-slate-800
              sm:inline-flex
            "
          >
            <Flag size={17} />
            Deliver to: TZ
          </button>

          {/* LANGUAGE AND CURRENCY */}
          
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setLanguageOpen(!languageOpen);
                setActiveMenu(null);
              }}
              aria-expanded={languageOpen}
              className="
                flex items-center gap-2
                rounded-lg px-2 py-2
                text-sm hover:bg-slate-100
                dark:hover:bg-slate-800
              "
            >
              <Languages size={17} />
              <span>{language} - {currency}</span>
              <ChevronDown size={15} />
            </button>

            {languageOpen && (
              <div className="
                absolute right-0 top-full z-[70]
                mt-2 w-64 rounded-xl
                border border-slate-200
                bg-white p-4 shadow-xl
                dark:border-slate-700
                dark:bg-[#111827]
              ">
                <p className="
                  mb-3 text-xs font-semibold
                  text-slate-500 dark:text-slate-400
                ">
                  Language
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {['English', 'Kiswahili'].map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setLanguage(item)}
                      className={`
                        rounded-lg border px-3 py-2 text-sm
                        ${
                          language === item
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                        }
                      `}
                    >
                      {item}
                    </button>
                  ))}
                </div>

                <p className="
                  mb-3 mt-4 text-xs font-semibold
                  text-slate-500 dark:text-slate-400
                ">
                  Currency
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {['TZS', 'USD'].map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCurrency(item)}
                      className={`
                        rounded-lg border px-3 py-2 text-sm
                        ${
                          currency === item
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                        }
                      `}
                    >
                      {item}
                    </button>
                  ))}
                </div>

                {/* SAVE SELECTIONS */}
                <button
                  type="button"
                  onClick={() => {
                    setLanguageOpen(false);
                    setActiveMenu(null);
                  }}
                  className="
                    mt-5 w-full rounded-lg
                    bg-yellow-400 px-4 py-2.5
                    text-sm font-bold text-black
                    shadow-sm transition
                    hover:bg-yellow-500
                    active:scale-[0.98]
                  "
                >
                  Save Selections
                </button>
              </div>
            )}
          </div>
          {/* ROLE-BASED ACCOUNT ACTIONS */}
          {!authUser ? (
            <>
              <Link
                href="/Login"
                className="flex items-center gap-2 text-sm hover:text-blue-600 dark:hover:text-blue-400"
              >
                <UserCircle size={19} className="hidden lg:inline" />
                <span>Sign in</span>
              </Link>

              <Link
                href="/register"
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-sky-700 px-2.5 py-2.5 text-sm text-white transition hover:opacity-90 lg:px-5"
              >
                <UserRound size={17} className="hidden lg:inline" />
                <span>Register</span>
              </Link>
            </>
          ) : (
            <>

              <MessageNavButton />

              {authUser.role.toLowerCase() === 'buyer' && (
                <>
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Notifications"
                      aria-expanded={isNotificationMenuOpen}
                      onClick={() => {
                        setIsNotificationMenuOpen((previous) => !previous);
                        setIsInvoiceMenuOpen(false);
                        setIsCartOpen(false);
                      }}
                      className="relative flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Bell size={19} />
                      {unreadNotificationCount > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                          {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                        </span>
                      )}
                    </button>

                    {isNotificationMenuOpen && (
                      <div className="absolute right-0 top-full z-[70] mt-3 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#111827]">
                        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              Notifications
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Order and delivery updates
                            </p>
                          </div>
                          <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            {unreadNotificationCount} unread
                          </span>
                        </div>

                        {buyerNotifications.length === 0 ? (
                          <div className="px-4 py-8 text-center">
                            <Bell className="mx-auto mb-2 text-slate-400" size={25} />
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                              No notifications yet
                            </p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              Delivery updates will appear here.
                            </p>
                          </div>
                        ) : (
                          <div className="max-h-96 overflow-y-auto">
                            {buyerNotifications.map((notification) => {
                              const applicationAction =
                                notification.type === "supplier_application_approved"
                                  ? { label: "Open Supplier Dashboard", href: "/seller" }
                                  : notification.type === "transporter_application_approved"
                                    ? { label: "Open Transporter Dashboard", href: "/transporter/services" }
                                    : notification.type === "supplier_application_rejected"
                                      ? { label: "Review and Resubmit Application", href: "/application-review?type=supplier" }
                                      : notification.type === "transporter_application_rejected"
                                        ? { label: "Review and Resubmit Application", href: "/application-review?type=transporter" }
                                        : null;

                              return (
                                <div
                                  key={notification.id}
                                  className="border-b border-slate-100 px-4 py-3 dark:border-slate-800"
                                >
                                  <button
                                    type="button"
                                    onClick={() => void openBuyerNotification(notification)}
                                    className="block w-full text-left"
                                  >
                                    <div className="flex items-start gap-2">
                                      {!notification.read_at && (
                                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                          {notification.title}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                          {notification.body}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                          {new Date(notification.created_at).toLocaleString("en-TZ")}
                                        </p>
                                        {notification.order_id && (
                                          <p className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                                            View order tracking →
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  </button>

                                  {applicationAction && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await openBuyerNotification(notification);
                                        router.push(applicationAction.href);
                                      }}
                                      className="ml-4 mt-3 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                                    >
                                      {applicationAction.label}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Incoming invoices"
                      aria-expanded={isInvoiceMenuOpen}
                      onClick={() => {
                        setIsInvoiceMenuOpen((previous) => !previous);
                        setIsCartOpen(false);
                      }}
                      className="relative flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ReceiptText size={19} />
                      
                      {buyerInvoices.length > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                          {buyerInvoices.length > 99 ? '99+' : buyerInvoices.length}
                        </span>
                      )}
                    </button>

                    {isInvoiceMenuOpen && (
                      <div className="absolute right-0 top-full z-[70] mt-3 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#111827]">
                        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              Incoming invoices
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Invoices sent by your suppliers
                            </p>
                          </div>
                          <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            {buyerInvoices.length}
                          </span>
                        </div>

                        {buyerInvoices.length === 0 ? (
                          <div className="px-4 py-8 text-center">
                            <ReceiptText className="mx-auto mb-2 text-slate-400" size={25} />
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                              No incoming invoices
                            </p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              New supplier invoices will appear here.
                            </p>
                          </div>
                        ) : (
                          <div className="max-h-80 overflow-y-auto">
                            {buyerInvoices.map((invoice) => (
                              <Link
                                key={invoice.id}
                                href={`/buyer/invoices/${invoice.id}`}
                                onClick={() => setIsInvoiceMenuOpen(false)}
                                className="block border-b border-slate-100 px-4 py-3 transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {invoice.invoice_number}
                                  </span>
                                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                                    Review invoice
                                  </span>
                                </div>
                                <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">
                                  TZS {Number(invoice.total_payable_tzs).toLocaleString('en-TZ')}
                                </p>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  Sent {new Date(invoice.issued_at).toLocaleDateString()}
                                </p>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsCartOpen((prev) => !prev)}
                      className="relative flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ShoppingCart size={18} />
                      <span className="hidden text-sm lg:inline">My cart</span>
                      {cartItems.length > 0 && (
                        <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] text-white">
                          {cartItems.reduce((total, item) => total + item.quantity, 0)}
                        </span>
                      )}
                    </button>

                    {isCartOpen && (
                      <CartPopup
                        items={cartItems}
                        onClose={() => setIsCartOpen(false)}
                        onUpdateQuantity={updateQuantity}
                        onRemove={removeFromCart}
                      />
                    )}
                  </div>
                </>
              )}

              {authUser.role.toLowerCase() === 'supplier' && (
                <>
                  <Link
                    href="/seller"
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Store size={18} />
                    Seller Dashboard
                  </Link>

                  <Link
                    href="/seller/catalog_upload"
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Upload size={17} />
                    Catalog Upload
                  </Link>
                </>
              )}

              {authUser.role.toLowerCase() === 'transporter' && (
                <Link
                  href="/transport-services"
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Building2 size={18} />
                  Transport Services
                </Link>
              )}

              {authUser.role.toLowerCase() === 'admin' && (
                <Link
                  href="/admin/operations"
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ReceiptText size={18} />
                  Admin Operations
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                title="Logout"
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut size={18} />
                <span className="hidden lg:inline">Logout</span>
              </button>

              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-yellow-400/50 bg-yellow-400/10 px-3 py-2">
                <UserRound size={19} className="shrink-0 text-yellow-500" />
                <span className="hidden max-w-36 truncate text-sm font-bold text-yellow-600 dark:text-yellow-400 lg:inline">
                  {authUser.full_name}
                </span>
              </div>
            </>
          )}

          {/* MOBILE MENU BUTTON */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(!mobileOpen);
              closeMenus();
            }}
            aria-label="Toggle mobile navigation"
            aria-expanded={mobileOpen}
            className="
              flex h-10 w-10 items-center justify-center
              rounded-lg border border-slate-200
              dark:border-slate-700
              lg:hidden
            "
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {/* SECONDARY NAVIGATION */}
      <div
        className="relative border-t border-slate-200 dark:border-slate-800"
      >
        {/* DESKTOP NAVIGATION */}
        <nav className="
          mx-auto hidden max-w-7xl
          items-center justify-between
          gap-4 px-6 lg:flex
        ">
          {authUser?.role.toLowerCase() === 'supplier' ? (
            <div className="flex items-center gap-2 py-2">
              <Link href="/seller" className="rounded-lg px-4 py-2 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                Dashboard
              </Link>
              <Link href="/seller?filter=pending_supplier_review" className="rounded-lg px-4 py-2 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                Incoming Orders
              </Link>
              <Link href="/seller/catalog_upload" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                <Upload size={15} className="inline mr-2" />Catalog Upload
              </Link>
            </div>
          ) : (
          <>
          {/* LEFT NAVIGATION */}
          <div className="flex items-center gap-1">
            {navItems.slice(0, 3).map((item, index) => (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleMenu(item.key)}
                aria-expanded={activeMenu === item.key}
                className={`
                  flex items-center gap-2
                  border-b-2 px-3 py-3
                  text-sm transition
                  ${
                    activeMenu === item.key
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-600 hover:border-blue-500 hover:text-blue-600 dark:text-slate-300'
                  }
                `}
              >
                {index === 0 && <Menu size={16} />}
                {item.label}
                <ChevronDown size={13} />
              </button>
            ))}
          </div>

          {/* RIGHT NAVIGATION */}
          <div className="flex items-center gap-1">
            {navItems.slice(3).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleMenu(item.key)}
                aria-expanded={activeMenu === item.key}
                className={`
                  flex items-center gap-1
                  border-b-2 px-3 py-3
                  text-sm transition
                  ${
                    activeMenu === item.key
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-600 hover:border-blue-500 hover:text-blue-600 dark:text-slate-300'
                  }
                `}
              >
                {item.label}
                <ChevronDown size={13} />
              </button>
            ))}

            {authUser?.role.toLowerCase() === 'supplier' && (
            <Link
              href="/seller/catalog_upload"
              className="mx-auto flex w-fit max-w-full items-center gap-2 overflow-x-auto 
              whitespace-nowrap  text-sm font-bold shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2
               focus-visible:ring-pink-400 focus-visible:ring-offset-2 dark:from-blue-700 dark:via-sky-800 dark:to-indigo-900"
            >
              <Upload size={15} className="shrink-0 text-pink-300" />
              <span className="bg-gradient-to-r from-yellow-300 via-pink-300 to-cyan-200 bg-clip-text text-transparent">
                sell / deliver on platform
              </span>
            </Link>
            )}
          </div>
          </>
          )}
        </nav>

        {/* BACKGROUND BLUR OVERLAY */}
        {activeMenu && (
          <button
            type="button"
            aria-label="Close navigation menu"
            className="
              absolute left-0 right-0 top-full
              bottom-[-100vh] z-[40]
              cursor-default
              bg-slate-950/20
              backdrop-blur-[5px]
              transition-all duration-300
              dark:bg-black/35
            "
            onClick={() => setActiveMenu(null)}
          />
        )}

        {/* MEGA MENU PANEL */}
        {activeMenu && (
          <div
            className="
              absolute left-0 right-0 top-full
              z-[60]
              border-t border-slate-200
              bg-white shadow-xl
              dark:border-slate-700
              dark:bg-[#111827]
              animate-in fade-in slide-in-from-top-2
              duration-200
            "
          >
            <div className="mx-auto max-w-7xl px-6 py-6">
              {/* PANEL HEADER */}
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {megaMenus[activeMenu].title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {megaMenus[activeMenu].subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveMenu(null)}
                  aria-label="Close menu"
                  className="
                    rounded-lg p-2
                    text-slate-500
                    hover:bg-slate-100
                    hover:text-slate-900
                    dark:hover:bg-slate-800
                    dark:hover:text-white
                  "
                >
                  <X size={19} />
                </button>
              </div>

              {/* PANEL CONTENT */}
              <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                {megaMenus[activeMenu].groups.map((group) => (
                  <div key={group.heading}>
                    <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                      {group.heading}
                    </h4>

                    <div className="space-y-1">
                      {group.items.map((item) => (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={closeMenus}
                          className="
                            group flex items-start
                            justify-between gap-3
                            rounded-lg px-3 py-2.5
                            transition
                            hover:bg-blue-50
                            dark:hover:bg-slate-800
                          "
                        >
                          <div>
                            <p className="
                              text-sm font-semibold
                              text-slate-800
                              transition
                              group-hover:text-blue-600
                              dark:text-slate-200
                              dark:group-hover:text-blue-400
                            ">
                              {item.title}
                            </p>

                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {item.description}
                            </p>
                          </div>

                          <ArrowRight
                            size={15}
                            className="
                              mt-1 shrink-0
                              text-slate-400
                              opacity-0 transition
                              group-hover:translate-x-1
                              group-hover:opacity-100
                            "
                          />
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}

                {/* RIGHT-SIDE PROMO CARD (all tabs except categories) */}
                {activeMenu !== 'categories' && megaMenus[activeMenu].promo && (
                  <div onClick={closeMenus}>
                    <PromoCard
                      badgeText={megaMenus[activeMenu].promo.badgeText}
                      headline={megaMenus[activeMenu].promo.headline}
                      subcopy={megaMenus[activeMenu].promo.subcopy}
                      highlightLabel={megaMenus[activeMenu].promo.highlightLabel}
                      highlightValue={megaMenus[activeMenu].promo.highlightValue}
                      ctaLabel={megaMenus[activeMenu].promo.ctaLabel}
                      href={megaMenus[activeMenu].promo.href}
                      variant="compact"
                      className="h-full"
                    />
                  </div>
                )}
              </div>

              {/* PANEL FOOTER */}
              <div className="
                mt-5 flex items-center
                justify-between
                border-t border-slate-200
                pt-4 dark:border-slate-700
              ">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Discover more opportunities with Makutanoni.
                </p>

                <Link
                  href={
                    activeMenu === 'sell'
                      ? '/seller/register'
                      : activeMenu === 'help'
                        ? '/help'
                        : '/products'
                  }
                  onClick={closeMenus}
                  className="
                    flex items-center gap-2
                    text-sm font-semibold
                    text-blue-600
                    hover:text-blue-700
                    dark:text-blue-400
                  "
                >
                  Explore more
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE NAVIGATION */}
      {mobileOpen && (
        <div className="
          border-t border-slate-200
          bg-white px-4 py-3
          dark:border-slate-800
          dark:bg-[#111827]
          lg:hidden
        ">
          {authUser?.role.toLowerCase() === 'supplier' ? (
            <div className="space-y-1">
              <Link href="/seller" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-3 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                Dashboard
              </Link>
              <Link href="/seller?filter=pending_supplier_review" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-3 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                Incoming Orders
              </Link>
              <Link href="/seller/catalog_upload" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-3 text-sm font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800">
                Catalog Upload
              </Link>
            </div>
          ) : (
          <div className="space-y-1">
            {navItems.map((item) => (
              <div key={item.key}>
                <button
                  type="button"
                  onClick={() => toggleMenu(item.key)}
                  className="
                    flex w-full items-center
                    justify-between rounded-lg
                    px-3 py-3 text-sm
                    font-medium
                    hover:bg-slate-100
                    dark:hover:bg-slate-800
                  "
                >
                  {item.label}
                  <ChevronDown
                    size={16}
                    className={`transition-transform ${
                      activeMenu === item.key ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {activeMenu === item.key && (
                  <div className="space-y-3 border-l-2 border-blue-500 py-3 pl-4">
                    <h4 className="text-sm font-bold text-slate-800 dark:text-white">
                      {megaMenus[item.key].title}
                    </h4>

                    {megaMenus[item.key].groups.map((group) => (
                      <div key={group.heading}>
                        <p className="mb-2 text-xs font-bold uppercase text-slate-400">
                          {group.heading}
                        </p>

                        {group.items.map((subItem) => (
                          <Link
                            key={subItem.title}
                            href={subItem.href}
                            onClick={() => {
                              setMobileOpen(false);
                              closeMenus();
                            }}
                            className="
                              block rounded-lg
                              px-2 py-2 text-sm
                              text-slate-600
                              hover:text-blue-600
                              dark:text-slate-300
                            "
                          >
                            {subItem.title}
                          </Link>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          )}
        </div>
      )}
    </header>

    <div
      aria-hidden="true"
      style={{ height: headerHeight }}
    />
    </>
  );
}
