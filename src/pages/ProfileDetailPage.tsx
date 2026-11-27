import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Flag,
  Heart,
  Lock,
  Share2,
  ShieldCheck,
  Briefcase,
  Users,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { Button, Card, Modal, Select, Textarea } from '../components/ui/Primitives';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import type { BiodataProfile } from '../types/matrimonial';

interface ProfileDetailPageProps {
  profileId: number;
  shortlistedIds: number[];
  sentInterestProfileIds: number[];
  onNavigate: (path: string) => void;
  onToggleShortlist: (id: number) => void;
  onSendInterestWithNote: (id: number, message: string) => Promise<void>;
}

export function ProfileDetailPage({
  profileId,
  shortlistedIds,
  sentInterestProfileIds,
  onNavigate,
  onToggleShortlist,
  onSendInterestWithNote,
}: ProfileDetailPageProps) {
  const { user } = useAuth();
  const { t, trValue } = useLanguage();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<BiodataProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [interestNote, setInterestNote] = useState(
    'Warm regards. We admired your biodata and would love to introduce our families.'
  );
  const [sendingInterest, setSendingInterest] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Inaccurate Information');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch<{ profile: BiodataProfile }>(`/api/profiles/${profileId}`)
      .then((res) => {
        setProfile(res.profile);
        setActivePhotoIndex(0);
      })
      .catch(() => {
        setProfile(null);
      })
      .finally(() => setLoading(false));
  }, [profileId]);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/profile/${profileId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Profile link copied to clipboard.', 'success');
    } catch {
      showToast(`Share URL: ${shareUrl}`, 'info');
    }
  };

  const submitInterest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('/login');
      return;
    }
    setSendingInterest(true);
    try {
      await onSendInterestWithNote(profileId, interestNote);
      setInterestModalOpen(false);
    } finally {
      setSendingInterest(false);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('/login');
      return;
    }
    try {
      const res = await apiFetch<{ message: string }>('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          targetProfileId: profileId,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      showToast(res.message, 'success');
      setReportModalOpen(false);
      setReportDetails('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit report.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <p className="text-sm text-[#77716D]">{t('detail.loading')}</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold">{t('detail.unavailableTitle')}</h1>
        <p className="text-sm text-[#77716D]">
          {t('detail.unavailableDesc')}
        </p>
        <Button type="button" onClick={() => onNavigate('/browse')}>
          {t('detail.returnDirectory')}
        </Button>
      </div>
    );
  }

  const gallery = profile.photos.length > 0 ? profile.photos : profile.primaryPhoto ? [profile.primaryPhoto] : [];
  const activePhoto = gallery[activePhotoIndex] || '';
  const isShortlisted = shortlistedIds.includes(profile.id);
  const isInterestSent = sentInterestProfileIds.includes(profile.id);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate('/browse')}
        className="inline-flex items-center gap-2 text-sm text-[#5A544F] hover:text-[#641E32]"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('detail.back')}
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Photo Gallery */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#EFE8DD] border border-[#E5DDD1]">
            {activePhoto ? (
              <img
                src={activePhoto}
                alt={`${profile.fullName} portrait`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-[#641E32]">
                <Lock className="w-10 h-10 mb-3 opacity-70" />
                <p className="font-serif text-2xl font-semibold">{profile.fullName}</p>
                <p className="text-xs text-[#77716D] mt-2 max-w-xs">
                  {t('detail.photoPrivacyNote')}
                </p>
              </div>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="grid grid-cols-4 gap-2.5">
              {gallery.map((src, idx) => (
                <button
                  key={src + idx}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  className={`aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                    activePhotoIndex === idx ? 'border-[#641E32]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={src} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Primary Actions */}
          <Card className="p-5 space-y-3">
            <Button
              type="button"
              className="w-full"
              size="lg"
              disabled={isInterestSent}
              onClick={() => {
                if (!user) return onNavigate('/login');
                setInterestModalOpen(true);
              }}
            >
              <Heart className="w-4 h-4" />
              {isInterestSent ? t('detail.interestSent') : t('detail.sendInterest')}
            </Button>

            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onToggleShortlist(profile.id)}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isShortlisted ? 'fill-current text-[#641E32]' : ''}`} />
                {isShortlisted ? t('detail.saved') : t('detail.shortlist')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleShare}>
                <Share2 className="w-3.5 h-3.5" />
                {t('detail.share')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!user) return onNavigate('/login');
                  setReportModalOpen(true);
                }}
              >
                <Flag className="w-3.5 h-3.5" />
                {t('detail.report')}
              </Button>
            </div>
          </Card>
        </div>

        {/* Right: Detailed Editorial Biodata */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE9E0] pb-5">
              <div>
                <div className="text-xs text-[#77716D] mb-1">
                  {trValue(profile.gender)} · {t('detail.managedBy')} {trValue(profile.managedBy)}
                  {profile.isDemo ? ` · ${t('detail.curatedSample')}` : ''}
                </div>
                <div className="flex items-center gap-2.5">
                  <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
                    {profile.fullName}
                  </h1>
                  {profile.verified && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#641E32]">
                      <ShieldCheck className="w-4 h-4 text-[#C5A46D]" />
                      {t('detail.verified')}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#5A544F] mt-1 tabular-nums">
                  {profile.age} {t('detail.years')} · {profile.height} · {trValue(profile.maritalStatus)} · {trValue(profile.workLocation)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="font-serif text-2xl font-semibold text-[#252525]">{t('detail.about')}</h2>
              <p className="text-sm sm:text-base text-[#3F3A37] leading-relaxed">{profile.about}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-[#EFE9E0] text-sm">
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.religion')}</span>
                <span className="font-medium">{profile.religion ? trValue(profile.religion) : '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.community')}</span>
                <span className="font-medium">
                  {profile.community ? trValue(profile.community) : '—'}
                  {profile.subCommunity ? ` (${profile.subCommunity})` : ''}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.motherTongue')}</span>
                <span className="font-medium">{profile.motherTongue ? trValue(profile.motherTongue) : '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.personality')}</span>
                <span className="font-medium">{profile.personality || '—'}</span>
              </div>
              <div className="col-span-2">
                <span className="block text-xs text-[#77716D]">{t('detail.hobbies')}</span>
                <span className="font-medium">
                  {profile.hobbies.length > 0 ? profile.hobbies.join(' · ') : '—'}
                </span>
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#252525] flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-[#C5A46D]" />
              {t('detail.eduCareer')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.highestQualification')}</span>
                <span className="font-medium">{profile.education || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.institution')}</span>
                <span className="font-medium">{profile.college || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.occupation')}</span>
                <span className="font-medium">{profile.occupation || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.organization')}</span>
                <span className="font-medium">{profile.company || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.annualIncome')}</span>
                <span className="font-medium tabular-nums">{profile.annualIncome || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.workLocation')}</span>
                <span className="font-medium">{profile.workLocation ? trValue(profile.workLocation) : '—'}</span>
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#252525] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#C5A46D]" />
              {t('detail.familyBg')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.father')}</span>
                <span className="font-medium">
                  {profile.fatherName || '—'}
                  {profile.fatherOccupation ? ` · ${profile.fatherOccupation}` : ''}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.mother')}</span>
                <span className="font-medium">
                  {profile.motherName || '—'}
                  {profile.motherOccupation ? ` · ${profile.motherOccupation}` : ''}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.siblings')}</span>
                <span className="font-medium tabular-nums">
                  {profile.brothers} {t('detail.brothersLabel')} · {profile.sisters} {t('detail.sistersLabel')}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.familyStructure')}</span>
                <span className="font-medium">
                  {trValue(profile.familyType)} · {trValue(profile.familyValues)}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.familyHometown')}</span>
                <span className="font-medium">{profile.familyLocation ? trValue(profile.familyLocation) : '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.directContact')}</span>
                <span className="text-xs text-[#77716D] flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> {t('detail.contactProtected')}
                </span>
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#252525] flex items-center gap-2">
              <Utensils className="w-5 h-5 text-[#C5A46D]" />
              {t('detail.lifestyle')}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.foodPref')}</span>
                <span className="font-medium">{trValue(profile.diet)}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.smoking')}</span>
                <span className="font-medium">{trValue(profile.smoking)}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.drinking')}</span>
                <span className="font-medium">{trValue(profile.drinking)}</span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="block text-xs text-[#77716D]">{t('detail.languagesKnown')}</span>
                <span className="font-medium">
                  {profile.languagesKnown.length > 0 ? profile.languagesKnown.map((l) => trValue(l)).join(' · ') : '—'}
                </span>
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#252525] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C5A46D]" />
              {t('detail.partnerPref')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.preferredAge')}</span>
                <span className="font-medium tabular-nums">
                  {profile.prefAgeMin} – {profile.prefAgeMax} {t('detail.years')}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.preferredHeight')}</span>
                <span className="font-medium tabular-nums">
                  {profile.prefHeightMin} – {profile.prefHeightMax}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.highestQualification')}</span>
                <span className="font-medium">{profile.prefEducation || t('detail.open')}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.preferredCities')}</span>
                <span className="font-medium">{profile.prefLocation || t('detail.open')}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.religionCommunity')}</span>
                <span className="font-medium">{profile.prefReligion || t('detail.open')}</span>
              </div>
              <div>
                <span className="block text-xs text-[#77716D]">{t('detail.occupation')}</span>
                <span className="font-medium">{profile.prefOccupation || t('detail.open')}</span>
              </div>
              {profile.prefExpectations && (
                <div className="sm:col-span-2 pt-2 border-t border-[#EFE9E0]">
                  <span className="block text-xs text-[#77716D] mb-1">{t('detail.partnerExpectations')}</span>
                  <p className="text-[#3F3A37] leading-relaxed">{profile.prefExpectations}</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Send Interest Modal */}
      <Modal
        open={interestModalOpen}
        onClose={() => setInterestModalOpen(false)}
        title={`${t('detail.interestModalTitle')} ${profile.fullName}`}
      >
        <form onSubmit={submitInterest} className="space-y-4">
          <p className="text-sm text-[#5A544F]">
            {t('detail.interestModalDesc')}
          </p>
          <Textarea
            label={t('detail.introNote')}
            rows={4}
            required
            value={interestNote}
            onChange={(e) => setInterestNote(e.target.value)}
          />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setInterestModalOpen(false)}>
              {t('detail.cancel')}
            </Button>
            <Button type="submit" disabled={sendingInterest}>
              {sendingInterest ? t('detail.sending') : t('detail.sendInterestBtn')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Report Modal */}
      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title={t('detail.reportModalTitle')}
      >
        <form onSubmit={submitReport} className="space-y-4">
          <Select
            label={t('detail.reportReason')}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          >
            <option value="Inaccurate Information">Inaccurate Information</option>
            <option value="Suspicious or Impersonation">Suspicious or Impersonation</option>
            <option value="Inappropriate Photographs">Inappropriate Photographs</option>
            <option value="Other Concern">Other Concern</option>
          </Select>
          <Textarea
            label={t('detail.reportDetails')}
            rows={4}
            required
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder={t('detail.reportPlaceholder')}
          />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setReportModalOpen(false)}>
              {t('detail.cancel')}
            </Button>
            <Button type="submit" variant="danger">
              {t('detail.submitReport')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
