import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  Check,
  Edit3,
  Eye,
  FileText,
  Heart,
  Inbox,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Search,
  Send,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ProfileCard } from '../components/common/ProfileCard';
import { Button, Card, Input, Modal, ProgressBar, Select } from '../components/ui/Primitives';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import type {
  BiodataProfile,
  ConversationSummary,
  InterestItem,
  MessageItem,
  NotificationItem,
  PhotoVisibility,
} from '../types/matrimonial';

type DashboardTab =
  | 'overview'
  | 'biodata'
  | 'matches'
  | 'shortlisted'
  | 'received'
  | 'sent'
  | 'messages'
  | 'notifications'
  | 'privacy'
  | 'settings';

interface UserDashboardPageProps {
  onNavigate: (path: string) => void;
  shortlistedIds: number[];
  sentInterestProfileIds: number[];
  onToggleShortlist: (id: number) => void;
  onSendInterest: (id: number) => void;
}

export function UserDashboardPage({
  onNavigate,
  shortlistedIds,
  sentInterestProfileIds,
  onToggleShortlist,
  onSendInterest,
}: UserDashboardPageProps) {
  const { user, logout } = useAuth();
  const { t, trValue } = useLanguage();
  const { showToast } = useToast();

  const [tab, setTab] = useState<DashboardTab>('overview');
  const [myProfile, setMyProfile] = useState<BiodataProfile | null>(null);
  const [matches, setMatches] = useState<BiodataProfile[]>([]);
  const [shortlistedProfiles, setShortlistedProfiles] = useState<BiodataProfile[]>([]);
  const [receivedInterests, setReceivedInterests] = useState<InterestItem[]>([]);
  const [sentInterests, setSentInterests] = useState<InterestItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConv, setActiveConv] = useState<ConversationSummary | null>(null);
  const [threadMessages, setThreadMessages] = useState<MessageItem[]>([]);
  const [msgDraft, setMsgDraft] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const loadDashboardData = useCallback(async () => {
    if (!user || user.role === 'ADMIN') return;
    try {
      const [meRes, shortRes, intRes, notifRes, convRes] = await Promise.all([
        apiFetch<{ profile: BiodataProfile }>('/api/biodata/me'),
        apiFetch<{ profiles: BiodataProfile[] }>('/api/shortlists'),
        apiFetch<{ sent: InterestItem[]; received: InterestItem[] }>('/api/interests'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
        apiFetch<{ conversations: ConversationSummary[] }>('/api/messages/conversations'),
      ]);

      setMyProfile(meRes.profile);
      setShortlistedProfiles(shortRes.profiles);
      setSentInterests(intRes.sent);
      setReceivedInterests(intRes.received);
      setNotifications(notifRes.notifications);
      setConversations(convRes.conversations);

      const targetGender = meRes.profile.gender === 'Bride' ? 'Groom' : 'Bride';
      const matchRes = await apiFetch<{ profiles: BiodataProfile[] }>(
        `/api/profiles?gender=${targetGender}&pageSize=6`
      );
      setMatches(matchRes.profiles);
    } catch {
      showToast('Unable to refresh dashboard.', 'error');
    }
  }, [user, showToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleInterestDecision = async (interestId: number, status: 'ACCEPTED' | 'REJECTED') => {
    try {
      await apiFetch(`/api/interests/${interestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(
        status === 'ACCEPTED' ? 'Interest accepted! Conversation unlocked.' : 'Interest declined.',
        'success'
      );
      loadDashboardData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update interest.', 'error');
    }
  };

  const openConversation = async (conv: ConversationSummary) => {
    setActiveConv(conv);
    try {
      const res = await apiFetch<{ messages: MessageItem[] }>(`/api/messages/conversations/${conv.id}`);
      setThreadMessages(res.messages);
    } catch {
      showToast('Failed to load conversation.', 'error');
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !msgDraft.trim()) return;
    try {
      const res = await apiFetch<{ message: MessageItem }>('/api/messages/send', {
        method: 'POST',
        body: JSON.stringify({ receiverUserId: activeConv.otherUserId, body: msgDraft.trim() }),
      });
      setThreadMessages((prev) => [...prev, res.message]);
      setMsgDraft('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    }
  };

  const savePrivacy = async (photoVisibility: PhotoVisibility, hideContact: boolean) => {
    try {
      const res = await apiFetch<{ profile: BiodataProfile }>('/api/biodata/me', {
        method: 'PUT',
        body: JSON.stringify({ photoVisibility, hideContact }),
      });
      setMyProfile(res.profile);
      showToast('Privacy preferences saved.', 'success');
    } catch {
      showToast('Failed to save privacy settings.', 'error');
    }
  };

  const handleAccountAction = async (action: 'DEACTIVATE' | 'DELETE') => {
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/account/status', {
        method: 'POST',
        body: JSON.stringify({ action, confirmText: deleteConfirmText }),
      });
      showToast(res.message, 'info');
      await logout();
      onNavigate('/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold">{t('dash.signInRequired')}</h1>
        <Button type="button" onClick={() => onNavigate('/login')}>
          {t('dash.signInBtn')}
        </Button>
      </div>
    );
  }

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;
  const navItems: Array<{ id: DashboardTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: t('dash.navOverview'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'biodata', label: t('dash.navBiodata'), icon: <FileText className="w-4 h-4" /> },
    { id: 'matches', label: t('dash.navMatches'), icon: <Search className="w-4 h-4" /> },
    { id: 'shortlisted', label: t('dash.navShortlisted'), icon: <Bookmark className="w-4 h-4" />, badge: shortlistedProfiles.length },
    { id: 'received', label: t('dash.navReceived'), icon: <Inbox className="w-4 h-4" />, badge: receivedInterests.filter((i) => i.status === 'PENDING').length },
    { id: 'sent', label: t('dash.navSent'), icon: <Send className="w-4 h-4" /> },
    { id: 'messages', label: t('dash.navMessages'), icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'notifications', label: t('dash.navNotifications'), icon: <Bell className="w-4 h-4" />, badge: unreadNotifs },
    { id: 'privacy', label: t('dash.navPrivacy'), icon: <Lock className="w-4 h-4" /> },
    { id: 'settings', label: t('dash.navSettings'), icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <Card className="p-5">
            <div className="pb-4 mb-4 border-b border-[#EFE9E0]">
              <p className="text-xs text-[#641E32] font-medium">
                {user.role === 'BRIDE' ? t('dash.brideSuite') : t('dash.groomSuite')}
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#252525] truncate">
                {user.fullName}
              </h2>
              <p className="text-xs text-[#77716D] mt-0.5">
                {t('dash.statusPrefix')} {trValue(myProfile?.status || 'DRAFT')}
              </p>
            </div>

            <nav aria-label="Dashboard sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    tab === item.id
                      ? 'bg-[#641E32] text-[#FAF8F4]'
                      : 'text-[#4A4440] hover:bg-[#F3EEE6]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-xs tabular-nums opacity-85">{item.badge}</span>
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onNavigate('/biodata/create')}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-[#641E32] hover:bg-[#F7EFF2] whitespace-nowrap shrink-0"
              >
                <Edit3 className="w-4 h-4" />
                <span>{t('dash.editWizard')}</span>
              </button>
            </nav>
          </Card>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-serif text-3xl font-semibold text-[#252525]">{t('dash.overviewTitle')}</h1>
                  <p className="text-sm text-[#77716D]">
                    {t('dash.overviewSub')}
                  </p>
                </div>
                <Button type="button" onClick={() => onNavigate('/biodata/create')}>
                  <Edit3 className="w-4 h-4" />
                  {myProfile && myProfile.completionPct < 100 ? t('dash.completeBiodata') : t('dash.editBiodata')}
                </Button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-5 space-y-2">
                  <span className="text-xs text-[#77716D]">{t('dash.completion')}</span>
                  <p className="font-serif text-3xl font-semibold tabular-nums">
                    {myProfile?.completionPct ?? 0}%
                  </p>
                  <ProgressBar value={myProfile?.completionPct ?? 0} />
                </Card>
                <Card className="p-5 space-y-1">
                  <span className="text-xs text-[#77716D]">{t('dash.status')}</span>
                  <p className="font-serif text-2xl font-semibold text-[#641E32] flex items-center gap-1.5">
                    {myProfile?.verified && <ShieldCheck className="w-5 h-5 text-[#C5A46D]" />}
                    <span>{myProfile?.verified ? t('detail.verified') : trValue(myProfile?.status || 'DRAFT')}</span>
                  </p>
                  <p className="text-xs text-[#77716D]">
                    {myProfile?.paymentStatus === 'PAID'
                      ? `${t('dash.paymentPaid')} · ₹${(myProfile.paymentAmount || 0).toLocaleString('en-IN')}`
                      : t('dash.conciergeReviewed')}
                  </p>
                </Card>
                <Card className="p-5 space-y-1">
                  <span className="text-xs text-[#77716D]">{t('dash.views')}</span>
                  <p className="font-serif text-3xl font-semibold tabular-nums flex items-center gap-2">
                    <Eye className="w-5 h-5 text-[#C5A46D]" />
                    <span>{myProfile?.viewsCount ?? 0}</span>
                  </p>
                </Card>
                <Card className="p-5 space-y-1">
                  <span className="text-xs text-[#77716D]">{t('dash.interestsReceived')}</span>
                  <p className="font-serif text-3xl font-semibold tabular-nums flex items-center gap-2">
                    <Heart className="w-5 h-5 text-[#641E32]" />
                    <span>{receivedInterests.length}</span>
                  </p>
                  <p className="text-xs text-[#77716D] tabular-nums">
                    {shortlistedProfiles.length} {t('dash.shortlistedCount')}
                  </p>
                </Card>
              </div>

              <Card className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-2xl font-semibold">{t('dash.recentActivity')}</h3>
                  <button
                    type="button"
                    onClick={() => setTab('notifications')}
                    className="text-xs text-[#641E32] hover:underline"
                  >
                    {t('dash.viewAll')}
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-sm text-[#77716D]">{t('dash.noNotifs')}</p>
                ) : (
                  <ul className="divide-y divide-[#EFE9E0]">
                    {notifications.slice(0, 4).map((n) => (
                      <li key={n.id} className="py-3 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium text-[#252525]">{n.title}</p>
                          <p className="text-xs text-[#77716D] mt-0.5">{n.body}</p>
                        </div>
                        <span className="text-[11px] text-[#9E958C] whitespace-nowrap">
                          {new Date(n.createdAt).toLocaleDateString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}

          {tab === 'biodata' && myProfile && (
            <Card className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE9E0] pb-4">
                <div>
                  <h1 className="font-serif text-3xl font-semibold">{myProfile.fullName}</h1>
                  <p className="text-sm text-[#77716D] tabular-nums">
                    {myProfile.age} {t('card.yrs')} · {myProfile.height || '—'} · {trValue(myProfile.status)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => onNavigate(`/profile/${myProfile.id}`)}>
                    {t('dash.previewPublic')}
                  </Button>
                  <Button type="button" onClick={() => onNavigate('/biodata/create')}>
                    {t('dash.editBiodata')}
                  </Button>
                </div>
              </div>
              <p className="text-sm text-[#3F3A37] leading-relaxed">{myProfile.about || '—'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div><span className="text-xs text-[#77716D] block">{t('browse.education')}</span>{myProfile.education || '—'}</div>
                <div><span className="text-xs text-[#77716D] block">{t('browse.occupation')}</span>{myProfile.occupation || '—'}</div>
                <div><span className="text-xs text-[#77716D] block">{t('detail.workLocation')}</span>{myProfile.workLocation ? trValue(myProfile.workLocation) : '—'}</div>
                <div><span className="text-xs text-[#77716D] block">{t('detail.familyHometown')}</span>{myProfile.familyLocation ? trValue(myProfile.familyLocation) : '—'}</div>
              </div>
            </Card>
          )}

          {tab === 'matches' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="font-serif text-3xl font-semibold">{t('dash.recommendedMatches')}</h1>
                <Button type="button" variant="outline" onClick={() => onNavigate('/browse')}>
                  {t('dash.openDirectory')}
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {matches.map((p) => (
                  <ProfileCard
                    key={p.id}
                    profile={p}
                    shortlisted={shortlistedIds.includes(p.id)}
                    interestSent={sentInterestProfileIds.includes(p.id)}
                    onViewProfile={(id) => onNavigate(`/profile/${id}`)}
                    onToggleShortlist={onToggleShortlist}
                    onSendInterest={onSendInterest}
                  />
                ))}
              </div>
            </div>
          )}

          {tab === 'shortlisted' && (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl font-semibold">{t('dash.shortlistedProfiles')}</h1>
              {shortlistedProfiles.length === 0 ? (
                <Card className="p-10 text-center space-y-3">
                  <p className="text-sm text-[#77716D]">{t('dash.noShortlisted')}</p>
                  <Button type="button" variant="outline" onClick={() => onNavigate('/browse')}>
                    {t('dash.browseDirectory')}
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {shortlistedProfiles.map((p) => (
                    <ProfileCard
                      key={p.id}
                      profile={p}
                      shortlisted={true}
                      interestSent={sentInterestProfileIds.includes(p.id)}
                      onViewProfile={(id) => onNavigate(`/profile/${id}`)}
                      onToggleShortlist={onToggleShortlist}
                      onSendInterest={onSendInterest}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'received' && (
            <Card className="p-6 space-y-4">
              <h1 className="font-serif text-3xl font-semibold">{t('dash.navReceived')}</h1>
              {receivedInterests.length === 0 ? (
                <p className="text-sm text-[#77716D]">{t('dash.noReceived')}</p>
              ) : (
                <div className="divide-y divide-[#EFE9E0]">
                  {receivedInterests.map((item) => (
                    <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="font-serif text-xl font-semibold">
                          {item.otherProfile?.fullName || 'Member'}{' '}
                          <span className="text-xs font-sans text-[#77716D]">({trValue(item.status)})</span>
                        </p>
                        <p className="text-xs text-[#77716D] mt-0.5">{item.message}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.otherProfile && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onNavigate(`/profile/${item.otherProfile!.id}`)}
                          >
                            {t('dash.viewBiodata')}
                          </Button>
                        )}
                        {item.status === 'PENDING' && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleInterestDecision(item.id, 'ACCEPTED')}
                            >
                              <Check className="w-3.5 h-3.5" /> {t('dash.accept')}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleInterestDecision(item.id, 'REJECTED')}
                            >
                              <X className="w-3.5 h-3.5" /> {t('dash.decline')}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === 'sent' && (
            <Card className="p-6 space-y-4">
              <h1 className="font-serif text-3xl font-semibold">{t('dash.navSent')}</h1>
              {sentInterests.length === 0 ? (
                <p className="text-sm text-[#77716D]">{t('dash.noSent')}</p>
              ) : (
                <div className="divide-y divide-[#EFE9E0]">
                  {sentInterests.map((item) => (
                    <div key={item.id} className="py-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-serif text-xl font-semibold">
                          {item.otherProfile?.fullName || 'Member'}
                        </p>
                        <p className="text-xs text-[#77716D]">{t('dash.statusPrefix')} {trValue(item.status)}</p>
                      </div>
                      {item.otherProfile && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onNavigate(`/profile/${item.otherProfile!.id}`)}
                        >
                          {t('dash.viewProfile')}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === 'messages' && (
            <Card className="overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#EFE9E0] p-4 space-y-2">
                <h2 className="font-serif text-xl font-semibold px-2 pb-2">{t('dash.conversations')}</h2>
                {conversations.length === 0 ? (
                  <p className="text-xs text-[#77716D] px-2">
                    {t('dash.convLocked')}
                  </p>
                ) : (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => openConversation(c)}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        activeConv?.id === c.id ? 'bg-[#F7EFF2]' : 'hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#252525] truncate">{c.otherName}</p>
                      <p className="text-xs text-[#77716D] truncate">{c.lastMessage}</p>
                    </button>
                  ))
                )}
              </div>

              <div className="md:col-span-8 flex flex-col justify-between p-5">
                {activeConv ? (
                  <>
                    <div className="pb-3 border-b border-[#EFE9E0]">
                      <p className="font-serif text-xl font-semibold">{activeConv.otherName}</p>
                      <p className="text-xs text-[#77716D]">{activeConv.otherOccupation}</p>
                    </div>
                    <div className="flex-1 py-4 space-y-3 overflow-y-auto max-h-72">
                      {threadMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm ${
                            m.senderUserId === user.id
                              ? 'ml-auto bg-[#641E32] text-[#FAF8F4]'
                              : 'bg-[#F3EEE6] text-[#252525]'
                          }`}
                        >
                          {m.body}
                        </div>
                      ))}
                    </div>
                    <form onSubmit={sendMessage} className="pt-3 border-t border-[#EFE9E0] flex gap-2">
                      <input
                        type="text"
                        value={msgDraft}
                        onChange={(e) => setMsgDraft(e.target.value)}
                        placeholder={t('dash.msgPlaceholder')}
                        className="flex-1 rounded-lg border border-[#DCD4C8] px-3.5 py-2 text-sm"
                      />
                      <Button type="submit">{t('dash.sendBtn')}</Button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-sm text-[#77716D]">
                    {t('dash.selectConv')}
                  </div>
                )}
              </div>
            </Card>
          )}

          {tab === 'notifications' && (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="font-serif text-3xl font-semibold">{t('dash.navNotifications')}</h1>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
                    loadDashboardData();
                  }}
                >
                  {t('dash.markAllRead')}
                </Button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#77716D]">{t('dash.noNotifs')}</p>
              ) : (
                <ul className="divide-y divide-[#EFE9E0]">
                  {notifications.map((n) => (
                    <li key={n.id} className="py-3">
                      <p className="text-sm font-medium text-[#252525]">{n.title}</p>
                      <p className="text-xs text-[#77716D]">{n.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {tab === 'privacy' && myProfile && (
            <Card className="p-6 space-y-5">
              <h1 className="font-serif text-3xl font-semibold">{t('dash.navPrivacy')}</h1>
              <Select
                label={t('dash.photoVisibility')}
                value={myProfile.photoVisibility}
                onChange={(e) => savePrivacy(e.target.value as PhotoVisibility, myProfile.hideContact)}
              >
                <option value="PUBLIC">{t('dash.visPublic')}</option>
                <option value="CONNECTIONS">{t('dash.visConnections')}</option>
                <option value="PRIVATE">{t('dash.visPrivate')}</option>
              </Select>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={myProfile.hideContact}
                  onChange={(e) => savePrivacy(myProfile.photoVisibility, e.target.checked)}
                  className="rounded border-[#DCD4C8] text-[#641E32]"
                />
                <span>{t('dash.hideContactLabel')}</span>
              </label>
            </Card>
          )}

          {tab === 'settings' && (
            <Card className="p-6 space-y-6">
              <h1 className="font-serif text-3xl font-semibold">{t('dash.navSettings')}</h1>
              <div className="space-y-4 border-t border-[#EFE9E0] pt-4">
                <div>
                  <h3 className="font-serif text-xl font-semibold">{t('dash.deactivateTitle')}</h3>
                  <p className="text-xs text-[#77716D] mt-1">
                    {t('dash.deactivateDesc')}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => handleAccountAction('DEACTIVATE')}
                  >
                    {t('dash.deactivateBtn')}
                  </Button>
                </div>

                <div className="pt-4 border-t border-[#EFE9E0]">
                  <h3 className="font-serif text-xl font-semibold text-[#DC2626]">{t('dash.deleteTitle')}</h3>
                  <p className="text-xs text-[#77716D] mt-1">
                    {t('dash.deleteDesc')}
                  </p>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    className="mt-3"
                    onClick={() => setDeleteModalOpen(true)}
                  >
                    {t('dash.deleteBtn')}
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title={t('dash.deleteModalTitle')}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#5A544F]">
            {t('dash.deletePrompt')}
          </p>
          <Input
            label="DELETE"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeleteModalOpen(false)}>
              {t('auth.cancel')}
            </Button>
            <Button type="button" variant="danger" onClick={() => handleAccountAction('DELETE')}>
              {t('dash.confirmDeleteBtn')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
