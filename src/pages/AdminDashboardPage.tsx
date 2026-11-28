import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  Clock,
  CreditCard,
  Edit3,
  FileText,
  Globe,
  Heart,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Minus,
  Plus,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { Button, Card, Input, Modal, Textarea } from '../components/ui/Primitives';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  DEFAULT_LISTING_FEE_INR,
  DEFAULT_PAYMENT_INSTRUCTIONS,
  formatInr,
  normalizeListingFee,
  stepListingFee,
} from '../utils/paymentHelpers';
import type {
  AdminLog,
  BiodataProfile,
  HomepageContent,
  PaymentConfig,
  PaymentRecord,
  ProfileReport,
  SuccessStory,
} from '../types/matrimonial';

type AdminTab =
  | 'overview'
  | 'members'
  | 'brides'
  | 'grooms'
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'reported'
  | 'payments'
  | 'interests'
  | 'support'
  | 'stories'
  | 'homepage'
  | 'categories'
  | 'notifications'
  | 'settings';

type AdminMember = BiodataProfile & { email: string; mobile: string; registeredAt: string };

export function AdminDashboardPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, adminLogin, adminClaim, logout } = useAuth();
  const { t, trValue } = useLanguage();
  const { showToast } = useToast();

  // Admin auth gate state
  const [claimStatus, setClaimStatus] = useState<{ claimed: boolean; envConfigured: boolean } | null>(null);
  const [claimForm, setClaimForm] = useState({ fullName: 'Chief Concierge Administrator', email: 'concierge@vivah.com', passcode: '' });
  const [adminPasscode, setAdminPasscode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Admin dashboard state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [metrics, setMetrics] = useState<Record<string, number>>({});
  const [charts, setCharts] = useState<{
    religionBreakdown: Array<{ label: string; value: number }>;
    statusBreakdown: Array<{ label: string; value: number }>;
  }>({ religionBreakdown: [], statusBreakdown: [] });
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [reports, setReports] = useState<ProfileReport[]>([]);
  const [interests, setInterests] = useState<Array<{ id: number; sender_name: string; receiver_name: string; status: string; created_at: string }>>([]);
  const [supportMessages, setSupportMessages] = useState<Array<{ id: number; name: string; email: string; subject: string; message: string; status: string; admin_reply?: string }>>([]);
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [homepageContent, setHomepageContent] = useState<HomepageContent | null>(null);
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [chatbotEnabled, setChatbotEnabled] = useState(true);
  const [togglingChatbot, setTogglingChatbot] = useState(false);
  const [fallingRosesEnabled, setFallingRosesEnabled] = useState(true);
  const [togglingRoses, setTogglingRoses] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({
    feeInr: DEFAULT_LISTING_FEE_INR,
    instructions: DEFAULT_PAYMENT_INSTRUCTIONS,
  });
  const [feeDraft, setFeeDraft] = useState(String(DEFAULT_LISTING_FEE_INR));
  const [noteDraft, setNoteDraft] = useState(DEFAULT_PAYMENT_INSTRUCTIONS);
  const [savingFee, setSavingFee] = useState(false);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [totalRevenueInr, setTotalRevenueInr] = useState(0);

  const [memberSearch, setMemberSearch] = useState('');
  const [inspectProfile, setInspectProfile] = useState<AdminMember | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editDraft, setEditDraft] = useState({ fullName: '', occupation: '', workLocation: '', about: '' });

  const [newStory, setNewStory] = useState({
    coupleNames: '',
    location: '',
    weddingDate: '2026',
    quote: '',
    story: '',
  });
  const [broadcast, setBroadcast] = useState({ title: '', body: '' });
  const [newCategoryInput, setNewCategoryInput] = useState('');

  useEffect(() => {
    apiFetch<{ claimed: boolean; envConfigured: boolean }>('/api/auth/admin/status')
      .then(setClaimStatus)
      .catch(() => setClaimStatus({ claimed: true, envConfigured: false }));
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    try {
      const [ov, mem, rep, intRes, sup, st, cms, lg, settingsRes, payRes] = await Promise.all([
        apiFetch<{ metrics: Record<string, number>; charts: typeof charts }>('/api/admin/overview'),
        apiFetch<{ members: AdminMember[] }>('/api/admin/members'),
        apiFetch<{ reports: ProfileReport[] }>('/api/admin/reports'),
        apiFetch<{ interests: typeof interests }>('/api/admin/interests'),
        apiFetch<{ messages: typeof supportMessages }>('/api/admin/support'),
        apiFetch<{ stories: SuccessStory[] }>('/api/admin/stories'),
        apiFetch<{ content: HomepageContent }>('/api/admin/content'),
        apiFetch<{ logs: AdminLog[] }>('/api/admin/logs'),
        apiFetch<{ chatbotEnabled: boolean; fallingRosesEnabled?: boolean; paymentConfig?: PaymentConfig }>(
          '/api/admin/settings'
        ),
        apiFetch<{ payments: PaymentRecord[]; totalRevenueInr: number }>('/api/admin/payments'),
      ]);
      setMetrics(ov.metrics);
      setCharts(ov.charts);
      setMembers(mem.members);
      setReports(rep.reports);
      setInterests(intRes.interests);
      setSupportMessages(sup.messages);
      setStories(st.stories);
      setHomepageContent(cms.content);
      setLogs(lg.logs);
      setChatbotEnabled(settingsRes.chatbotEnabled);
      setFallingRosesEnabled(settingsRes.fallingRosesEnabled !== false);
      if (settingsRes.paymentConfig) {
        setPaymentConfig(settingsRes.paymentConfig);
        setFeeDraft(String(settingsRes.paymentConfig.feeInr));
        setNoteDraft(settingsRes.paymentConfig.instructions);
      }
      setPayments(payRes.payments);
      setTotalRevenueInr(payRes.totalRevenueInr);
    } catch {
      showToast('Failed to load administrator data.', 'error');
    }
  }, [user, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAdminClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      await adminClaim(claimForm);
      showToast('Administrator console configured and signed in.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Claim failed.', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      await adminLogin(adminPasscode);
      showToast('Signed in to Administrator Console.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid administrator passcode.', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const moderateProfile = async (
    id: number,
    action: 'APPROVE' | 'REJECT' | 'REQUEST_CORRECTIONS' | 'TOGGLE_VERIFY' | 'TOGGLE_FEATURE' | 'EDIT_FIELDS',
    extra?: { reason?: string; edits?: Record<string, string> }
  ) => {
    try {
      await apiFetch(`/api/admin/profiles/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ action, ...extra }),
      });
      showToast('Moderation update saved.', 'success');
      setInspectProfile(null);
      setRejectReason('');
      loadAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const setAccountStatus = async (userId: number, status: 'ACTIVE' | 'SUSPENDED') => {
    try {
      await apiFetch(`/api/admin/members/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Member account updated to ${status}.`, 'success');
      loadAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const deleteProfile = async (id: number) => {
    try {
      await apiFetch(`/api/admin/profiles/${id}`, { method: 'DELETE' });
      showToast('Profile permanently removed.', 'info');
      setInspectProfile(null);
      loadAdminData();
    } catch {
      showToast('Unable to remove profile.', 'error');
    }
  };

  const saveHomepageContent = async (updated: HomepageContent) => {
    try {
      const res = await apiFetch<{ content: HomepageContent }>('/api/admin/content', {
        method: 'PUT',
        body: JSON.stringify({ content: updated }),
      });
      setHomepageContent(res.content);
      showToast('Homepage configuration saved.', 'success');
      loadAdminData();
    } catch {
      showToast('Failed to save homepage configuration.', 'error');
    }
  };

  const handleToggleChatbot = async () => {
    const nextState = !chatbotEnabled;
    setTogglingChatbot(true);
    try {
      const res = await apiFetch<{ chatbotEnabled: boolean }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ chatbotEnabled: nextState }),
      });
      setChatbotEnabled(res.chatbotEnabled);
      showToast(
        res.chatbotEnabled ? t('admin.chatbotOn') : t('admin.chatbotOff'),
        'success'
      );
      loadAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update chatbot setting.', 'error');
    } finally {
      setTogglingChatbot(false);
    }
  };

  const handleToggleFallingRoses = async () => {
    const nextState = !fallingRosesEnabled;
    setTogglingRoses(true);
    try {
      const res = await apiFetch<{ fallingRosesEnabled: boolean }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ fallingRosesEnabled: nextState }),
      });
      setFallingRosesEnabled(res.fallingRosesEnabled);
      showToast(res.fallingRosesEnabled ? t('admin.rosesOn') : t('admin.rosesOff'), 'success');
      loadAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update falling roses setting.', 'error');
    } finally {
      setTogglingRoses(false);
    }
  };

  const handleSaveListingFee = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const check = normalizeListingFee(feeDraft);
    if (!check.valid) {
      showToast(check.error || 'Please enter a valid listing fee.', 'error');
      return;
    }
    setSavingFee(true);
    try {
      const res = await apiFetch<{ paymentConfig: PaymentConfig }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          listingFeeInr: check.feeInr,
          paymentInstructions: noteDraft,
        }),
      });
      setPaymentConfig(res.paymentConfig);
      setFeeDraft(String(res.paymentConfig.feeInr));
      setNoteDraft(res.paymentConfig.instructions);
      showToast(
        res.paymentConfig.feeInr === 0
          ? t('admin.feeComplimentary')
          : `${t('admin.feeTitle')}: ${formatInr(res.paymentConfig.feeInr)}`,
        'success'
      );
      loadAdminData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update listing fee.', 'error');
    } finally {
      setSavingFee(false);
    }
  };

  const adjustFeeBy = (delta: number) => {
    const current = Number(feeDraft);
    const next = stepListingFee(Number.isFinite(current) ? current : paymentConfig.feeInr, delta);
    setFeeDraft(String(next));
  };

  // If not signed in as ADMIN, render dedicated Admin Auth gate
  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-[#FAF8F4]">
        <Card className="w-full max-w-md p-8 space-y-6">
          <div className="space-y-2 text-center">
            <Lock className="w-8 h-8 text-[#641E32] mx-auto" />
            <h1 className="font-serif text-3xl font-semibold text-[#252525]">
              {t('admin.console')}
            </h1>
            <p className="text-xs text-[#77716D]">
              {t('admin.restrictedNote')}
            </p>
          </div>

          {claimStatus && !claimStatus.claimed ? (
            <form onSubmit={handleAdminClaim} className="space-y-4">
              <div className="p-3 rounded-lg bg-[#F9F4EB] border border-[#E5D3B3] text-xs text-[#5A4728]">
                {t('admin.firstRun')}
              </div>
              <Input
                label={t('auth.fullName')}
                required
                value={claimForm.fullName}
                onChange={(e) => setClaimForm((p) => ({ ...p, fullName: e.target.value }))}
              />
              <Input
                label={t('auth.email')}
                type="email"
                required
                value={claimForm.email}
                onChange={(e) => setClaimForm((p) => ({ ...p, email: e.target.value }))}
              />
              <Input
                label={t('admin.passcodeLabel')}
                type="password"
                minLength={8}
                required
                value={claimForm.passcode}
                onChange={(e) => setClaimForm((p) => ({ ...p, passcode: e.target.value }))}
                placeholder={t('admin.passcodePlaceholder')}
              />
              <Button type="submit" className="w-full" disabled={authBusy}>
                {authBusy ? t('admin.verifying') : t('admin.enterConsole')}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <Input
                label={t('admin.passcodeLabel')}
                type="password"
                required
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                placeholder={t('admin.passcodePlaceholder')}
              />
              <Button type="submit" className="w-full" disabled={authBusy}>
                {authBusy ? t('admin.verifying') : t('admin.enterConsole')}
              </Button>
            </form>
          )}

          <div className="text-center">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-xs text-[#77716D] hover:text-[#641E32]"
            >
              {t('admin.returnHome')}
            </button>
          </div>
        </Card>
      </div>
    );
  }

  const sidebarItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'overview', label: t('admin.tabOverview'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'members', label: t('admin.tabMembers'), icon: <Users className="w-4 h-4" />, count: members.length },
    { id: 'brides', label: t('admin.tabBrides'), icon: <Users className="w-4 h-4" /> },
    { id: 'grooms', label: t('admin.tabGrooms'), icon: <Users className="w-4 h-4" /> },
    { id: 'pending', label: t('admin.tabPending'), icon: <Clock className="w-4 h-4" />, count: metrics.pendingApprovals },
    { id: 'verified', label: t('admin.tabVerified'), icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'rejected', label: t('admin.tabRejected'), icon: <UserX className="w-4 h-4" /> },
    { id: 'reported', label: t('admin.tabReported'), icon: <AlertTriangle className="w-4 h-4" />, count: metrics.reportedAccounts },
    { id: 'payments', label: t('admin.tabPayments'), icon: <CreditCard className="w-4 h-4" />, count: payments.length },
    { id: 'interests', label: t('admin.tabInterests'), icon: <Heart className="w-4 h-4" /> },
    { id: 'support', label: t('admin.tabSupport'), icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'stories', label: t('admin.tabStories'), icon: <BookOpen className="w-4 h-4" /> },
    { id: 'homepage', label: t('admin.tabHomepage'), icon: <Globe className="w-4 h-4" /> },
    { id: 'categories', label: t('admin.tabCategories'), icon: <Layers className="w-4 h-4" /> },
    { id: 'notifications', label: t('admin.tabNotifications'), icon: <Bell className="w-4 h-4" /> },
    { id: 'settings', label: t('admin.tabSettings'), icon: <Sliders className="w-4 h-4" /> },
  ];

  const filteredMembers = members.filter((m) => {
    if (tab === 'brides' && m.gender !== 'Bride') return false;
    if (tab === 'grooms' && m.gender !== 'Groom') return false;
    if (tab === 'pending' && m.status !== 'PENDING' && m.status !== 'CORRECTIONS_NEEDED') return false;
    if (tab === 'verified' && !m.verified) return false;
    if (tab === 'rejected' && m.status !== 'REJECTED') return false;
    if (memberSearch.trim()) {
      const q = memberSearch.toLowerCase();
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.workLocation.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const isMemberTableTab = ['members', 'brides', 'grooms', 'pending', 'verified', 'rejected'].includes(tab);
  const maxStatusVal = Math.max(1, ...charts.statusBreakdown.map((c) => c.value));
  const maxRelVal = Math.max(1, ...charts.religionBreakdown.map((c) => c.value));
  const activeTabLabel = sidebarItems.find((i) => i.id === tab)?.label || tab;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Admin Sidebar */}
        <aside className="lg:col-span-3">
          <Card className="p-4">
            <div className="px-2 pb-3 mb-3 border-b border-[#EFE9E0] flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#641E32] font-semibold">
                  {t('admin.governance')}
                </p>
                <p className="font-serif text-xl font-semibold">{t('admin.shortTitle')}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await logout();
                  onNavigate('/');
                }}
              >
                {t('admin.exit')}
              </Button>
            </div>
            <nav aria-label="Admin sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
              {sidebarItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    tab === item.id
                      ? 'bg-[#641E32] text-[#FAF8F4]'
                      : 'text-[#4A4440] hover:bg-[#F3EEE6]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="tabular-nums opacity-85">{item.count}</span>
                  )}
                </button>
              ))}
            </nav>
          </Card>
        </aside>

        {/* Admin Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-semibold">{t('admin.overviewTitle')}</h1>
                <p className="text-sm text-[#77716D]">
                  {t('admin.overviewSub')}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: t('admin.kpiTotalMembers'), val: metrics.totalMembers ?? 0 },
                  { label: t('admin.kpiTotalBrides'), val: metrics.totalBrides ?? 0 },
                  { label: t('admin.kpiTotalGrooms'), val: metrics.totalGrooms ?? 0 },
                  { label: t('admin.kpiPending'), val: metrics.pendingApprovals ?? 0 },
                  { label: t('admin.kpiApproved'), val: metrics.approvedProfiles ?? 0 },
                  { label: t('admin.kpiRejected'), val: metrics.rejectedProfiles ?? 0 },
                  { label: t('admin.kpiNew7d'), val: metrics.newRegistrations ?? 0 },
                  { label: t('admin.kpiReports'), val: metrics.reportedAccounts ?? 0 },
                ].map((k) => (
                  <Card key={k.label} className="p-4">
                    <span className="text-xs text-[#77716D]">{k.label}</span>
                    <p className="font-serif text-3xl font-semibold tabular-nums mt-1">{k.val}</p>
                  </Card>
                ))}
              </div>

              {/* Homepage AI Chatbot Quick Control */}
              <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#DFD5C7]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-serif text-xl font-semibold text-[#252525]">
                      {t('admin.chatbotTitle')}
                    </h2>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                        chatbotEnabled
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#F3EEE6] text-[#77716D] border border-[#E2D9CC]'
                      }`}
                    >
                      {chatbotEnabled ? t('admin.chatbotOn') : t('admin.chatbotOff')}
                    </span>
                  </div>
                  <p className="text-xs text-[#77716D]">{t('admin.chatbotDesc')}</p>
                </div>
                <Button
                  type="button"
                  role="switch"
                  aria-checked={chatbotEnabled}
                  variant={chatbotEnabled ? 'outline' : 'primary'}
                  size="sm"
                  disabled={togglingChatbot}
                  onClick={handleToggleChatbot}
                  className="shrink-0"
                >
                  {chatbotEnabled ? t('admin.chatbotTurnOff') : t('admin.chatbotTurnOn')}
                </Button>
              </Card>

              {/* Homepage Falling Roses Quick Control */}
              <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#DFD5C7]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-serif text-xl font-semibold text-[#252525]">
                      {t('admin.rosesTitle')}
                    </h2>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                        fallingRosesEnabled
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#F3EEE6] text-[#77716D] border border-[#E2D9CC]'
                      }`}
                    >
                      {fallingRosesEnabled ? t('admin.rosesOn') : t('admin.rosesOff')}
                    </span>
                  </div>
                  <p className="text-xs text-[#77716D]">{t('admin.rosesDesc')}</p>
                </div>
                <Button
                  type="button"
                  data-testid="admin-roses-toggle-overview"
                  role="switch"
                  aria-checked={fallingRosesEnabled}
                  variant={fallingRosesEnabled ? 'outline' : 'primary'}
                  size="sm"
                  disabled={togglingRoses}
                  onClick={handleToggleFallingRoses}
                  className="shrink-0"
                >
                  {fallingRosesEnabled ? t('admin.rosesTurnOff') : t('admin.rosesTurnOn')}
                </Button>
              </Card>

              {/* Step 8 Biodata Listing Fee Control Card */}
              <Card className="p-5 border-[#DFD5C7]">
                <form onSubmit={handleSaveListingFee} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="font-serif text-xl font-semibold text-[#252525] flex items-center gap-2">
                          <IndianRupee className="w-4 h-4 text-[#641E32]" />
                          <span>{t('admin.feeTitle')}</span>
                        </h2>
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F9F4EB] text-[#641E32] border border-[#E5D3B3] tabular-nums">
                          {paymentConfig.feeInr === 0 ? t('admin.feeComplimentary') : formatInr(paymentConfig.feeInr)}
                        </span>
                      </div>
                      <p className="text-xs text-[#77716D]">{t('admin.feeDesc')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-5 space-y-1.5">
                      <label htmlFor="overview-listing-fee" className="block text-xs font-medium text-[#5A544F]">
                        {t('admin.feeAmountLabel')}
                      </label>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => adjustFeeBy(-100)}
                          aria-label={t('admin.feeDecrease')}
                        >
                          <Minus className="w-3.5 h-3.5" /> ₹100
                        </Button>
                        <input
                          id="overview-listing-fee"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          value={feeDraft}
                          onChange={(e) => setFeeDraft(e.target.value)}
                          className="w-full rounded-lg border border-[#DCD4C8] bg-white px-3 py-2 text-sm text-[#252525] tabular-nums focus:outline-none focus:border-[#641E32]"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => adjustFeeBy(100)}
                          aria-label={t('admin.feeIncrease')}
                        >
                          <Plus className="w-3.5 h-3.5" /> ₹100
                        </Button>
                      </div>
                    </div>
                    <div className="md:col-span-5">
                      <Input
                        label={t('admin.feeNoteLabel')}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Button type="submit" className="w-full" disabled={savingFee}>
                        {savingFee ? t('admin.feeSaving') : t('admin.feeSave')}
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>

              {/* Interactive SVG Analytics Charts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#641E32]" />
                      {t('admin.chartModeration')}
                    </h2>
                  </div>
                  <div className="space-y-3">
                    {charts.statusBreakdown.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span>{trValue(item.label)}</span>
                          <span className="font-medium">{item.value}</span>
                        </div>
                        <div className="h-2.5 bg-[#EFE9E0] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#641E32] rounded-full transition-all duration-500"
                            style={{ width: `${(item.value / maxStatusVal) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6 space-y-4">
                  <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#C5A46D]" />
                    {t('admin.chartHeritage')}
                  </h2>
                  <div className="space-y-3">
                    {charts.religionBreakdown.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span>{trValue(item.label)}</span>
                          <span className="font-medium">{item.value}</span>
                        </div>
                        <div className="h-2.5 bg-[#EFE9E0] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#C5A46D] rounded-full transition-all duration-500"
                            style={{ width: `${(item.value / maxRelVal) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {isMemberTableTab && (
            <Card className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h1 className="font-serif text-3xl font-semibold">
                  {activeTabLabel}
                </h1>
                <input
                  type="search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder={t('admin.searchMembers')}
                  className="rounded-lg border border-[#DCD4C8] px-3.5 py-2 text-sm w-full sm:w-64"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EFE9E0] text-xs text-[#77716D]">
                    <tr>
                      <th className="py-3 pr-4">{t('admin.colMember')}</th>
                      <th className="py-3 pr-4">{t('admin.colType')}</th>
                      <th className="py-3 pr-4">{t('admin.colLocation')}</th>
                      <th className="py-3 pr-4">{t('admin.colStatus')}</th>
                      <th className="py-3 pr-4">{t('admin.colAccount')}</th>
                      <th className="py-3 text-right">{t('admin.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EEE6]">
                    {filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-[#FAF8F4]">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#252525]">
                            {m.fullName} {m.verified ? `· ${t('detail.verified')}` : ''}
                          </p>
                          <p className="text-xs text-[#77716D]">
                            {m.isDemo ? t('detail.curatedSample') : m.email}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs">{trValue(m.gender)}</td>
                        <td className="py-3 pr-4 text-xs">{m.workLocation ? trValue(m.workLocation) : '—'}</td>
                        <td className="py-3 pr-4 text-xs font-medium">
                          <span>{trValue(m.status)}</span>
                          {!m.isDemo && (
                            <span
                              className={`block text-[11px] font-normal tabular-nums ${
                                m.paymentStatus === 'PAID' ? 'text-[#065F46]' : 'text-[#9E958C]'
                              }`}
                            >
                              {m.paymentStatus === 'PAID'
                                ? `${t('admin.paymentPaid')} ${formatInr(m.paymentAmount || 0)}`
                                : t('admin.paymentUnpaid')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs">{trValue(m.accountStatus || 'ACTIVE')}</td>
                        <td className="py-3 text-right whitespace-nowrap space-x-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setInspectProfile(m);
                              setEditDraft({
                                fullName: m.fullName,
                                occupation: m.occupation,
                                workLocation: m.workLocation,
                                about: m.about,
                              });
                            }}
                          >
                            {t('admin.reviewBtn')}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredMembers.length === 0 && (
                  <p className="text-sm text-[#77716D] py-8 text-center">{t('admin.noRecords')}</p>
                )}
              </div>
            </Card>
          )}

          {tab === 'reported' && (
            <Card className="p-6 space-y-4">
              <h1 className="font-serif text-3xl font-semibold">{t('admin.tabReported')}</h1>
              {reports.length === 0 ? (
                <p className="text-sm text-[#77716D]">{t('admin.noRecords')}</p>
              ) : (
                <div className="divide-y divide-[#EFE9E0]">
                  {reports.map((r) => (
                    <div key={r.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#252525]">
                          {r.targetName} · {r.reason}
                        </p>
                        <p className="text-xs text-[#77716D]">
                          {r.reporterName} · {trValue(r.status)}
                        </p>
                        <p className="text-xs text-[#4A4440] mt-1">{r.details}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await apiFetch(`/api/admin/reports/${r.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'RESOLVED' }),
                            });
                            loadAdminData();
                          }}
                        >
                          {trValue('RESOLVED')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === 'interests' && (
            <Card className="p-6 space-y-4">
              <h1 className="font-serif text-3xl font-semibold">{t('admin.tabInterests')}</h1>
              {interests.length === 0 ? (
                <p className="text-sm text-[#77716D]">{t('admin.noRecords')}</p>
              ) : (
                <div className="divide-y divide-[#EFE9E0] text-sm">
                  {interests.map((i) => (
                    <div key={i.id} className="py-3 flex items-center justify-between">
                      <span>
                        <strong>{i.sender_name}</strong> → <strong>{i.receiver_name}</strong>
                      </span>
                      <span className="text-xs text-[#77716D]">{trValue(i.status)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === 'support' && (
            <Card className="p-6 space-y-4">
              <h1 className="font-serif text-3xl font-semibold">{t('admin.tabSupport')}</h1>
              {supportMessages.length === 0 ? (
                <p className="text-sm text-[#77716D]">{t('admin.noRecords')}</p>
              ) : (
                <div className="divide-y divide-[#EFE9E0]">
                  {supportMessages.map((msg) => (
                    <div key={msg.id} className="py-4 space-y-2">
                      <div className="flex justify-between">
                        <p className="font-medium text-sm">
                          {msg.name} ({msg.email}) — {msg.subject}
                        </p>
                        <span className="text-xs text-[#77716D]">{trValue(msg.status)}</span>
                      </div>
                      <p className="text-xs text-[#4A4440]">{msg.message}</p>
                      {msg.status === 'NEW' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await apiFetch(`/api/admin/support/${msg.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'REPLIED', adminReply: 'Responded via concierge desk.' }),
                            });
                            loadAdminData();
                          }}
                        >
                          {trValue('REPLIED')}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === 'stories' && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <h1 className="font-serif text-3xl font-semibold">{t('admin.tabStories')}</h1>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiFetch('/api/admin/stories', {
                      method: 'POST',
                      body: JSON.stringify(newStory),
                    });
                    setNewStory({ coupleNames: '', location: '', weddingDate: '2026', quote: '', story: '' });
                    showToast('Success story published.', 'success');
                    loadAdminData();
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                >
                  <Input
                    label="Couple Names"
                    required
                    value={newStory.coupleNames}
                    onChange={(e) => setNewStory((p) => ({ ...p, coupleNames: e.target.value }))}
                  />
                  <Input
                    label="Wedding Location"
                    value={newStory.location}
                    onChange={(e) => setNewStory((p) => ({ ...p, location: e.target.value }))}
                  />
                  <Input
                    label="Wedding Date"
                    value={newStory.weddingDate}
                    onChange={(e) => setNewStory((p) => ({ ...p, weddingDate: e.target.value }))}
                  />
                  <Input
                    label="Pull Quote"
                    value={newStory.quote}
                    onChange={(e) => setNewStory((p) => ({ ...p, quote: e.target.value }))}
                  />
                  <div className="sm:col-span-2">
                    <Textarea
                      label="Their Story"
                      rows={3}
                      required
                      value={newStory.story}
                      onChange={(e) => setNewStory((p) => ({ ...p, story: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Button type="submit">{t('admin.publishStory')}</Button>
                  </div>
                </form>
              </Card>

              <Card className="p-6 divide-y divide-[#EFE9E0]">
                {stories.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-serif text-lg font-semibold">{s.coupleNames}</p>
                      <p className="text-xs text-[#77716D]">
                        {s.location} · {s.weddingDate}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await apiFetch(`/api/admin/stories/${s.id}`, { method: 'DELETE' });
                        loadAdminData();
                      }}
                    >
                      <Trash2 className="w-4 h-4 text-[#DC2626]" />
                    </Button>
                  </div>
                ))}
              </Card>
            </div>
          )}

          {tab === 'homepage' && homepageContent && (
            <Card className="p-6 space-y-5">
              <h1 className="font-serif text-3xl font-semibold">{t('admin.tabHomepage')}</h1>
              <Input
                label="Hero Headline"
                value={homepageContent.heroTitle}
                onChange={(e) =>
                  setHomepageContent((p) => (p ? { ...p, heroTitle: e.target.value } : p))
                }
              />
              <Textarea
                label="Hero Subtitle"
                rows={2}
                value={homepageContent.heroSubtitle}
                onChange={(e) =>
                  setHomepageContent((p) => (p ? { ...p, heroSubtitle: e.target.value } : p))
                }
              />
              <Input
                label="Hero Image Path"
                value={homepageContent.heroImage}
                onChange={(e) =>
                  setHomepageContent((p) => (p ? { ...p, heroImage: e.target.value } : p))
                }
              />
              <Input
                label="Promotional Section Title"
                value={homepageContent.promoTitle}
                onChange={(e) =>
                  setHomepageContent((p) => (p ? { ...p, promoTitle: e.target.value } : p))
                }
              />
              <Textarea
                label="Promotional Subtitle"
                rows={2}
                value={homepageContent.promoSubtitle}
                onChange={(e) =>
                  setHomepageContent((p) => (p ? { ...p, promoSubtitle: e.target.value } : p))
                }
              />
              <Button type="button" onClick={() => saveHomepageContent(homepageContent)}>
                {t('admin.saveHomepage')}
              </Button>
            </Card>
          )}

          {tab === 'categories' && homepageContent && (
            <Card className="p-6 space-y-5">
              <h1 className="font-serif text-3xl font-semibold">{t('admin.tabCategories')}</h1>
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#5A544F]">{t('browse.religion')}</p>
                <div className="flex flex-wrap gap-2">
                  {homepageContent.categories.religions.map((r) => (
                    <span key={r} className="inline-flex items-center gap-2 bg-[#F3EEE6] px-3 py-1.5 rounded-md text-xs">
                      {trValue(r)}
                      <button
                        type="button"
                        onClick={() => {
                          const updated = {
                            ...homepageContent,
                            categories: {
                              ...homepageContent.categories,
                              religions: homepageContent.categories.religions.filter((x) => x !== r),
                            },
                          };
                          saveHomepageContent(updated);
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 max-w-sm">
                  <input
                    type="text"
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                    placeholder={t('browse.religion')}
                    className="flex-1 rounded-lg border border-[#DCD4C8] px-3 py-2 text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (!newCategoryInput.trim()) return;
                      const updated = {
                        ...homepageContent,
                        categories: {
                          ...homepageContent.categories,
                          religions: [...homepageContent.categories.religions, newCategoryInput.trim()],
                        },
                      };
                      setNewCategoryInput('');
                      saveHomepageContent(updated);
                    }}
                  >
                    {t('wizard.addBtn')}
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {tab === 'notifications' && (
            <Card className="p-6 space-y-4">
              <h1 className="font-serif text-3xl font-semibold">{t('admin.tabNotifications')}</h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await apiFetch<{ sentCount: number }>('/api/admin/notifications/broadcast', {
                    method: 'POST',
                    body: JSON.stringify(broadcast),
                  });
                  showToast(`Notification sent to ${res.sentCount} active member(s).`, 'success');
                  setBroadcast({ title: '', body: '' });
                }}
                className="space-y-4 max-w-lg"
              >
                <Input
                  label="Announcement Title"
                  required
                  value={broadcast.title}
                  onChange={(e) => setBroadcast((p) => ({ ...p, title: e.target.value }))}
                />
                <Textarea
                  label="Message Body"
                  rows={3}
                  required
                  value={broadcast.body}
                  onChange={(e) => setBroadcast((p) => ({ ...p, body: e.target.value }))}
                />
                <Button type="submit">{t('admin.sendAnnouncement')}</Button>
              </form>
            </Card>
          )}

          {tab === 'payments' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-5">
                  <span className="text-xs text-[#77716D]">{t('admin.feeTitle')}</span>
                  <p className="font-serif text-3xl font-semibold text-[#641E32] tabular-nums mt-1">
                    {paymentConfig.feeInr === 0 ? t('admin.feeComplimentary') : formatInr(paymentConfig.feeInr)}
                  </p>
                </Card>
                <Card className="p-5">
                  <span className="text-xs text-[#77716D]">{t('admin.kpiPaidProfiles')}</span>
                  <p className="font-serif text-3xl font-semibold tabular-nums mt-1">{payments.length}</p>
                </Card>
                <Card className="p-5">
                  <span className="text-xs text-[#77716D]">{t('admin.kpiTotalRevenue')}</span>
                  <p className="font-serif text-3xl font-semibold tabular-nums mt-1">{formatInr(totalRevenueInr)}</p>
                </Card>
              </div>

              <Card className="p-6 space-y-4">
                <div>
                  <h1 className="font-serif text-3xl font-semibold">{t('admin.paymentsTitle')}</h1>
                  <p className="text-xs text-[#77716D]">{t('admin.paymentsSub')}</p>
                </div>
                {payments.length === 0 ? (
                  <p className="text-sm text-[#77716D] py-6">{t('admin.noRecords')}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#EFE9E0] text-xs text-[#77716D]">
                        <tr>
                          <th className="py-3 pr-4">{t('admin.colMember')}</th>
                          <th className="py-3 pr-4">{t('admin.colPaymentRef')}</th>
                          <th className="py-3 pr-4">{t('admin.colMethod')}</th>
                          <th className="py-3 pr-4">{t('admin.colAmount')}</th>
                          <th className="py-3 text-right">{t('admin.colDate')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EEE6]">
                        {payments.map((pay) => (
                          <tr key={pay.id} className="hover:bg-[#FAF8F4]">
                            <td className="py-3 pr-4">
                              <p className="font-medium text-[#252525]">{pay.memberName}</p>
                              <p className="text-xs text-[#77716D]">{pay.memberEmail}</p>
                            </td>
                            <td className="py-3 pr-4 text-xs font-mono text-[#641E32]">{pay.paymentRef}</td>
                            <td className="py-3 pr-4 text-xs">
                              {pay.paymentMethod} · <span className="text-[#77716D]">{pay.payerDetail}</span>
                            </td>
                            <td className="py-3 pr-4 text-sm font-semibold tabular-nums">{formatInr(pay.amountInr)}</td>
                            <td className="py-3 text-right text-xs text-[#77716D] tabular-nums whitespace-nowrap">
                              {new Date(pay.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-6">
              <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-serif text-2xl font-semibold text-[#252525]">
                      {t('admin.chatbotTitle')}
                    </h2>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                        chatbotEnabled
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#F3EEE6] text-[#77716D] border border-[#E2D9CC]'
                      }`}
                    >
                      {chatbotEnabled ? t('admin.chatbotOn') : t('admin.chatbotOff')}
                    </span>
                  </div>
                  <p className="text-xs text-[#77716D]">{t('admin.chatbotDesc')}</p>
                </div>
                <Button
                  type="button"
                  role="switch"
                  aria-checked={chatbotEnabled}
                  variant={chatbotEnabled ? 'outline' : 'primary'}
                  disabled={togglingChatbot}
                  onClick={handleToggleChatbot}
                  className="shrink-0"
                >
                  {chatbotEnabled ? t('admin.chatbotTurnOff') : t('admin.chatbotTurnOn')}
                </Button>
              </Card>

              <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-serif text-2xl font-semibold text-[#252525]">
                      {t('admin.rosesTitle')}
                    </h2>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                        fallingRosesEnabled
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#F3EEE6] text-[#77716D] border border-[#E2D9CC]'
                      }`}
                    >
                      {fallingRosesEnabled ? t('admin.rosesOn') : t('admin.rosesOff')}
                    </span>
                  </div>
                  <p className="text-xs text-[#77716D]">{t('admin.rosesDesc')}</p>
                </div>
                <Button
                  type="button"
                  data-testid="admin-roses-toggle-settings"
                  role="switch"
                  aria-checked={fallingRosesEnabled}
                  variant={fallingRosesEnabled ? 'outline' : 'primary'}
                  disabled={togglingRoses}
                  onClick={handleToggleFallingRoses}
                  className="shrink-0"
                >
                  {fallingRosesEnabled ? t('admin.rosesTurnOff') : t('admin.rosesTurnOn')}
                </Button>
              </Card>

              <Card className="p-6">
                <form onSubmit={handleSaveListingFee} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="font-serif text-2xl font-semibold text-[#252525]">{t('admin.feeTitle')}</h2>
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F9F4EB] text-[#641E32] border border-[#E5D3B3] tabular-nums">
                          {paymentConfig.feeInr === 0 ? t('admin.feeComplimentary') : formatInr(paymentConfig.feeInr)}
                        </span>
                      </div>
                      <p className="text-xs text-[#77716D] mt-1">{t('admin.feeDesc')}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-5 space-y-1.5">
                      <label htmlFor="settings-listing-fee" className="block text-xs font-medium text-[#5A544F]">
                        {t('admin.feeAmountLabel')}
                      </label>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => adjustFeeBy(-100)}
                          aria-label={t('admin.feeDecrease')}
                        >
                          <Minus className="w-3.5 h-3.5" /> ₹100
                        </Button>
                        <input
                          id="settings-listing-fee"
                          type="number"
                          min={0}
                          max={100000}
                          step={1}
                          value={feeDraft}
                          onChange={(e) => setFeeDraft(e.target.value)}
                          className="w-full rounded-lg border border-[#DCD4C8] bg-white px-3.5 py-2 text-sm text-[#252525] tabular-nums focus:outline-none focus:border-[#641E32]"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => adjustFeeBy(100)}
                          aria-label={t('admin.feeIncrease')}
                        >
                          <Plus className="w-3.5 h-3.5" /> ₹100
                        </Button>
                      </div>
                    </div>
                    <div className="md:col-span-5">
                      <Input
                        label={t('admin.feeNoteLabel')}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Button type="submit" className="w-full" disabled={savingFee}>
                        {savingFee ? t('admin.feeSaving') : t('admin.feeSave')}
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>

              <Card className="p-6 space-y-5">
                <h1 className="font-serif text-3xl font-semibold">{t('admin.tabSettings')}</h1>
              <div className="divide-y divide-[#EFE9E0] text-xs">
                {logs.map((l) => (
                  <div key={l.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-semibold text-[#641E32]">{l.action}</span>{' '}
                      <span className="text-[#252525]">— {l.details}</span>
                    </div>
                    <span className="text-[#9E958C] tabular-nums whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
                {logs.length === 0 && <p className="text-[#77716D] py-4">{t('admin.noRecords')}</p>}
              </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Inspect / Moderate Member Modal */}
      <Modal
        open={Boolean(inspectProfile)}
        onClose={() => setInspectProfile(null)}
        title={inspectProfile ? `${t('admin.reviewBtn')}: ${inspectProfile.fullName}` : ''}
        maxWidth="max-w-2xl"
      >
        {inspectProfile && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-4 items-center">
              {inspectProfile.primaryPhoto && (
                <img
                  src={inspectProfile.primaryPhoto}
                  alt={inspectProfile.fullName}
                  className="w-20 h-24 rounded-lg object-cover border border-[#E5DDD1]"
                />
              )}
              <div className="space-y-1 text-sm">
                <p className="font-semibold">
                  {trValue(inspectProfile.gender)} · {inspectProfile.age} {t('card.yrs')} · {inspectProfile.height}
                </p>
                <p className="text-xs text-[#77716D]">
                  {t('admin.colStatus')}: {trValue(inspectProfile.status)}
                  {!inspectProfile.isDemo && (
                    <span className="ml-2 font-medium text-[#641E32]">
                      ·{' '}
                      {inspectProfile.paymentStatus === 'PAID'
                        ? `${t('admin.paymentPaid')} ${formatInr(inspectProfile.paymentAmount || 0)} (${inspectProfile.paymentRef || 'PAID'})`
                        : t('admin.paymentUnpaid')}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#77716D]">
                  {inspectProfile.email} · {inspectProfile.mobile}
                </p>
              </div>
            </div>

            {/* Uploaded Photos Preview */}
            {inspectProfile.photos.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {inspectProfile.photos.map((src, i) => (
                  <img
                    key={src + i}
                    src={src}
                    alt={`Submission ${i + 1}`}
                    className="w-20 h-24 rounded-lg object-cover border border-[#E5DDD1] shrink-0"
                  />
                ))}
              </div>
            )}

            {/* Quick Moderation Actions */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EFE9E0]">
              <Button
                type="button"
                size="sm"
                onClick={() => moderateProfile(inspectProfile.id, 'APPROVE')}
              >
                <Check className="w-3.5 h-3.5" /> {t('admin.approveProfile')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => moderateProfile(inspectProfile.id, 'TOGGLE_VERIFY')}
              >
                <Award className="w-3.5 h-3.5" /> {inspectProfile.verified ? t('admin.removeVerify') : t('admin.verify')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => moderateProfile(inspectProfile.id, 'TOGGLE_FEATURE')}
              >
                {inspectProfile.featured ? t('admin.unfeature') : t('admin.featureHome')}
              </Button>
              {inspectProfile.userId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setAccountStatus(
                      inspectProfile.userId!,
                      inspectProfile.accountStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED'
                    )
                  }
                >
                  {inspectProfile.accountStatus === 'SUSPENDED' ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" /> {t('admin.activateAccount')}
                    </>
                  ) : (
                    <>
                      <UserX className="w-3.5 h-3.5" /> {t('admin.suspendAccount')}
                    </>
                  )}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => deleteProfile(inspectProfile.id)}
              >
                <Trash2 className="w-3.5 h-3.5" /> {t('admin.delete')}
              </Button>
            </div>

            {/* Reject / Request Corrections */}
            <div className="space-y-2 pt-3 border-t border-[#EFE9E0]">
              <Input
                label={t('admin.requestCorrections')}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Please upload a clearer solo photograph."
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    moderateProfile(inspectProfile.id, 'REQUEST_CORRECTIONS', { reason: rejectReason })
                  }
                >
                  {t('admin.requestCorrections')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => moderateProfile(inspectProfile.id, 'REJECT', { reason: rejectReason })}
                >
                  <X className="w-3.5 h-3.5" /> {t('admin.rejectProfile')}
                </Button>
              </div>
            </div>

            {/* Admin Audit-Logged Inline Edit */}
            <div className="space-y-3 pt-3 border-t border-[#EFE9E0]">
              <p className="text-xs font-semibold text-[#5A544F] flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5" /> {t('admin.saveEdits')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label={t('auth.fullName')}
                  value={editDraft.fullName}
                  onChange={(e) => setEditDraft((p) => ({ ...p, fullName: e.target.value }))}
                />
                <Input
                  label={t('browse.occupation')}
                  value={editDraft.occupation}
                  onChange={(e) => setEditDraft((p) => ({ ...p, occupation: e.target.value }))}
                />
                <Input
                  label={t('browse.location')}
                  value={editDraft.workLocation}
                  onChange={(e) => setEditDraft((p) => ({ ...p, workLocation: e.target.value }))}
                />
              </div>
              <Textarea
                label={t('detail.about')}
                rows={2}
                value={editDraft.about}
                onChange={(e) => setEditDraft((p) => ({ ...p, about: e.target.value }))}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => moderateProfile(inspectProfile.id, 'EDIT_FIELDS', { edits: editDraft })}
              >
                {t('admin.saveEdits')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
