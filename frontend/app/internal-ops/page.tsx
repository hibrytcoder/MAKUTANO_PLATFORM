'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@teispace/next-themes';
import { apiRequest, getAccessToken, getAuthUser, clearAuth } from '@/src/lib/api';

type AdminNotificationRecord = {
  id: string;
  type: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

type NavKey = 'overview' | 'verifications' | 'escrow' | 'ads-banners' | 'transport-approvals' | 'audit-logs';
type RangeKey = '7D' | '30D' | '90D';
type EscrowStatus = 'disputed' | 'held' | 'pod_pending' | 'released';
type AdStatus = 'Active' | 'Scheduled' | 'Paused' | 'Expired';
interface TransportListing {
  id: string;
  title: string;
  vehicle_type: string;
  capacity_tons: number;
  origin_region: string;
  destination_region: string;
  corridor_label: string;
  estimated_transit: string;
  rate_tzs: number;
  description?: string;
  submitted_at?: string;
  created_at: string;
}

interface VerificationAccount {
  id: string;
  applicationId: string;
  accountType: 'supplier' | 'transporter';
  name: string;
  roleLabel: string;
  badge: string;
  location: string;
  payoutMethod: string;
  paymentIcon: string;
  inspectionDetails: string;
  approved?: boolean;
}

interface ApprovedAccount {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  account_type: 'supplier' | 'transporter';
  company_name: string;
  tin_number: string;
  location: string;
  region: string;
  fleet_type: string;
  capacity_tons: number | null;
  vehicle_plate: string | null;
  verified_by_name: string;
  verified_at: string | null;
}
interface EscrowRow {
  id: string;
  orderId: string;
  invoiceId: string;
  gross: string;
  ownerFee: string;
  sellerSplit: string;
  fleetSplit: string;
  buyerName: string;
  supplierName: string;
  grossAmountTzs: number;
  platformFeeTzs: number;
  supplierPayoutTzs: number;
  transporterPayoutTzs: number;
  status: EscrowStatus;
  buyerConfirmed: boolean;
  statusLabel: string;
  searchText: string;
  disputeNote?: string;
  receiptMsg?: string;
}

interface AdminEscrowQueueItem {
  id: string;
  order_code: string;
  invoice_number: string | null;
  buyer_name: string;
  buyer_phone: string;
  seller_company: string;
  seller_name: string;
  gross_amount_tzs: number;
  owner_fee_tzs: number;
  seller_payout_tzs: number;
  fleet_payout_tzs: number;
  escrow_status: 'held_in_escrow' | 'disputed' | 'pod_pending' | 'released';
  dispute_reason: string | null;
  buyer_confirmed: boolean;
  payment_rail: string;
  payment_reference: string | null;
  payment_status: string | null;
  payment_amount_tzs: number | null;
  merchant_reference: string | null;
  provider_reference: string | null;
  paid_at: string | null;
  created_at: string;
  released_at: string | null;
}

interface AdCampaign {
  id: string;
  title: string;
  copy: string;
  mediaType: 'Banner Image' | 'Video Ad';
  targetScreen: string;
  mediaUrl: string;
  startDate: string;
  endDate: string;
  ctaLabel: string;
  internalRoute: string;
  impressions: string;
  clicksText: string;
  status: AdStatus;
}

interface AuditLogEntry {
  id: string;
  timestamp: string;
  operator: string;
  action: string;
  target: string;
  isAlert?: boolean;
}

interface ModalState {
  open: boolean;
  title: string;
  body: string;
  primaryText: string;
  settlementBreakdown?: {
    orderReference: string;
    supplierName: string;
    rows: Array<{ label: string; amount: string }>;
    total: string;
  };
}

interface DashboardOverview {
  orders: {
    total: number;
    by_status: Array<{ status: string; count: number }>;
  };
  escrow: {
    held_orders: number;
    held_amount_tzs: number;
    disputed_orders: number;
    by_status: Array<{ status: string; count: number }>;
  };
  payments: {
    by_status: Array<{ status: string; count: number }>;
    successful_count: number;
    successful_amount_tzs: number;
  };
}

interface DashboardActivityPoint {
  date: string;
  gross_escrow_tzs: number;
  platform_fees_tzs: number;
}
const DEFAULT_AD_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrB_8Xoofbx205o0pmJ07PN_9wJZNSrJ52sP3i_n_ujvrgOS2mkHJnIa88XEYkiZDWni_91Z6rwvo-OcTTl8rgzdfOmFgXCuid51fc8rOZVsH3H37GXq59eqTvLPpV4mbwQGcdk50-T4zFrgFbWNt_XWLS_Gu2pUrfH6wCk6SFYCZIKM_y58ezMko0ui36xnVu0H0xwVqvkO-8uTmDDKUWKzeVLpdXLZ5rz4Yit3fzOegkA1lOEbqiG0lwA41to';

const INITIAL_ADS: AdCampaign[] = [
  {
    id: '1',
    title: 'Twiga Cement Bulk Dispatch',
    copy: 'Order 100+ bags direct from Wazo Hill Depot with verified 20T flatbed dispatch.',
    mediaType: 'Banner Image',
    targetScreen: 'Marketplace Home Hero',
    mediaUrl: DEFAULT_AD_IMAGE,
    startDate: '2026-12-10T08:00',
    endDate: '2026-12-24T23:59',
    ctaLabel: 'View Bulk Rates',
    internalRoute: '/orders',
    impressions: '18,420 Impr.',
    clicksText: '1,245 Clicks (6.8%)',
    status: 'Active',
  },
  {
    id: '2',
    title: 'Pwani Heavy Haulage - Dar to Dodoma',
    copy: 'Dedicated 20T & 30T tipper corridor availability with instant escrow protection.',
    mediaType: 'Video Ad',
    targetScreen: 'Orders & Proforma Screen',
    mediaUrl: DEFAULT_AD_IMAGE,
    startDate: '2026-12-12T06:00',
    endDate: '2026-12-31T20:00',
    ctaLabel: 'Book Haulage',
    internalRoute: '/transport',
    impressions: '0 Impr.',
    clicksText: '0 Clicks (0.0%)',
    status: 'Scheduled',
  },
  {
    id: '3',
    title: 'Verified Supplier Proforma Fast-Track',
    copy: 'Issue proforma invoices with automated split-payment escrow routing.',
    mediaType: 'Banner Image',
    targetScreen: 'Seller Dashboard',
    mediaUrl: DEFAULT_AD_IMAGE,
    startDate: '2026-12-01T00:00',
    endDate: '2026-12-15T23:59',
    ctaLabel: 'Open Invoices',
    internalRoute: '/seller/invoices',
    impressions: '9,180 Impr.',
    clicksText: '612 Clicks (6.7%)',
    status: 'Paused',
  },
  {
    id: '4',
    title: 'November Steel Rebar Clearance',
    copy: 'High-tensile deformed bars dispatched from Dar es Salaam & Moshi yards.',
    mediaType: 'Banner Image',
    targetScreen: 'Marketplace Home Hero',
    mediaUrl: DEFAULT_AD_IMAGE,
    startDate: '2026-11-15T08:00',
    endDate: '2026-11-30T23:59',
    ctaLabel: 'Browse Steel',
    internalRoute: '/materials',
    impressions: '34,910 Impr.',
    clicksText: '2,840 Clicks (8.1%)',
    status: 'Expired',
  },
];

const AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'a1',
    timestamp: '2026-12-10 14:28',
    operator: 'System Controller',
    action: 'Scheduled In-Platform Ad Banner',
    target: 'Twiga Cement Bulk Dispatch',
  },
  {
    id: 'a2',
    timestamp: '2026-12-10 13:52',
    operator: 'System Controller',
    action: 'Released Split Escrow Payout',
    target: '#SG-2026-5094 ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ TZS 5,600,000',
  },
  {
    id: 'a3',
    timestamp: '2026-12-10 11:15',
    operator: 'Ops Reviewer #2',
    action: 'Froze Escrow on Shortage Dispute',
    target: '#SG-2026-5115 ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ #PI-2026-0412',
    isAlert: true,
  },
];

function formatWindow(startVal: string, endVal: string): string {
  if (!startVal && !endVal) return 'Unscheduled';
  const fmt = (v: string) => (v ? v.replace('T', ' ') : 'Not set');
  return `${fmt(startVal)} to ${fmt(endVal)}`;
}

function formatShortWindow(startVal: string, endVal: string): string {
  if (!startVal && !endVal) return 'Unscheduled';
  const toLabel = (v: string) => {
    if (!v) return 'Not set';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return v.replace('T', ' ');
    return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  };
  return `${toLabel(startVal)} to ${toLabel(endVal)}, 2026`;
}
export default function AdminOperationsDashboardPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  

  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [tanzaniaNow, setTanzaniaNow] = useState<Date | null>(null);

useEffect(() => {
    const token = getAccessToken();
    const user = getAuthUser();

    if (!token || !user || user.role.toLowerCase() !== 'admin') {
      clearAuth();
      router.replace('/Login');
      return;
    }

    setAdminProfile(user);
    setIsAuthorized(true);
  }, [router]);

  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    const updateTanzaniaTime = () => setTanzaniaNow(new Date());
    updateTanzaniaTime();

    const clockInterval = window.setInterval(updateTanzaniaTime, 1000);
    return () => window.clearInterval(clockInterval);
  }, []);

const darkMode = mounted && resolvedTheme === "dark";

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<NavKey>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [headerSearchQuery, setHeaderSearchQuery] = useState('');
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [savedNotifications, setSavedNotifications] = useState<AdminNotificationRecord[]>([]);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [adminProfile, setAdminProfile] = useState<ReturnType<typeof getAuthUser>>(null);
  const [chartRange, setChartRange] = useState<RangeKey>('30D');
  const [escrowFilter, setEscrowFilter] = useState<'all' | EscrowStatus>('all');

  const [pendingCount, setPendingCount] = useState(0);
  const [verifications, setVerifications] = useState<VerificationAccount[]>([]);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [approvedAccounts, setApprovedAccounts] = useState<ApprovedAccount[]>([]);
  const [isApprovedAccountsOpen, setIsApprovedAccountsOpen] = useState(false);
  const [approvedAccountsLoading, setApprovedAccountsLoading] = useState(false);
  const [approvedAccountsError, setApprovedAccountsError] = useState<string | null>(null);
  const [approvedAccountSearch, setApprovedAccountSearch] = useState('');
  const [approvedAccountType, setApprovedAccountType] = useState<'all' | 'supplier' | 'transporter'>('all');  const [verificationActionId, setVerificationActionId] = useState<string | null>(null);
  const [isPendingApprovalsOpen, setIsPendingApprovalsOpen] = useState(false);
  const [pendingApprovalFilter, setPendingApprovalFilter] = useState<'all' | 'supplier' | 'transporter'>('all');

  const [dashboardOverview, setDashboardOverview] = useState<DashboardOverview | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [activityPoints, setActivityPoints] = useState<DashboardActivityPoint[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [escrowRows, setEscrowRows] = useState<EscrowRow[]>([]);
  const [escrowLoading, setEscrowLoading] = useState(false);
  const [escrowError, setEscrowError] = useState<string | null>(null);
  const [settlementActionId, setSettlementActionId] = useState<string | null>(null);
  const [settlementAuthorizedIds, setSettlementAuthorizedIds] = useState<Set<string>>(() => new Set());
  const [ads, setAds] = useState<AdCampaign[]>(INITIAL_ADS);
  // Transport listing approval state
  const [pendingTransportServices, setPendingTransportServices] = useState<TransportListing[]>([]);
  const [transportLoading, setTransportLoading] = useState(false);
  const [transportError, setTransportError] = useState<string | null>(null);
  const [transportActionId, setTransportActionId] = useState<string | null>(null);
  const [transportRejectReasons, setTransportRejectReasons] = useState<Record<string, string>>({});

  // Ad Form State
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adTitle, setAdTitle] = useState('Twiga Cement Bulk Dispatch');
  const [adCopy, setAdCopy] = useState(
    'Order 100+ bags direct from Wazo Hill Depot with verified 20T flatbed dispatch.'
  );
  const [adMediaType, setAdMediaType] = useState<'Banner Image' | 'Video Ad'>('Banner Image');
  const [adTargetScreen, setAdTargetScreen] = useState('Marketplace Home Hero');
  const [adMediaUrl, setAdMediaUrl] = useState(DEFAULT_AD_IMAGE);
  const [adPreviewSrc, setAdPreviewSrc] = useState(DEFAULT_AD_IMAGE);
  const [adStartDate, setAdStartDate] = useState('2026-12-10T08:00');
  const [adEndDate, setAdEndDate] = useState('2026-12-24T23:59');
  const [adCtaLabel, setAdCtaLabel] = useState('View Bulk Rates');
  const [adInternalRoute, setAdInternalRoute] = useState('/orders');
  const [adStatusValue, setAdStatusValue] = useState<'Active' | 'Paused'>('Active');



  useEffect(() => {
    if (!isAuthorized) return;

    let cancelled = false;

    const loadNotifications = async () => {
      try {
        const response = await apiRequest<{
          success: boolean;
          data: AdminNotificationRecord[];
        }>('/notifications');

        if (!cancelled) {
          setSavedNotifications(response.data ?? []);
          setNotificationError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setNotificationError(
            error instanceof Error ? error.message : 'Unable to load admin notifications.'
          );
        }
      }
    };

    void loadNotifications();
    const interval = window.setInterval(() => void loadNotifications(), 30000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [isAuthorized]);
  // Toast & Modal State
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>({
    open: false,
    title: '',
    body: '',
    primaryText: 'Confirm',
  });

  const calendarParts = tanzaniaNow
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: "Africa/Dar_es_Salaam",
        year: "numeric",
        month: "numeric",
        day: "numeric",
      }).formatToParts(tanzaniaNow)
    : [];

  const calendarYear = Number(calendarParts.find((p) => p.type === "year")?.value ?? 0);
  const calendarMonth = Number(calendarParts.find((p) => p.type === "month")?.value ?? 0);
  const calendarDay = Number(calendarParts.find((p) => p.type === "day")?.value ?? 0);

  const calendarMonthName = tanzaniaNow
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: "Africa/Dar_es_Salaam",
        month: "long",
      }).format(tanzaniaNow)
    : "Loading...";

  const calendarTime = tanzaniaNow
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Dar_es_Salaam",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(tanzaniaNow)
    : "--:--:--";

  const firstCalendarWeekday = calendarMonth
    ? new Date(Date.UTC(calendarYear, calendarMonth - 1, 1)).getUTCDay()
    : 0;

  const calendarDaysInMonth = calendarMonth
    ? new Date(Date.UTC(calendarYear, calendarMonth, 0)).getUTCDate()
    : 0;

  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstCalendarWeekday }, () => null),
    ...Array.from({ length: calendarDaysInMonth }, (_, index) => index + 1),
  ];
  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    window.clearTimeout((window as unknown as { __brToastTimer?: number }).__brToastTimer);
    (window as unknown as { __brToastTimer?: number }).__brToastTimer = window.setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  };

  const loadDashboardOverview = async () => {
    setDashboardLoading(true);
    setDashboardError(null);

    try {
      const response = await apiRequest<{
        success: boolean;
        data: DashboardOverview;
      }>('/admin/dashboard/overview');

      setDashboardOverview(response.data);
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : 'Failed to load dashboard overview.'
      );
    } finally {
      setDashboardLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;
    void loadDashboardOverview();
  }, [isAuthorized]);
  useEffect(() => {
    if (!isAuthorized) return;

    const loadActivity = async () => {
      setActivityLoading(true);
      setActivityError(null);

      try {
        const days = chartRange.replace('D', '');
        const response = await apiRequest<{
          success: boolean;
          data: { days: number; points: DashboardActivityPoint[] };
        }>(`/admin/dashboard/activity?days=${days}`);

        setActivityPoints(response.data.points);
      } catch (error) {
        setActivityError(
          error instanceof Error ? error.message : 'Failed to load payment activity.'
        );
        setActivityPoints([]);
      } finally {
        setActivityLoading(false);
      }
    };

    void loadActivity();
  }, [isAuthorized, chartRange]);

  const loadEscrowQueue = async () => {
    setEscrowLoading(true);
    setEscrowError(null);

    try {
      const response = await apiRequest<{
        success: boolean;
        data: { items: AdminEscrowQueueItem[] };
      }>('/admin/dashboard/escrow');

      const rows = response.data.items.map((item): EscrowRow => {
        const status: EscrowStatus =
          item.escrow_status === 'held_in_escrow'
            ? 'held'
            : item.escrow_status;

        const paymentDetails = [
          `Payment rail: ${item.payment_rail || 'Not recorded'}`,
          `Payment status: ${item.payment_status || 'Not recorded'}`,
          `Payment reference: ${item.payment_reference || 'Not recorded'}`,
          `Merchant reference: ${item.merchant_reference || 'Not recorded'}`,
          `Provider reference: ${item.provider_reference || 'Not recorded'}`,
          `Payment amount: ${item.payment_amount_tzs == null ? 'Not recorded' : formatTZS(item.payment_amount_tzs)}`,
          `Paid at: ${item.paid_at || 'Not recorded'}`,
          `Released at: ${item.released_at || 'Not recorded'}`,
        ].join('\\n');

        return {
          id: item.id,
          orderId: item.order_code,
          invoiceId: item.invoice_number || 'No invoice',
          gross: `Gross: ${formatTZS(item.gross_amount_tzs)}`,
          ownerFee: `Owner Fee: ${formatTZS(item.owner_fee_tzs)}`,
          sellerSplit: `Seller: ${formatTZS(item.seller_payout_tzs)}`,
          fleetSplit: `Fleet: ${formatTZS(item.fleet_payout_tzs)}`,
          buyerName: item.buyer_name || 'Buyer',
          supplierName: item.seller_name || item.seller_company || 'Supplier',
          grossAmountTzs: item.gross_amount_tzs,
          platformFeeTzs: item.owner_fee_tzs,
          supplierPayoutTzs: item.seller_payout_tzs,
          transporterPayoutTzs: item.fleet_payout_tzs,
          status,
          buyerConfirmed: item.buyer_confirmed,
          statusLabel:
            status === 'disputed'
              ? 'Disputed'
              : status === 'held'
                ? 'Held in Escrow'
                : status === 'pod_pending'
                  ? 'POD Submitted - Awaiting Review'
                  : 'Released',
          searchText: [
            item.order_code,
            item.invoice_number,
            item.buyer_name,
            item.buyer_phone,
            item.seller_company,
            item.seller_name,
            item.payment_rail,
            item.payment_reference,
            item.merchant_reference,
            item.provider_reference,
            item.payment_status,
          ].filter(Boolean).join(' '),
          disputeNote: item.dispute_reason || 'No dispute reason was recorded.',
          receiptMsg: paymentDetails,
        };
      });

      setEscrowRows(rows);
    } catch (error) {
      setEscrowRows([]);
      setEscrowError(
        error instanceof Error ? error.message : 'Failed to load escrow records.'
      );
    } finally {
      setEscrowLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;
    void loadEscrowQueue();
  }, [isAuthorized]);

  const authorizeSettlement = async (row: EscrowRow) => {
    if (row.status !== 'pod_pending' || !row.buyerConfirmed) return;
    if (settlementAuthorizedIds.has(row.id)) return;

    const confirmed = window.confirm(
      `Authorize settlement for ${row.orderId}? This creates pending supplier/transporter transfer instructions. It does not confirm that funds have been transferred.`
    );

    if (!confirmed) return;

    setSettlementActionId(row.id);

    try {
      const response = await apiRequest<{
        success: boolean;
        message?: string;
      }>(
        `/admin/dashboard/escrow/${row.id}/authorize-settlement`,
        { method: 'POST' }
      );

      if (!response.success) {
        throw new Error(response.message || 'Settlement authorization failed.');
      }

      setSettlementAuthorizedIds((current) => {
        const updated = new Set(current);
        updated.add(row.id);
        return updated;
      });

      setModal({
        open: true,
        title: 'Settlement Simulation Successful',
        body: '',
        primaryText: 'Close',
        settlementBreakdown: {
          orderReference: row.orderId,
          supplierName: row.supplierName,
          rows: [
            {
              label: 'Supplier payment',
              amount: formatTZS(row.supplierPayoutTzs),
            },
            {
              label: 'Makutano platform fee',
              amount: formatTZS(row.platformFeeTzs),
            },
            ...(row.transporterPayoutTzs > 0
              ? [{
                  label: 'Transporter payment',
                  amount: formatTZS(row.transporterPayoutTzs),
                }]
              : []),
          ],
          total: formatTZS(row.grossAmountTzs),
        },
      });

      triggerToast('Settlement simulation completed.');

      await loadEscrowQueue();
    } catch (error) {
      triggerToast(
        error instanceof Error
          ? error.message
          : 'Failed to authorize settlement.'
      );
    } finally {
      setSettlementActionId(null);
    }
  };
  const getOrderStatusCount = (status: string) =>
    dashboardOverview?.orders?.by_status?.find((item) => item.status === status)?.count ?? 0;

  const getEscrowStatusCount = (status: string) =>
    dashboardOverview?.escrow?.by_status?.find((item) => item.status === status)?.count ?? 0;

  const getOrderPercentage = (count: number) => {
    const total = dashboardOverview?.orders.total ?? 0;
    return total > 0 ? ((count / total) * 100).toFixed(1) : '0.0';
  };

  const formatTZS = (amount: number) =>
    `TZS ${new Intl.NumberFormat('en-TZ').format(amount)}`;
  const activityMax = Math.max(
    1,
    ...activityPoints.flatMap((point) => [
      point.gross_escrow_tzs,
      point.platform_fees_tzs,
    ])
  );

  const activityGrossLine = activityPoints.map((point, index) => {
    const x = 20 + (index / Math.max(activityPoints.length - 1, 1)) * 960;
    const y = 190 - (point.gross_escrow_tzs / activityMax) * 160;
    return `${x},${y}`;
  }).join(' ');

  const activityFeesLine = activityPoints.map((point, index) => {
    const x = 20 + (index / Math.max(activityPoints.length - 1, 1)) * 960;
    const y = 190 - (point.platform_fees_tzs / activityMax) * 160;
    return `${x},${y}`;
  }).join(' ');

  const activityGrossTotal = activityPoints.reduce(
    (total, point) => total + point.gross_escrow_tzs, 0
  );

  const activityFeesTotal = activityPoints.reduce(
    (total, point) => total + point.platform_fees_tzs, 0
  );

  const pendingSupplierCount = verifications.filter(
    (account) => account.accountType === 'supplier'
  ).length;

  const pendingTransporterCount = verifications.filter(
    (account) => account.accountType === 'transporter'
  ).length;
  const filteredPendingVerifications = verifications.filter((account) =>
    pendingApprovalFilter === 'all' ||
    account.accountType === pendingApprovalFilter
  );
  const loadPendingVerifications = async () => {
    setVerificationLoading(true);
    setVerificationError(null);

    try {
      const [supplierResponse, transporterResponse] = await Promise.all([
        apiRequest<{ success: boolean; data: Array<{
          id: string;
          user_id: string;
          company_name: string;
          tin_number: string;
          brela_number: string;
          depot_location: string;
          region: string;
          settlement_method: string | null;
          settlement_bank: string | null;
          settlement_account: string | null;
          settlement_provider: string | null;
          settlement_phone: string | null;
          is_verified: boolean;
        }> }>('/suppliers/admin/applications'),

        apiRequest<{ success: boolean; data: Array<{
          id: string;
          user_id: string;
          company_name: string;
          tin_number: string;
          fleet_type: string;
          capacity_tons: number;
          primary_corridors: string[];
          vehicle_plate: string | null;
          settlement_method: string | null;
          settlement_bank: string | null;
          settlement_account: string | null;
          settlement_provider: string | null;
          settlement_phone: string | null;
          is_verified: boolean;
        }> }>('/transporters/admin/applications'),
      ]);

      const supplierAccounts: VerificationAccount[] = (supplierResponse.data ?? [])
        .filter((item) => !item.is_verified)
        .map((item) => ({
          id: `supplier:${item.id}`,
          applicationId: item.id,
          accountType: 'supplier',
          name: item.company_name,
          roleLabel: 'Supplier ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ Construction Materials',
          badge: 'KYC Pending',
          location: [item.depot_location, item.region].filter(Boolean).join(', ') || 'Location not provided',
          payoutMethod: item.settlement_method === 'mobile_money' ? (item.settlement_provider || 'Mobile money') + ' ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¢ Wallet: ' + (item.settlement_phone || 'Not provided') : item.settlement_method === 'bank' ? 'Bank: ' + (item.settlement_bank || 'Not provided') + ' ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¢ Account: ' + (item.settlement_account || 'Not provided') : 'Settlement details not provided',
          paymentIcon: item.settlement_method === 'mobile_money' ? 'phone_android' : 'account_balance',
          inspectionDetails: [
            `Application type: Supplier`,
            `TIN: ${item.tin_number || 'Not provided'}`,
            `BRELA: ${item.brela_number || 'Not provided'}`,
            `Depot: ${item.depot_location || 'Not provided'}`,
            `Region: ${item.region || 'Not provided'}`,
            `Settlement method: ${item.settlement_method || 'Not provided'}`,
            `Settlement bank: ${item.settlement_bank || 'Not provided'}`,
            `Settlement account: ${item.settlement_account || 'Not provided'}`,
            `Mobile money provider: ${item.settlement_provider || 'Not provided'}`,
            `Mobile money number: ${item.settlement_phone || 'Not provided'}`,
          ].join('\\n'),
        }));

      const transporterAccounts: VerificationAccount[] = (transporterResponse.data ?? [])
        .filter((item) => !item.is_verified)
        .map((item) => ({
          id: `transporter:${item.id}`,
          applicationId: item.id,
          accountType: 'transporter',
          name: item.company_name,
          roleLabel: `Transporter ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ ${item.fleet_type || 'Fleet details pending'} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ ${item.capacity_tons}T`,
          badge: 'Fleet Details Pending',
          location: item.primary_corridors?.length
            ? item.primary_corridors.join(', ')
            : 'Corridors not provided',
          payoutMethod: item.settlement_method === 'mobile_money' ? (item.settlement_provider || 'Mobile money') + ' ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¢ Wallet: ' + (item.settlement_phone || 'Not provided') : item.settlement_method === 'bank' ? 'Bank: ' + (item.settlement_bank || 'Not provided') + ' ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¢ Account: ' + (item.settlement_account || 'Not provided') : 'Settlement details not provided',
          paymentIcon: item.settlement_method === 'mobile_money' ? 'phone_android' : 'account_balance',
          inspectionDetails: [
            `Application type: Transporter`,
            `TIN: ${item.tin_number || 'Not provided'}`,
            `Fleet type: ${item.fleet_type || 'Not provided'}`,
            `Capacity: ${item.capacity_tons} tons`,
            `Primary corridors: ${item.primary_corridors?.join(', ') || 'Not provided'}`,
            `Vehicle plate: ${item.vehicle_plate || 'Not provided'}`,
            `Settlement method: ${item.settlement_method || 'Not provided'}`,
            `Settlement bank: ${item.settlement_bank || 'Not provided'}`,
            `Settlement account: ${item.settlement_account || 'Not provided'}`,
            `Mobile money provider: ${item.settlement_provider || 'Not provided'}`,
            `Mobile money number: ${item.settlement_phone || 'Not provided'}`,
            `Settlement bank: ${item.settlement_bank || 'Not provided'}`,
          ].join('\\n'),
        }));

      const accounts = [...supplierAccounts, ...transporterAccounts];
      setVerifications(accounts);
      setPendingCount(accounts.length);
    } catch (error) {
      setVerificationError(
        error instanceof Error
          ? error.message
          : 'Unable to load pending account applications.'
      );
    } finally {
      setVerificationLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;
    void loadPendingVerifications();
  }, [isAuthorized]);
  const loadApprovedAccounts = async () => {
    setApprovedAccountsLoading(true);
    setApprovedAccountsError(null);

    try {
      const response = await apiRequest<{
        success: boolean;
        data: {
          items: ApprovedAccount[];
          total: number;
        };
      }>('/admin/dashboard/approved-accounts');

      setApprovedAccounts(response.data?.items ?? []);
    } catch (error) {
      setApprovedAccountsError(
        error instanceof Error ? error.message : 'Unable to load approved accounts.'
      );
    } finally {
      setApprovedAccountsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;
    void loadApprovedAccounts();
  }, [isAuthorized]);
  // Keep pending and approved account counts synchronized.
  useEffect(() => {
    if (!isAuthorized) return;

    const refreshAccountCounts = () => {
      void loadPendingVerifications();
      void loadApprovedAccounts();
    };

    const interval = window.setInterval(refreshAccountCounts, 30000);

    return () => window.clearInterval(interval);
  }, [isAuthorized]);

  const loadPendingTransportServices = async () => {
    setTransportLoading(true);
    setTransportError(null);

    try {
      const response = await apiRequest<{ success: boolean; data: TransportListing[] }>(
        '/transport-services/pending'
      );
      setPendingTransportServices(response.data ?? []);
    } catch (error) {
      setTransportError(
        error instanceof Error ? error.message : 'Unable to load pending transport listings.'
      );
    } finally {
      setTransportLoading(false);
    }
  };
  useEffect(() => {
    if (!isAuthorized) return;
    void loadPendingTransportServices();
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;
    if (activeNav === 'transport-approvals') {
      void loadPendingTransportServices();
    }
  }, [activeNav, isAuthorized]);

  const handleTransportReview = async (id: string, approved: boolean) => {
    const reason = (transportRejectReasons[id] ?? '').trim();

    if (!approved && !reason) {
      triggerToast('Please provide a reason before rejecting this listing.');
      return;
    }

    setTransportActionId(id);
    setTransportError(null);

    try {
      const response = await apiRequest<{ success: boolean; message: string }>(
        `/transport-services/id/${id}/review`,
        {
          method: 'PATCH',
          body: {
            approved,
            reason: approved ? '' : reason,
          },
        }
      );

      setPendingTransportServices((current) =>
        current.filter((service) => service.id !== id)
      );

      setTransportRejectReasons((current) => {
        const updated = { ...current };
        delete updated[id];
        return updated;
      });

      triggerToast(
        response.message || (approved
          ? 'Transport listing approved successfully.'
          : 'Transport listing rejected.')
      );
    } catch (error) {
      setTransportError(
        error instanceof Error ? error.message : 'Unable to review this transport listing.'
      );
    } finally {
      setTransportActionId(null);
    }
  };
  const openModal = (title: string, body: string, primaryText = 'Confirm') => {
    setModal({ open: true, title, body, primaryText });
  };

  const closeModal = () => {
    setModal((prev) => ({ ...prev, open: false }));
  };

  const handleNavClick = (navKey: NavKey) => {
    setActiveNav(navKey);
    setMobileSidebarOpen(false);
    if (navKey === 'verifications' || navKey === 'escrow') {
      setTimeout(() => {
        document.getElementById(navKey)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 30);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleApproveAccount = async (id: string, name: string) => {
    const account = verifications.find((item) => item.id === id);
    if (!account) return;

    setVerificationActionId(id);
    setVerificationError(null);

    try {
      const endpoint = account.accountType === 'supplier'
        ? `/suppliers/${account.applicationId}/approve`
        : `/transporters/${account.applicationId}/approve`;

      await apiRequest<{ success: boolean; message: string; data: unknown }>(
        endpoint,
        { method: 'PATCH' }
      );

      setVerifications((prev) => {
        const updated = prev.filter((item) => item.id !== id);
        setPendingCount(updated.length);
        return updated;
      });

      await Promise.all([
        loadPendingVerifications(),
        loadApprovedAccounts(),
      ]);

      triggerToast(
        `${name} approved. They must log in again to receive their updated account role.`
      );
    } catch (error) {
      triggerToast(
        error instanceof Error ? error.message : 'Unable to approve this account.'
      );
    } finally {
      setVerificationActionId(null);
    }
  };

  const handleRejectAccount = async (id: string, name: string) => {
    const account = verifications.find((item) => item.id === id);
    if (!account) return;

    const reason = window.prompt(`Please provide a rejection reason for ${name}:`)?.trim();
    if (!reason) {
      if (reason === "") triggerToast("A rejection reason is required.");
      return;
    }

    setVerificationActionId(id);
    setVerificationError(null);

    try {
      const endpoint = account.accountType === "supplier"
        ? `/suppliers/${account.applicationId}/reject`
        : `/transporters/${account.applicationId}/reject`;

      await apiRequest<{ success: boolean; message: string }>(endpoint, {
        method: "PATCH",
        body: { reason },
      });

      await Promise.all([loadPendingVerifications(), loadApprovedAccounts()]);
      triggerToast(`${name} application rejected. The applicant has been notified.`);
    } catch (error) {
      triggerToast(error instanceof Error ? error.message : "Unable to reject this application.");
    } finally {
      setVerificationActionId(null);
    }
  };
  const filteredEscrowRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return escrowRows.filter((row) => {
      const alreadyAuthorized = settlementAuthorizedIds.has(row.id);
      if (alreadyAuthorized) return false;

      const matchesStatus = escrowFilter === 'all' || row.status === escrowFilter;
      const matchesQuery =
        !q ||
        row.searchText.toLowerCase().includes(q) ||
        row.orderId.toLowerCase().includes(q) ||
        row.invoiceId.toLowerCase().includes(q) ||
        row.statusLabel.toLowerCase().includes(q);

      return matchesStatus && matchesQuery;
    });
  }, [escrowRows, escrowFilter, searchQuery, settlementAuthorizedIds]);

  const activeAdsCount = ads.filter((a) => a.status === 'Active').length;
  const scheduledAdsCount = ads.filter((a) => a.status === 'Scheduled').length;
  const sidebarAdsBadge = activeAdsCount + scheduledAdsCount;

  const resetAdFormToDefault = () => {
    setEditingAdId(null);
    setAdTitle('Twiga Cement Bulk Dispatch');
    setAdCopy('Order 100+ bags direct from Wazo Hill Depot with verified 20T flatbed dispatch.');
    setAdMediaType('Banner Image');
    setAdTargetScreen('Marketplace Home Hero');
    setAdMediaUrl(DEFAULT_AD_IMAGE);
    setAdPreviewSrc(DEFAULT_AD_IMAGE);
    setAdStartDate('2026-12-10T08:00');
    setAdEndDate('2026-12-24T23:59');
    setAdCtaLabel('View Bulk Rates');
    setAdInternalRoute('/orders');
    setAdStatusValue('Active');
  };

  const handleNewAdBanner = () => {
    setEditingAdId(null);
    setAdTitle('');
    setAdCopy('');
    setAdMediaType('Banner Image');
    setAdTargetScreen('Marketplace Home Hero');
    setAdMediaUrl(DEFAULT_AD_IMAGE);
    setAdPreviewSrc(DEFAULT_AD_IMAGE);
    setAdCtaLabel('Shop Now');
    setAdInternalRoute('/orders');
    setAdStatusValue('Active');
    document.getElementById('adTitleInput')?.focus();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setAdMediaUrl(file.name);
    if (file.type.startsWith('image/')) {
      setAdPreviewSrc(objectUrl);
    }
    triggerToast(`Selected media file: ${file.name}`);
  };

  const handleAdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = adTitle.trim() || 'Untitled In-Platform Ad';
    const cleanRoute = adInternalRoute.trim() || '/orders';
    const cleanUrl = adMediaUrl.trim() || DEFAULT_AD_IMAGE;

    if (editingAdId) {
      setAds((prev) =>
        prev.map((item) =>
          item.id === editingAdId
            ? {
                ...item,
                title: cleanTitle,
                copy: adCopy.trim(),
                mediaType: adMediaType,
                targetScreen: adTargetScreen,
                mediaUrl: cleanUrl,
                startDate: adStartDate || '2026-12-10T08:00',
                endDate: adEndDate || '2026-12-24T23:59',
                ctaLabel: adCtaLabel.trim(),
                internalRoute: cleanRoute,
                status: adStatusValue,
              }
            : item
        )
      );
      setEditingAdId(null);
      triggerToast(`Updated ad campaign: ${cleanTitle}`);
    } else {
      const newCampaign: AdCampaign = {
        id: String(Date.now()),
        title: cleanTitle,
        copy: adCopy.trim(),
        mediaType: adMediaType,
        targetScreen: adTargetScreen,
        mediaUrl: cleanUrl,
        startDate: adStartDate || '2026-12-10T08:00',
        endDate: adEndDate || '2026-12-24T23:59',
        ctaLabel: adCtaLabel.trim(),
        internalRoute: cleanRoute,
        impressions: '0 Impr.',
        clicksText: '0 Clicks (0.0%)',
        status: adStatusValue,
      };
      setAds((prev) => [newCampaign, ...prev]);
      triggerToast(`Saved & scheduled in-platform ad: ${cleanTitle}`);
    }
  };

  const handleEditAd = (campaign: AdCampaign) => {
    setEditingAdId(campaign.id);
    setAdTitle(campaign.title);
    setAdCopy(campaign.copy);
    setAdMediaType(campaign.mediaType);
    setAdTargetScreen(campaign.targetScreen);
    setAdMediaUrl(campaign.mediaUrl);
    if (campaign.mediaUrl.startsWith('http') || campaign.mediaUrl.startsWith('/')) {
      setAdPreviewSrc(campaign.mediaUrl);
    }
    setAdStartDate(campaign.startDate);
    setAdEndDate(campaign.endDate);
    setAdCtaLabel(campaign.ctaLabel);
    setAdInternalRoute(campaign.internalRoute);
    setAdStatusValue(campaign.status === 'Paused' ? 'Paused' : 'Active');
    document.getElementById('adScheduleForm')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    triggerToast(`Loaded "${campaign.title}" into editor.`);
  };

  const handleToggleAdStatus = (id: string) => {
    let nextLabel: AdStatus = 'Active';
    setAds((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextIsActive = item.status === 'Paused' || item.status === 'Expired';
        nextLabel = nextIsActive ? 'Active' : 'Paused';
        return { ...item, status: nextLabel };
      })
    );
    triggerToast(`Campaign status set to ${nextLabel}.`);
  };

  const handleDeleteAd = (id: string, title: string) => {
    if (editingAdId === id) setEditingAdId(null);
    setAds((prev) => prev.filter((item) => item.id !== id));
    triggerToast(`Removed campaign: ${title}`);
  };



  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Verifying administrator access...
        </p>
      </div>
    );
  }

  const filteredApprovedAccounts = approvedAccounts.filter((account) => {
    const normalize = (value: unknown) =>
      String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

    const query = normalize(approvedAccountSearch);

    const searchable = normalize([
      account.full_name,
      account.email,
      account.phone,
      account.company_name,
      account.tin_number,
      account.location,
      account.region,
      account.fleet_type,
      account.vehicle_plate,
    ].join(' '));

    // Every search word must match, regardless of word order.
    const searchWords = query.split(' ').filter(Boolean);
    const matchesSearch = searchWords.every((word) =>
      searchable.includes(word)
    );

    const matchesType =
      approvedAccountType === 'all' ||
      account.account_type === approvedAccountType;

    return matchesSearch && matchesType;
  });
  const adminNotifications: Array<{
    id: string;
    title: string;
    description: string;
    nav: NavKey;
    icon: string;
  }> = [
    ...verifications.map((item) => ({
      id: `verification:${item.id}`,
      title: item.accountType === 'supplier'
        ? 'Supplier application needs verification'
        : 'Transporter application needs verification',
      description: `${item.name} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${item.badge}`,
      nav: 'verifications' as NavKey,
      icon: 'fact_check',
    })),
    ...pendingTransportServices.map((item) => ({
      id: `transport:${item.id}`,
      title: 'Transport listing awaits review',
      description: `${item.title} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${item.vehicle_type}`,
      nav: 'transport-approvals' as NavKey,
      icon: 'local_shipping',
    })),
    ...escrowRows
      .filter((row) => row.status === 'disputed')
      .map((row) => ({
        id: `dispute:${row.id}`,
        title: 'Escrow dispute needs review',
        description: `${row.orderId} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${row.statusLabel}`,
        nav: 'escrow' as NavKey,
        icon: 'gavel',
      })),
  ];

  const globalSearchResults: Array<{
    id: string;
    title: string;
    description: string;
    nav: NavKey;
  }> = [];

  const normalizedHeaderSearch = headerSearchQuery.trim().toLowerCase();

  if (normalizedHeaderSearch) {
    for (const row of escrowRows) {
      const searchable = [
        row.orderId,
        row.invoiceId,
        row.searchText,
      ].join(' ').toLowerCase();

      if (searchable.includes(normalizedHeaderSearch)) {
        globalSearchResults.push({
          id: `order:${row.id}`,
          title: row.orderId,
          description: `${row.invoiceId} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${row.statusLabel}`,
          nav: 'escrow',
        });
      }
    }

    for (const item of verifications) {
      const searchable = [
        item.name,
        item.roleLabel,
        item.location,
        item.badge,
      ].join(' ').toLowerCase();

      if (searchable.includes(normalizedHeaderSearch)) {
        globalSearchResults.push({
          id: `application:${item.id}`,
          title: item.name,
          description: `${item.roleLabel} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${item.badge}`,
          nav: 'verifications',
        });
      }
    }

    for (const item of pendingTransportServices) {
      const searchable = [
        item.id,
        item.title,
        item.vehicle_type,
      ].join(' ').toLowerCase();

      if (searchable.includes(normalizedHeaderSearch)) {
        globalSearchResults.push({
          id: `transport-search:${item.id}`,
          title: item.title,
          description: `${item.vehicle_type} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Awaiting approval`,
          nav: 'transport-approvals',
        });
      }
    }
  }

  return (
    <div>
      
<style jsx global>{`
  .material-symbols-outlined {
    display: inline-block;
    width: 1em;
    height: 1em;
    line-height: 1 !important;
    box-sizing: content-box;
    overflow: hidden;
    white-space: nowrap;
    direction: ltr;
    vertical-align: middle;
  }
`}</style>

      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
      />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
      />

      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20 transition-colors dark:bg-[#0B1120] dark:text-slate-50 font-poppins relative overflow-x-hidden flex flex-col">
        {/* Seller-matched ambient gradient background */}
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150 rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl" />

        {/* Full-Page Diffused Ambient Mesh Gradient Background */}
        

        {/* Dedicated Top Internal Operations Header */}
        <header className="relative z-30 h-16 px-6 border-b border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md flex items-center justify-between gap-4">
          {/* Left: Brand + Internal Console Pill */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              id="mobileMenuBtn"
              type="button"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              aria-label="Toggle operations sidebar"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-[#2563EB] dark:hover:bg-[#2563EB]/10 dark:hover:text-blue-300"
            >
              <span className="material-symbols-outlined text-xl">menu</span>
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <span
                  className="material-symbols-outlined text-xl"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  admin_panel_settings
                </span>
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Makutano
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30">
              Internal Operations Console
            </span>
          </div>

                  {/* Center: Operational Quick-Search */}
        <div className="flex-1 max-w-xl hidden md:block relative">
          <label htmlFor="globalOpsSearch" className="sr-only">
            Search orders, invoices, applications and transport listings
          </label>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-lg text-slate-500 dark:text-slate-400 absolute left-3.5 pointer-events-none">
t              search
            </span>
            <input
              id="globalOpsSearch"
              type="search"
              value={headerSearchQuery}
              onChange={(e) => {
                setHeaderSearchQuery(e.target.value);
                setHeaderSearchOpen(true);
              }}
              onFocus={() => setHeaderSearchOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setHeaderSearchOpen(false);
                if (e.key === 'Enter' && globalSearchResults.length > 0) {
                  const result = globalSearchResults[0];
                  setActiveNav(result.nav);
                  if (result.nav === 'escrow') {
                    setSearchQuery(headerSearchQuery);
                    setEscrowFilter('all');
                  }
                  setHeaderSearchOpen(false);
                }
              }}
              placeholder="Search orders, invoices, applications, transport listings..."
              className="w-full h-10 pl-10 pr-4 rounded-[10px] border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          {headerSearchOpen && headerSearchQuery.trim() && (
            <div className="absolute z-50 top-full left-0 right-0 mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl shadow-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Operational records
                </p>
              </div>

              {globalSearchResults.length === 0 ? (
                <p className="px-4 py-5 text-sm text-slate-500 dark:text-slate-400">
                  No matching records found in the loaded admin queues.
                </p>
              ) : (
                <div className="max-h-80 overflow-y-auto">
                  {globalSearchResults.slice(0, 8).map((result) => (
                    <button
                      key={result.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(result.nav);
                        if (result.nav === 'escrow') {
                          setSearchQuery(headerSearchQuery);
                          setEscrowFilter('all');
                        }
                        setHeaderSearchOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {result.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {result.description}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

          {/* Right: Theme Toggle, Alert Bell, Admin Profile Pill */}
          <div className="flex items-center gap-3 shrink-0">

            <button
                type="button"
                onClick={() => {
                  if (mounted) {
                    setTheme(darkMode ? 'light' : 'dark');
                  }
                }}
                aria-label="Toggle light and dark mode"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                {!mounted ? (
                  <span className="material-symbols-outlined text-lg">
                    contrast
                  </span>
                ) : (
                  <>
                    <span
                      className={`material-symbols-outlined text-lg text-amber-500 ${
                        darkMode ? 'hidden' : ''
                      }`}
                    >
                      light_mode
                    </span>

                    <span
                      className={`material-symbols-outlined text-lg text-blue-400 ${
                        darkMode ? '' : 'hidden'
                      }`}
                    >
                      dark_mode
                    </span>

                    <span className="hidden sm:inline">
                      {darkMode ? 'Dark' : 'Light'}
                    </span>
                  </>
                )}
              </button>
            
            


            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label="View pending administrator actions"
                aria-expanded={notificationsOpen}
                className="relative h-9 w-9 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <span className="material-symbols-outlined text-xl">notifications</span>
                {adminNotifications.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-semibold tabular-nums flex items-center justify-center">
                    {adminNotifications.length > 99 ? '99+' : adminNotifications.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className={`absolute right-0 top-full mt-2 w-[min(24rem,calc(100vw-2rem))]
  rounded-xl border border-slate-200 dark:border-slate-700 bg-white/55
  dark:bg-slate-900 shadow-xl overflow-hidden z-50`}>
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Pending actions
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Tasks requiring administrator review
                      </p>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                      {adminNotifications.length} total
                    </span>
                  </div>

                  {(verificationLoading || transportLoading || escrowLoading) && (
                    <p className="px-4 py-2 text-xs text-slate-500 dark:text-slate-400">
                      Refreshing operational tasks...
                    </p>
                  )}

                  {(verificationError || transportError || escrowError) && (
                    <p className="px-4 py-2 text-xs text-amber-700 dark:text-amber-400">
                      Some task sources could not be loaded. Check the relevant dashboard sections.
                    </p>
                  )}

                  {adminNotifications.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <span className="material-symbols-outlined text-3xl text-emerald-500">
                        task_alt
                      </span>
                      <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                        No pending actions
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        No outstanding tasks in the loaded queues.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-96 overflow-y-auto">
                      {adminNotifications.map((notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          onClick={() => {
                            setActiveNav(notification.nav);
                            if (notification.nav === 'escrow') {
                              setEscrowFilter('disputed');
                            }
                            setNotificationsOpen(false);
                          }}
                          className="w-full flex items-start gap-3 text-left px-4 py-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <span className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-lg">
                              {notification.icon}
                            </span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                              {notification.title}
                            </span>
                            <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1 break-words">
                              {notification.description}
                            </span>
                            <span className="block text-[11px] font-semibold text-blue-600 dark:text-blue-400 mt-2">
                              Open review section
                            </span>
                          </span>
                          <span className="material-symbols-outlined text-slate-400 text-lg">
                            chevron_right
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

                        <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((open) => !open)}
                aria-label="Administrator profile"
                aria-expanded={profileOpen}
                className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
  <span className="material-symbols-outlined text-xl">person</span>
</div>
<div className="flex min-w-0 flex-col leading-tight text-left">
  <span className="text-xs font-semibold text-slate-900 dark:text-white max-w-40 truncate">
    {adminProfile?.full_name?.trim() || 'Administrator'}
  </span>
  
</div>
                <span className="material-symbols-outlined text-base text-slate-500">
                  expand_more
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {adminProfile?.full_name || 'Administrator'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-all">
                      {adminProfile?.email || adminProfile?.phone || 'Admin account'}
                    </p>
                    <p className="text-[10px] uppercase tracking-wide text-blue-600 dark:text-blue-400 font-semibold mt-2">
                      {adminProfile?.role || 'admin'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuth();
                      router.replace('/Login');
                    }}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <span className="material-symbols-outlined text-lg">logout</span>
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Admin Workspace */}
        <div className="flex-1 flex relative z-10">

          
          {/* Left Admin Navigation Sidebar */}
          <aside
            id="opsSidebar"
            className={`${
              mobileSidebarOpen ? 'flex flex-col fixed inset-y-16 left-0 z-40' : 'hidden'
            } lg:flex lg:flex-col w-64 shrink-0 border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl rounded-2xl p-5 space-y-4 min-h-screen overflow-y-auto`}
          >
            <nav aria-label="Operations navigation" className="space-y-1.5" id="sidebarNav">
              {(
                [
                  { key: 'overview', label: 'Overview', icon: 'dashboard', filled: true },
                  {
                    key: 'verifications',
                    label: 'Verification Queue',
                    icon: 'verified_user',
                    badge: String(pendingCount),
                    badgeClass:
                      'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
                  },
                  {
                    key: 'escrow',
                    label: 'Escrow & Disputes',
                    icon: 'gavel',
                    badge: '2',
                    badgeClass: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
                  },
                  {
                    key: 'ads-banners',
                    label: 'Manage Ad Banner',
                    icon: 'campaign',
                    badge: String(sidebarAdsBadge),
                    badgeClass:
                      'bg-blue-50 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
                  },
                  {
                    key: 'transport-approvals',
                    label: 'Transport Approvals',
                    icon: 'local_shipping',
                    badge: String(pendingTransportServices.length),
                    badgeClass:
                      'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
                  },                  { key: 'audit-logs', label: 'Audit Logs', icon: 'history' },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item.key)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-semibold text-sm transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-[#2563EB] dark:bg-[#2563EB]/20 dark:text-blue-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-[#2563EB] dark:hover:bg-[#2563EB]/10 dark:hover:text-blue-300'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className="material-symbols-outlined text-lg"
                        style={
                          'filled' in item && item.filled && isActive
                            ? { fontVariationSettings: "'FILL' 1" }
                            : undefined
                        }
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {'badge' in item && item.badge ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${item.badgeClass}`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
            {/* Tanzania Calendar */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl p-3 mt-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Tanzania Calendar
                </h3>
                <span className="material-symbols-outlined text-base text-blue-600">
                  calendar_month
                </span>
              </div>

              <p className="text-center text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">
                {calendarMonthName} {calendarYear || ""}
              </p>

              <div className="grid grid-cols-7 gap-y-1 text-center">
                {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                  <span key={`weekday-${index}`} className="text-[10px] font-bold text-slate-400">
                    {day}
                  </span>
                ))}

                {calendarCells.map((day, index) => (
                  <span
                    key={`date-${index}`}
                    className={`flex h-6 w-6 mx-auto items-center justify-center rounded-full text-[10px] ${
                      day === calendarDay
                        ? "bg-blue-600 text-white font-bold"
                        : day
                          ? "text-slate-700 dark:text-slate-300"
                          : ""
                    }`}
                  >
                    {day ?? ""}
                  </span>
                ))}
              </div>
            </section>

            {/* Tanzania Clock */}
            <section className="rounded-xl border border-blue-100 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="material-symbols-outlined text-base text-blue-600">
                  schedule
                </span>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Tanzania Local Time
                </span>
              </div>
              <p className="text-xl font-bold tracking-wider tabular-nums text-slate-900 dark:text-white">
                {calendarTime}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Dar es Salaam ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· EAT (UTC+3)
              </p>
            </section>

            {/* Admin Activity */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-3">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-2">
                Admin Activity
              </h3>

              <button
                type="button"
                onClick={() => handleNavClick("verifications")}
                className="w-full flex items-center justify-between py-2 text-left border-b border-slate-100 dark:border-slate-700"
              >
                <span className="text-[11px] text-slate-600 dark:text-slate-300">Pending accounts</span>
                <span className="text-xs font-bold text-amber-600">{pendingCount}</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick("transport-approvals")}
                className="w-full flex items-center justify-between py-2 text-left border-b border-slate-100 dark:border-slate-700"
              >
                <span className="text-[11px] text-slate-600 dark:text-slate-300">Transport listings</span>
                <span className="text-xs font-bold text-amber-600">{pendingTransportServices.length}</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick("escrow")}
                className="w-full flex items-center justify-between pt-2 text-left"
              >
                <span className="text-[11px] text-slate-600 dark:text-slate-300">Disputed orders</span>
                <span className="text-xs font-bold text-red-600">
                  {dashboardOverview?.escrow?.disputed_orders ?? 0}
                </span>
              </button>
            </section>

            <div className="pt-4 mt-auto border-t border-slate-200 dark:border-slate-800">
              <div className="p-3.5 rounded-xl bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                    Escrow Settlement
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Live
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  BOT &amp; Selcom rails synced 14:32 EAT
                </p>
              </div>
            </div>
          </aside>

          {/* Main Operations Content Area */}
          <main className="flex-1 min-w-0 p-6">
            <div className="max-w-7xl mx-auto space-y-6">
              {/* OVERVIEW VIEW */}
              {activeNav !== 'ads-banners' && activeNav !== 'audit-logs' && (
                <div id="overviewView" className="space-y-6">
                  {/* Page Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <h1 className="text-[28px] leading-9 tracking-[-0.2px] font-bold text-slate-900 dark:text-white">
                        Platform Operations &amp; Escrow Control
                      </h1>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Verify suppliers and transporters, monitor split-payment escrow, and resolve
                        delivery disputes.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        id="exportCsvBtn"
                        type="button"
                        onClick={() => triggerToast('Escrow & Split Ledger CSV prepared for download.')}
                        className="h-10 px-4 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm font-semibold text-slate-900 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-lg">download</span>
                        <span>Export Ledger CSV</span>
                      </button>
                      <button
                        id="openCommissionBtn"
                        type="button"
                        onClick={() =>
                          openModal(
                            'Commission & Fee Rules',
                            'Current platform owner commission: 5.0% on B2B/B2C material orders and 4.0% on verified freight dispatches. Split settlement executes automatically on POD confirmation.',
                            'Save Rules'
                          )
                        }
                        className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-lg">tune</span>
                        <span>Commission Rules</span>
                      </button>
                    </div>
                  </div>

                  {/* 4-Card Platform KPI Summary Grid */}
                  <section
                    aria-label="Platform KPI summary"
                    className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
                  >
                    <div className="h-full rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Active Escrow Held
                        </span>
                        <span className="w-8 h-8 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <span className="material-symbols-outlined text-lg">lock</span>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[22px] leading-7 font-bold text-slate-900 dark:text-white tabular-nums">
                          {dashboardLoading ? 'Loading...' : dashboardOverview ? formatTZS(dashboardOverview.escrow.held_amount_tzs) : 'ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â'}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          Across 19 in-transit orders
                        </p>
                      </div>
                    </div>

                    <div className="h-full rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Successful Payments
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <span className="material-symbols-outlined text-lg">payments</span>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[22px] leading-7 font-bold text-slate-900 dark:text-white tabular-nums">
                          {dashboardLoading ? 'Loading...' : dashboardOverview ? formatTZS(dashboardOverview.payments.successful_amount_tzs) : 'ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â'}
                        </p>
                        <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                          {dashboardOverview?.payments.successful_count ?? 0} successful payments
                        </p>
                      </div>
                    </div>

                    <div className="h-full rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Pending Verifications
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                          <span className="material-symbols-outlined text-lg">pending_actions</span>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[22px] leading-7 font-bold text-slate-900 dark:text-white tabular-nums">
                          {pendingCount} Accounts
                        </p>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                          Supplier & transporter applications
                        </p>
                      </div>
                    </div>

                    <div className="h-full rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Open Delivery Disputes
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center">
                          <span className="material-symbols-outlined text-lg">report_problem</span>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[22px] leading-7 font-bold text-slate-900 dark:text-white tabular-nums">
                          {dashboardLoading ? 'Loading...' : dashboardOverview ? dashboardOverview.escrow.disputed_orders : 'ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â'} Cases
                        </p>
                        <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                          Escrow release frozen
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* 2-Column Analytics Charts Section */}
                  <section
                    aria-label="Platform analytics and pipeline breakdown"
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
                  >
                    {/* Left Chart Card: Escrow Volume vs. Platform Owner Revenue */}
                    <div className="lg:col-span-7 rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-6 flex flex-col justify-between gap-4">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="space-y-2">
                          <h2 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                            Escrow &amp; Payment Activity ({chartRange})
                          </h2>
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 font-medium">
                              <span className="w-2 h-2 rounded-full bg-blue-600" />
                              Gross Escrow Volume
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 font-medium">
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                              Platform Owner Fees
                            </span>
                          </div>
                        </div>

                        <div
                          className="inline-flex items-center p-1 rounded-lg bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shrink-0"
                          role="group"
                          aria-label="Chart time range"
                        >
                          {(['7D', '30D', '90D'] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setChartRange(r)}
                              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors tabular-nums ${
                                chartRange === r
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="relative flex-1 min-h-[260px] pt-4">
                        {activityLoading ? (
                          <div className="flex min-h-[260px] items-center justify-center text-sm text-slate-500">
                            Loading historical payment activity...
                          </div>
                        ) : activityError ? (
                          <div className="flex min-h-[260px] items-center justify-center text-sm text-red-500">
                            {activityError}
                          </div>
                        ) : activityPoints.length === 0 ? (
                          <div className="flex min-h-[260px] items-center justify-center text-sm text-slate-500">
                            No historical payment activity is available.
                          </div>
                        ) : (
                          <div className="w-full space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  Gross successful payments
                                </p>
                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                  {formatTZS(activityGrossTotal)}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  Platform fees
                                </p>
                                <p className="text-sm font-bold text-amber-600 dark:text-amber-400">
                                  {formatTZS(activityFeesTotal)}
                                </p>
                              </div>
                            </div>

                            <svg
                              viewBox="0 0 1000 220"
                              className="w-full h-[220px] overflow-visible"
                              role="img"
                              aria-label={`Historical gross escrow volume and platform fees for ${chartRange}`}
                            >
                              {[30, 70, 110, 150, 190].map((y) => (
                                <line
                                  key={y}
                                  x1="20"
                                  y1={y}
                                  x2="980"
                                  y2={y}
                                  stroke="currentColor"
                                  opacity="0.10"
                                  strokeDasharray="4 5"
                                />
                              ))}
                              <polyline
                                points={activityGrossLine}
                                fill="none"
                                stroke="#2563eb"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <polyline
                                points={activityFeesLine}
                                fill="none"
                                stroke="#f59e0b"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              {activityPoints.map((point, index) => {
                                const x = 20 + (index / Math.max(activityPoints.length - 1, 1)) * 960;
                                const grossY = 190 - (point.gross_escrow_tzs / activityMax) * 160;
                                const feesY = 190 - (point.platform_fees_tzs / activityMax) * 160;

                                return (
                                  <g key={point.date}>
                                    <circle cx={x} cy={grossY} r="3.5" fill="#2563eb">
                                      <title>{`${point.date}: Gross ${formatTZS(point.gross_escrow_tzs)}`}</title>
                                    </circle>
                                    <circle cx={x} cy={feesY} r="3.5" fill="#f59e0b">
                                      <title>{`${point.date}: Fees ${formatTZS(point.platform_fees_tzs)}`}</title>
                                    </circle>
                                  </g>
                                );
                              })}
                            </svg>

                            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                              <span>
                                {activityPoints[0]?.date
                                  ? new Date(`${activityPoints[0].date}T00:00:00`).toLocaleDateString('en-TZ', { day: 'numeric', month: 'short' })
                                  : ''}
                              </span>
                              <span>
                                {activityPoints.length > 1
                                  ? new Date(`${activityPoints[Math.floor(activityPoints.length / 2)].date}T00:00:00`).toLocaleDateString('en-TZ', { day: 'numeric', month: 'short' })
                                  : ''}
                              </span>
                              <span>
                                {activityPoints.length > 0
                                  ? new Date(`${activityPoints[activityPoints.length - 1].date}T00:00:00`).toLocaleDateString('en-TZ', { day: 'numeric', month: 'short' })
                                  : ''}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>                    </div>

                    {/* Right Chart Card: Order & Escrow Pipeline Breakdown + Volume by Category */}
                    <div className="lg:col-span-5 rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-6 flex flex-col justify-between gap-5">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                            Order &amp; Escrow Pipeline Breakdown
                          </h2>
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                            {dashboardLoading ? "Loading..." : `${dashboardOverview?.orders.total ?? 0} Total`}
                          </span>
                        </div>

                        <div className="space-y-3.5">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-900 dark:text-slate-200">
                                Awaiting Proforma Invoice
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                {getEscrowStatusCount('awaiting_proforma')} orders{' '}
                                <span className="text-slate-600 dark:text-slate-400 font-normal">
                                  ({getOrderPercentage(getEscrowStatusCount('awaiting_proforma'))}%)
                                </span>
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(Number(getOrderPercentage(getEscrowStatusCount('awaiting_proforma'))), 100)}%` }} />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-900 dark:text-slate-200">
                                Held in Escrow (In Transit)
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                {getEscrowStatusCount('held_in_escrow')} orders{' '}
                                <span className="text-slate-600 dark:text-slate-400 font-normal">
                                  ({getOrderPercentage(getEscrowStatusCount('held_in_escrow'))}%)
                                </span>
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.min(Number(getOrderPercentage(getEscrowStatusCount('held_in_escrow'))), 100)}%` }} />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-900 dark:text-slate-200">
                                POD Confirmed &amp; Released
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                {getEscrowStatusCount('released')} orders{' '}
                                <span className="text-slate-600 dark:text-slate-400 font-normal">
                                  ({getOrderPercentage(getEscrowStatusCount('released'))}%)
                                </span>
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(Number(getOrderPercentage(getEscrowStatusCount('released'))), 100)}%` }} />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-900 dark:text-slate-200">
                                Disputed / Escrow Frozen
                              </span>
                              <span className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                                {getEscrowStatusCount('disputed')} orders{' '}
                                <span className="text-slate-600 dark:text-slate-400 font-normal">
                                  ({getOrderPercentage(getEscrowStatusCount('disputed'))}%)
                                </span>
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div className="h-full rounded-full bg-red-600" style={{ width: `${Math.min(Number(getOrderPercentage(getEscrowStatusCount('disputed'))), 100)}%` }} />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Volume by Category
                          </h3>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Awaiting data
                          </span>
                        </div>
                        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center">
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            Category analytics are not connected yet.
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            This breakdown will appear when product categories are aggregated from actual order items.
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Two-Column Operational Queues */}
                  <section className="grid grid-cols-1 2xl:grid-cols-12 gap-6 items-start">
                    {/* Left Panel: Pending Business & Transporter Approvals */}
                    <div
                      id="verifications"
                      className="2xl:col-span-4 rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-5 space-y-4"
                    >
                      <div className="flex flex-col gap-3 w-full">
                        <h2 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                          Pending Business &amp; Transporter Approvals
                        </h2>

                        <div className="flex w-full flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-semibold tabular-nums">
                              {pendingCount} Total Pending
                            </span>

                            <span className="px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-semibold tabular-nums">
                              {pendingSupplierCount} Suppliers
                            </span>

                            <span className="px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-semibold tabular-nums">
                              {pendingTransporterCount} Transporters
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setIsPendingApprovalsOpen((open) => !open)}
                            aria-expanded={isPendingApprovalsOpen}
                            className="ml-auto px-3 py-2 rounded-lg border border-red-600 text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            {isPendingApprovalsOpen ? 'Hide Pending Approvals' : 'View Pending Approvals'}
                          </button>
                        </div>
                      </div>

                      {isPendingApprovalsOpen ? (

                        <>

                        <div className="flex flex-wrap gap-2 mb-3">
                          <button
                            type="button"
                            onClick={() => setPendingApprovalFilter('all')}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                              pendingApprovalFilter === 'all'
                                ? 'bg-red-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            All Pending Applications ({pendingCount})
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingApprovalFilter('supplier')}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                              pendingApprovalFilter === 'supplier'
                                ? 'bg-red-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Suppliers ({pendingSupplierCount})
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingApprovalFilter('transporter')}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                              pendingApprovalFilter === 'transporter'
                                ? 'bg-red-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Transporters ({pendingTransporterCount})
                          </button>
                        </div>
                        {verificationLoading && (
                        <p className="text-sm text-slate-500 dark:text-slate-400">Loading pending account applications...</p>
                      )}
                      {verificationError && (
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300">
                          <span>{verificationError}</span>
                          <button type="button" onClick={() => void loadPendingVerifications()} className="font-semibold underline">Retry</button>
                        </div>
                      )}
                      {!verificationLoading && !verificationError && verifications.length === 0 && (
                        <p className="text-sm text-slate-500 dark:text-slate-400">No pending supplier or transporter applications.</p>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-3 2xl:grid-cols-1 gap-3">
                        {!verificationLoading && !verificationError && verifications.length > 0 && filteredPendingVerifications.length === 0 && (
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            No applications match this filter.
                          </p>
                        )}
                        {filteredPendingVerifications.map((acc) => (
                          <article
                            key={acc.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl/60 p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1">
                                <h3 className="text-[13px] leading-[18px] font-semibold text-slate-900 dark:text-white">
                                  {acc.name}
                                </h3>
                                <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                                  {acc.roleLabel}
                                </p>
                              </div>
                              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 shrink-0">
                                {acc.badge}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <span className="material-symbols-outlined text-base">location_on</span>
                                {acc.location}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <span className="material-symbols-outlined text-base">
                                  {acc.paymentIcon}
                                </span>
                                {acc.payoutMethod}
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5 pt-1">
                              <button
                                type="button"
                                disabled={acc.approved || verificationActionId === acc.id}
                                onClick={() => void handleApproveAccount(acc.id, acc.name)}
                                className={`flex-1 h-9 px-3 rounded-lg text-xs font-semibold transition-colors ${
                                  acc.approved
                                    ? 'bg-emerald-600 text-white cursor-default'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                                }`}
                              >
                                {verificationActionId === acc.id ? 'Approving...' : acc.approved ? 'Approved' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                disabled={verificationActionId === acc.id}
                                onClick={() => void handleRejectAccount(acc.id, acc.name)}
                                className="h-9 px-3 rounded-lg border border-red-200 dark:border-red-900 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 transition-colors"
                              >
                                {verificationActionId === acc.id ? "Rejecting..." : "Reject"}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openModal(
                                    `KYC & Payout Inspection ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â ${acc.name}`,
                                    acc.inspectionDetails,
                                    'Close'
                                  )
                                }
                                className="h-9 px-3.5 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-xs font-semibold text-slate-900 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                Inspect
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                        </>
                      ) : null}
                      <section className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                              Approved Accounts
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              Verified suppliers and transporters
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold tabular-nums">
                            {approvedAccounts.length} approved
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsApprovedAccountsOpen((open) => !open)}
                            aria-expanded={isApprovedAccountsOpen}
                            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            {isApprovedAccountsOpen ? 'Hide Approved Accounts' : `View Approved Accounts (${approvedAccounts.length})`}
                          </button>
                        </div>

                        {isApprovedAccountsOpen ? (
                        <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="search"
                            value={approvedAccountSearch}
                            onChange={(event) => setApprovedAccountSearch(event.target.value)}
                            placeholder="Search name, company, email or phone..."
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-white"
                          />
                          <select
                            value={approvedAccountType}
                            onChange={(event) =>
                              setApprovedAccountType(event.target.value as 'all' | 'supplier' | 'transporter')
                            }
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-white"
                          >
                            <option value="all">All account types</option>
                            <option value="supplier">Suppliers</option>
                            <option value="transporter">Transporters</option>
                          </select>
                        </div>

                        {approvedAccountsLoading && (
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            Loading approved accounts...
                          </p>
                        )}

                        {approvedAccountsError && (
                          <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300">
                            <p>{approvedAccountsError}</p>
                            <button
                              type="button"
                              onClick={() => void loadApprovedAccounts()}
                              className="mt-2 font-semibold underline"
                            >
                              Retry
                            </button>
                          </div>
                        )}

                        {!approvedAccountsLoading && !approvedAccountsError && filteredApprovedAccounts.length === 0 && (
                          <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                            {approvedAccounts.length === 0
                              ? 'No approved supplier or transporter accounts found.'
                              : 'No accounts match your search.'}
                          </p>
                        )}

                        <div className="space-y-3">
                          {filteredApprovedAccounts.map((account) => (
                            <article
                              key={`${account.account_type}:${account.id}`}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl/60 p-4 space-y-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {account.full_name}
                                  </h4>
                                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                    {account.company_name}
                                  </p>
                                </div>
                                <span className="shrink-0 px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 text-[11px] font-semibold">
                                  Verified
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                <span className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[11px] font-semibold capitalize">
                                  {account.account_type}
                                </span>
                                {account.region && (
                                  <span className="px-2 py-1 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px]">
                                    {account.region}
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400">
                                <p className="break-all">
                                  <strong>Email: </strong>{account.email || 'Not provided'}
                                </p>
                                <p>
                                  <strong>Phone: </strong>{account.phone}
                                </p>
                                <p className="sm:col-span-2">
                                  <strong>Location: </strong>
                                  {[account.location, account.region].filter(Boolean).join(', ') || 'Not provided'}
                                </p>

                                {account.account_type === 'transporter' && (
                                  <>
                                    <p><strong>Fleet: </strong>{account.fleet_type || 'Not provided'}</p>
                                    <p>
                                      <strong>Capacity: </strong>
                                      {account.capacity_tons == null ? 'Not provided' : `${account.capacity_tons} tons`}
                                    </p>
                                    <p><strong>Vehicle plate: </strong>{account.vehicle_plate || 'Not provided'}</p>
                                  </>
                                )}

                                <p><strong>Approved by: </strong>{account.verified_by_name || 'Not recorded'}</p>
                                <p>
                                  <strong>Approved on: </strong>
                                  {account.verified_at
                                    ? new Date(account.verified_at).toLocaleDateString()
                                    : 'Not recorded'}
                                </p>
                              </div>
                            </article>
                          ))}
                        </div>
                        </>
                        ) : null}
                      </section>                    </div>

                    {/* Right Panel: Escrow Splits & Dispute Resolution Queue */}
                    <div
                      id="escrow"
                      className="2xl:col-span-12 min-w-0 w-full rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-5 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <h2 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                          Escrow Splits &amp; Dispute Resolution Queue
                        </h2>
                        <div
                          className="flex flex-wrap items-center gap-1.5"
                          role="tablist"
                          aria-label="Filter escrow queue"
                        >
                          {(
                            [
                              { id: 'all', label: 'All Splits' },
                              { id: 'disputed', label: `Disputed (${escrowRows.filter((row) => row.status === 'disputed').length})` },
                              { id: 'pod_pending', label: `Awaiting POD Review (${escrowRows.filter((row) => row.status === 'pod_pending').length})` },
                              { id: 'held', label: 'Held in Escrow' },
                              { id: 'released', label: 'Released' },
                            ] as const
                          ).map((pill) => (
                            <button
                              key={pill.id}
                              type="button"
                              onClick={() => setEscrowFilter(pill.id)}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums transition-colors ${
                                escrowFilter === pill.id
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {pill.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl/60">
                              <th className="py-3 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                                Order &amp; Invoice ID
                              </th>
                              <th className="py-3 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                                Buyer Name
                              </th>
                              <th className="py-3 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                                Supplier Name
                              </th>
                              <th className="py-3 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                                Gross &amp; Owner Fee
                              </th>
                              <th className="py-3 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                                Seller &amp; Freight Split
                              </th>
                              <th className="py-3 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                                Escrow Status
                              </th>
                              <th className="py-3 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400 text-right">
                                Admin Action
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
  {escrowLoading ? (
    <tr>
      <td colSpan={7} className="py-8 px-4 text-center text-slate-500">
        Loading escrow records...
      </td>
    </tr>
  ) : escrowError ? (
    <tr>
      <td colSpan={7} className="py-8 px-4 text-center">
        <div className="text-red-600 dark:text-red-400 mb-3">{escrowError}</div>
        <button
          type="button"
          onClick={() => void loadEscrowQueue()}
          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
        >
          Retry
        </button>
      </td>
    </tr>
  ) : filteredEscrowRows.length === 0 ? (
    <tr>
      <td colSpan={7} className="py-8 px-4 text-center text-slate-500">
        No escrow records found.
      </td>
    </tr>
  ) : (
    filteredEscrowRows.map((row) => (
      <tr key={row.id}>
        <td className="py-3 px-2.5 align-top whitespace-nowrap">
          <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
            {row.orderId}
          </div>
          <div className="text-slate-600 dark:text-slate-400 tabular-nums">
            {row.invoiceId}
          </div>
        </td>
        <td className="py-3 px-2.5 align-top">
          <div className="font-medium text-slate-900 dark:text-white">{row.buyerName}</div>
        </td>
        <td className="py-3 px-2.5 align-top">
          <div className="font-medium text-slate-900 dark:text-white">{row.supplierName}</div>
        </td>
        <td className="py-3 px-2.5 align-top tabular-nums whitespace-nowrap">
          <div className="font-semibold text-slate-900 dark:text-white">{row.gross}</div>
          <div className="text-blue-600 dark:text-blue-400 font-medium">{row.ownerFee}</div>
        </td>
        <td className="py-3 px-2.5 align-top tabular-nums whitespace-nowrap">
          <div className="text-slate-900 dark:text-slate-200">{row.sellerSplit}</div>
          <div className="text-slate-600 dark:text-slate-400">{row.fleetSplit}</div>
        </td>
        <td className="py-3 px-2.5 align-top">
          {row.status === 'pod_pending' && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30">
              {row.statusLabel}
            </span>
          )}          {row.status === 'disputed' && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30">
              {row.statusLabel}
            </span>
          )}
          {row.status === 'held' && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
              {row.statusLabel}
            </span>
          )}
          {row.status === 'released' && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
              {row.statusLabel}
            </span>
          )}
        </td>
        <td className="py-3 px-2.5 align-top text-right">
          <div className="flex flex-col items-end gap-2">
            {row.status === 'pod_pending' && (
              <button
                type="button"
                disabled={
                  settlementActionId === row.id ||
                  settlementAuthorizedIds.has(row.id)
                }
                onClick={() => void authorizeSettlement(row)}
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {settlementActionId === row.id
                  ? 'Authorizing...'
                  : settlementAuthorizedIds.has(row.id)
                    ? 'Authorization Created'
                    : 'Authorize Settlement'}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openModal(
                  `Payment Details - ${row.orderId}`,
                  row.receiptMsg || 'No payment details are available.',
                  'Close'
                )
              }
              className="px-2.5 py-1.5 rounded-2xl border border-blue-200 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/20 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              Payment Details
            </button>

            {row.status === 'disputed' && (
              <button
                type="button"
                onClick={() =>
                  openModal(
                    `Dispute Details - ${row.orderId}`,
                    `Dispute reason: ${row.disputeNote}\n\n${row.receiptMsg || ''}\n\nThis record is under dispute review. No refund or release has been performed.`,
                    'Close'
                  )
                }
                className="px-2.5 py-1.5 rounded-2xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 text-xs font-semibold whitespace-nowrap transition-colors"
              >
                Dispute Details
              </button>
            )}

            {row.status === 'held' && (
              <button
                type="button"
                disabled
                title="A secure escrow release workflow has not been implemented yet."
                className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold whitespace-nowrap cursor-not-allowed"
              >
                Release Unavailable
              </button>
            )}
          </div>
        </td>
      </tr>
    ))
  )}
</tbody>
                        </table>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* MANAGE AD BANNER VIEW */}
              {activeNav === 'ads-banners' && (
                <section id="ads-banners" aria-label="Manage Ad Banner" className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-[28px] leading-9 tracking-[-0.2px] font-bold text-slate-900 dark:text-white">
                          Manage Ad Banner
                        </h1>
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                          {activeAdsCount} Active | {scheduledAdsCount} Scheduled
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Schedule and preview sponsored placements rendered strictly inside SupplyGrid
                        / Makutano screens.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleNewAdBanner}
                      className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 transition-colors"
                    >
                      <span className="material-symbols-outlined text-lg">add</span>
                      <span>+ New Ad Banner</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Creation & Scheduling Form */}
                    <form
                      id="adScheduleForm"
                      onSubmit={handleAdSubmit}
                      className="xl:col-span-7 rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                        <h3 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                          {editingAdId
                            ? 'Edit Scheduled In-Platform Ad'
                            : 'Create & Schedule In-Platform Ad'}
                        </h3>
                        <button
                          type="button"
                          onClick={resetAdFormToDefault}
                          className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          Reset
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2 space-y-1.5">
                          <label
                            htmlFor="adTitleInput"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            Ad Title
                          </label>
                          <input
                            id="adTitleInput"
                            type="text"
                            value={adTitle}
                            onChange={(e) => setAdTitle(e.target.value)}
                            placeholder="e.g. Twiga Cement Bulk Dispatch"
                            className="w-full h-10 px-3.5 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1.5">
                          <label
                            htmlFor="adCopyInput"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            Short Copy
                          </label>
                          <textarea
                            id="adCopyInput"
                            rows={2}
                            value={adCopy}
                            onChange={(e) => setAdCopy(e.target.value)}
                            placeholder="Concise promotional copy shown inside the banner..."
                            className="w-full px-3.5 py-2 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="adMediaType"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            Media Type
                          </label>
                          <select
                            id="adMediaType"
                            value={adMediaType}
                            onChange={(e) =>
                              setAdMediaType(e.target.value as 'Banner Image' | 'Video Ad')
                            }
                            className="w-full h-10 px-3 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          >
                            <option value="Banner Image">Banner Image</option>
                            <option value="Video Ad">Video Ad</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="adTargetScreen"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            Target Screen
                          </label>
                          <select
                            id="adTargetScreen"
                            value={adTargetScreen}
                            onChange={(e) => setAdTargetScreen(e.target.value)}
                            className="w-full h-10 px-3 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          >
                            <option value="Marketplace Home Hero">Marketplace Home Hero</option>
                            <option value="Orders & Proforma Screen">Orders &amp; Proforma Screen</option>
                            <option value="Seller Dashboard">Seller Dashboard</option>
                          </select>
                        </div>

                        <div className="sm:col-span-2 space-y-1.5">
                          <label
                            htmlFor="adMediaUrl"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            Media URL or File Upload
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              id="adMediaUrl"
                              type="text"
                              value={adMediaUrl}
                              onChange={(e) => {
                                setAdMediaUrl(e.target.value);
                                if (e.target.value.trim()) setAdPreviewSrc(e.target.value.trim());
                              }}
                              placeholder="https://... or select file"
                              className="flex-1 h-10 px-3.5 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                            <label
                              htmlFor="adFileUpload"
                              className="h-10 px-3.5 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                            >
                              <span className="material-symbols-outlined text-lg">upload_file</span>
                              <span>Upload File</span>
                              <input
                                id="adFileUpload"
                                type="file"
                                accept="image/*,video/*"
                                onChange={handleFileUpload}
                                className="sr-only"
                              />
                            </label>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="adStartDate"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            Start Date &amp; Time
                          </label>
                          <input
                            id="adStartDate"
                            type="datetime-local"
                            value={adStartDate}
                            onChange={(e) => setAdStartDate(e.target.value)}
                            className="w-full h-10 px-3 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="adEndDate"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            End Date &amp; Time
                          </label>
                          <input
                            id="adEndDate"
                            type="datetime-local"
                            value={adEndDate}
                            onChange={(e) => setAdEndDate(e.target.value)}
                            className="w-full h-10 px-3 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="adCtaLabel"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            CTA Button Label (Optional)
                          </label>
                          <input
                            id="adCtaLabel"
                            type="text"
                            value={adCtaLabel}
                            onChange={(e) => setAdCtaLabel(e.target.value)}
                            placeholder="e.g. View Bulk Rates"
                            className="w-full h-10 px-3.5 rounded-2xl border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="adInternalRoute"
                            className="block text-xs font-semibold text-slate-900 dark:text-slate-200"
                          >
                            Internal Route Path
                          </label>
                          <input
                            id="adInternalRoute"
                            type="text"
                            value={adInternalRoute}
                            onChange={(e) => setAdInternalRoute(e.target.value)}
                            placeholder="/orders"
                            className="w-full h-10 px-3.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                            Status:
                          </span>
                          <div
                            className="inline-flex items-center p-1 rounded-lg bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200 dark:border-slate-800"
                            role="group"
                            aria-label="Ad status toggle"
                          >
                            {(['Active', 'Paused'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setAdStatusValue(st)}
                                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                                  adStatusValue === st
                                    ? 'bg-blue-600 text-white'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <span className="material-symbols-outlined text-lg">schedule_send</span>
                          <span>{editingAdId ? 'Update Scheduled Ad' : 'Save & Schedule Ad'}</span>
                        </button>
                      </div>
                    </form>

                    {/* Live Screen Placement Preview Card */}
                    <div className="xl:col-span-5 rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                          Live Screen Placement Preview
                        </h3>
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                          {adTargetScreen}
                        </span>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl p-3.5 space-y-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                          <span className="font-semibold">
                            Route: {adInternalRoute.trim() || '/'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              adStatusValue === 'Active'
                                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                            }`}
                          >
                            {adStatusValue}
                          </span>
                        </div>

                        <div className="relative rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl">
                          <div className="relative h-40 w-full bg-slate-200 dark:bg-slate-800">
                            <img
                              src={adPreviewSrc}
                              alt="In-platform ad placement preview"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
                            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500 text-slate-950 shadow-sm">
                              <span className="material-symbols-outlined text-sm">campaign</span>
                              In-Platform Ad
                            </span>
                            <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-900/80 text-white">
                              {adMediaType}
                            </span>
                            {adMediaType === 'Video Ad' && (
                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <div className="w-12 h-12 rounded-full bg-blue-600/90 text-white flex items-center justify-center shadow-lg">
                                  <span
                                    className="material-symbols-outlined text-2xl"
                                    style={{ fontVariationSettings: "'FILL' 1" }}
                                  >
                                    play_arrow
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="p-4 space-y-2.5">
                            <h4 className="text-base font-bold text-slate-900 dark:text-white">
                              {adTitle.trim() || 'Untitled Campaign'}
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              {adCopy.trim() || 'Add short promotional copy for this placement.'}
                            </p>
                            <div className="pt-1 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                                {formatShortWindow(adStartDate, adEndDate)}
                              </span>
                              {adCtaLabel.trim() ? (
                                <span className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                                  {adCtaLabel.trim()}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Scheduled & Active Platform Ads Table */}
                  <div className="rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <h3 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                        Scheduled &amp; Active Platform Ads
                      </h3>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                        {ads.length} {ads.length === 1 ? 'Campaign' : 'Campaigns'}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl/60">
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Ad Title &amp; Media Type
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Target Screen
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Scheduled Time Window
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Impressions &amp; Clicks
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Status
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400 text-right">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 text-xs">
                          {ads.map((campaign) => {
                            const isActiveOrScheduled =
                              campaign.status === 'Active' || campaign.status === 'Scheduled';
                            const win = formatWindow(campaign.startDate, campaign.endDate).split(' to ');
                            return (
                              <tr key={campaign.id}>
                                <td className="py-3.5 px-3 align-top">
                                  <div className="font-semibold text-slate-900 dark:text-white">
                                    {campaign.title}
                                  </div>
                                  <div className="text-slate-600 dark:text-slate-400">
                                    {campaign.mediaType} | {campaign.internalRoute}
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 align-top text-slate-900 dark:text-slate-200 whitespace-nowrap">
                                  {campaign.targetScreen}
                                </td>
                                <td className="py-3.5 px-3 align-top tabular-nums whitespace-nowrap">
                                  <div className="text-slate-900 dark:text-slate-200">
                                    Starts: {win[0]}
                                  </div>
                                  <div className="text-slate-600 dark:text-slate-400">
                                    Ends: {win[1]}
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 align-top tabular-nums whitespace-nowrap">
                                  <div className="font-semibold text-slate-900 dark:text-white">
                                    {campaign.impressions}
                                  </div>
                                  <div className="text-blue-600 dark:text-blue-400 font-medium">
                                    {campaign.clicksText}
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 align-top">
                                  {campaign.status === 'Active' && (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                                      Active
                                    </span>
                                  )}
                                  {campaign.status === 'Scheduled' && (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30">
                                      Scheduled
                                    </span>
                                  )}
                                  {campaign.status === 'Paused' && (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                                      Paused
                                    </span>
                                  )}
                                  {campaign.status === 'Expired' && (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                                      Expired
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-3 align-top text-right whitespace-nowrap space-x-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleEditAd(campaign)}
                                    className="px-2.5 py-1 rounded-lg border border-gray-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleAdStatus(campaign.id)}
                                    className={`px-2.5 py-1 rounded-2xl border text-xs font-semibold ${
                                      isActiveOrScheduled
                                        ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300'
                                        : 'border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300'
                                    }`}
                                  >
                                    {isActiveOrScheduled ? 'Pause' : 'Resume'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAd(campaign.id, campaign.title)}
                                    className="px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-semibold"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {/* TRANSPORT APPROVALS VIEW */}
              {activeNav === 'transport-approvals' && (
                <section id="transport-approvals" aria-label="Transport Approvals" className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <h1 className="text-[28px] leading-9 tracking-[-0.2px] font-bold text-slate-900 dark:text-white">
                        Transport Listing Approvals
                      </h1>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Review transporter submissions before they become available on the marketplace.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadPendingTransportServices()}
                      disabled={transportLoading}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-lg">refresh</span>
                      {transportLoading ? 'Refreshing...' : 'Refresh queue'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl p-5">
                      <p className="text-sm text-slate-500 dark:text-slate-400">Awaiting review</p>
                      <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {pendingTransportServices.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl p-5">
                      <p className="text-sm text-slate-500 dark:text-slate-400">Approval process</p>
                      <p className="mt-2 text-lg font-bold text-blue-600 dark:text-blue-400">Admin review</p>
                    </div>
                    <div className="rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl p-5">
                      <p className="text-sm text-slate-500 dark:text-slate-400">Public visibility</p>
                      <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">After publication</p>
                    </div>
                  </div>

                  {transportError && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300 flex items-start justify-between gap-3">
                      <span>{transportError}</span>
                      <button type="button" onClick={() => setTransportError(null)} aria-label="Dismiss error">
                        <span className="material-symbols-outlined">close</span>
                      </button>
                    </div>
                  )}

                  {transportLoading ? (
                    <div className="rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl p-12 text-center">
                      <span className="material-symbols-outlined animate-spin text-3xl text-blue-600">progress_activity</span>
                      <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading transport submissions...</p>
                    </div>
                  ) : pendingTransportServices.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl p-12 text-center">
                      <span className="material-symbols-outlined text-4xl text-slate-400">local_shipping</span>
                      <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">No pending transport listings</h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        New transporter submissions will appear here when they are submitted for approval.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {pendingTransportServices.map((service) => (
                        <article key={service.id} className="rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl p-5 sm:p-6 space-y-5">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{service.title}</h2>
                                <span className="rounded-full bg-amber-100 dark:bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                                  Pending approval
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Submitted {service.submitted_at
                                  ? new Date(service.submitted_at).toLocaleString()
                                  : new Date(service.created_at).toLocaleString()}
                              </p>
                            </div>
                            <span className="text-xs text-slate-400 font-mono break-all">ID: {service.id}</span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Vehicle</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{service.vehicle_type}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Capacity</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{service.capacity_tons} tonnes</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Transport rate</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">TZS {service.rate_tzs.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Origin</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{service.origin_region}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Destination</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{service.destination_region}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Estimated transit</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{service.estimated_transit}</p>
                            </div>
                          </div>

                          <div className="rounded-xl bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl/60 p-4">
                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Transport corridor</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{service.corridor_label}</p>
                            {service.description && (
                              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{service.description}</p>
                            )}
                          </div>

                          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                              Rejection reason (required only when rejecting)
                              <textarea
                                value={transportRejectReasons[service.id] ?? ''}
                                onChange={(event) =>
                                  setTransportRejectReasons((current) => ({
                                    ...current,
                                    [service.id]: event.target.value,
                                  }))
                                }
                                rows={2}
                                placeholder="Explain what the transporter needs to correct..."
                                className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </label>
                            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                              <button
                                type="button"
                                disabled={transportActionId === service.id}
                                onClick={() => void handleTransportReview(service.id, false)}
                                className="rounded-xl border border-red-200 dark:border-red-900/60 px-4 py-2.5 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
                              >
                                Reject listing
                              </button>
                              <button
                                type="button"
                                disabled={transportActionId === service.id}
                                onClick={() => void handleTransportReview(service.id, true)}
                                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                              >
                                {transportActionId === service.id ? 'Processing...' : 'Approve listing'}
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
              {/* AUDIT LOGS VIEW */}
              {activeNav === 'audit-logs' && (
                <section id="audit-logs" aria-label="Audit Logs" className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <h1 className="text-[28px] leading-9 tracking-[-0.2px] font-bold text-slate-900 dark:text-white">
                        Platform Audit Logs
                      </h1>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Immutable trail of verification approvals, escrow releases, and ad banner
                        scheduling actions.
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold tabular-nums bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30 self-start sm:self-auto">
                      Synced ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ EAT
                    </span>
                  </div>

                  <div className="rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl backdrop-blur-md p-6">
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl/60">
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Timestamp (EAT)
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Operator
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Action
                            </th>
                            <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Target Reference
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 text-xs">
                          {AUDIT_LOGS.map((entry) => (
                            <tr key={entry.id}>
                              <td className="py-3 px-3 tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {entry.timestamp}
                              </td>
                              <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                                {entry.operator}
                              </td>
                              <td className="py-3 px-3 text-slate-900 dark:text-slate-200">
                                {entry.action}
                              </td>
                              <td
                                className={`py-3 px-3 tabular-nums ${
                                  entry.isAlert
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-blue-600 dark:text-blue-400'
                                }`}
                              >
                                {entry.target}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}
            </div>
          </main>
        </div>

        {/* Toast Banner */}
        {toastMsg && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl px-4 py-3 shadow-lg flex items-center gap-3"
          >
            <span className="material-symbols-outlined text-blue-600 dark:text-blue-400 text-xl">
              check_circle
            </span>
            <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{toastMsg}</p>
          </div>
        )}

        {/* Action Modal */}
        {modal.open && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-white/70 dark:border-white/10 bg-white/55 dark:bg-[#182235]/55 backdrop-blur-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg leading-6 font-semibold text-slate-900 dark:text-white">
                  {modal.title}
                </h3>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close modal"
                  className="p-1 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <span className="material-symbols-outlined text-xl">close</span>
                </button>
              </div>
              {modal.settlementBreakdown ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg bg-slate-100 dark:bg-slate-800/70 p-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Order reference</p>
                      <p className="mt-1 font-semibold text-slate-900 dark:text-white break-all">
                        {modal.settlementBreakdown.orderReference}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-100 dark:bg-slate-800/70 p-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Supplier</p>
                      <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                        {modal.settlementBreakdown.supplierName}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-100 dark:bg-slate-800">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                            Payment breakdown
                          </th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-700 dark:text-slate-200">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {modal.settlementBreakdown.rows.map((item) => (
                          <tr key={item.label}>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              {item.label}
                            </td>
                            <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                              {item.amount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-50 dark:bg-slate-800/70">
                        <tr>
                          <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                            Total settlement
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                            {modal.settlementBreakdown.total}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <div className="rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3">
                    <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                      SIMULATION ONLY ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â NO REAL MONEY TRANSFERRED
                    </p>
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      No actual payout was made. Escrow remains held pending the proper release process.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums whitespace-pre-line">
                  {modal.body}
                </p>
              )}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="h-9 px-4 rounded-lg border border-gray-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    if (modal.primaryText !== 'Close') {
                      triggerToast(`${modal.primaryText} action recorded.`);
                    }
                  }}
                  className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  {modal.primaryText}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
