import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  ImagePlus,
  Landmark,
  Lock,
  Send,
  Smartphone,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button, Card, Input, ProgressBar, Select, Textarea } from '../components/ui/Primitives';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  calculateAgeFromDob,
  calculateBiodataCompletion,
  HEIGHT_OPTIONS,
  validateBiodataStep,
} from '../utils/biodataLogic';
import {
  DEFAULT_LISTING_FEE_INR,
  DEFAULT_PAYMENT_INSTRUCTIONS,
  formatInr,
  requiresStep8Payment,
  validatePaymentSubmission,
} from '../utils/paymentHelpers';
import type { BiodataProfile, PaymentConfig, PaymentMethod } from '../types/matrimonial';

const STEP_KEYS = [
  'wizard.step1',
  'wizard.step2',
  'wizard.step3',
  'wizard.step4',
  'wizard.step5',
  'wizard.step6',
  'wizard.step7',
  'wizard.step8',
];

interface BiodataWizardPageProps {
  onNavigate: (path: string) => void;
}

export function BiodataWizardPage({ onNavigate }: BiodataWizardPageProps) {
  const { user } = useAuth();
  const { t, trValue } = useLanguage();
  const { showToast } = useToast();

  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<Partial<BiodataProfile> | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({
    feeInr: DEFAULT_LISTING_FEE_INR,
    instructions: DEFAULT_PAYMENT_INSTRUCTIONS,
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentDetail, setPaymentDetail] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [paying, setPaying] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hobbyInput, setHobbyInput] = useState('');
  const [langInput, setLangInput] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ profile: BiodataProfile; paymentConfig?: PaymentConfig }>('/api/biodata/me')
      .then((res) => {
        setProfile(res.profile);
        if (res.paymentConfig) setPaymentConfig(res.paymentConfig);
      })
      .catch(() => showToast('Unable to load your biodata.', 'error'))
      .finally(() => setLoading(false));
  }, [user, showToast]);

  const updateField = <K extends keyof BiodataProfile>(key: K, value: BiodataProfile[K]) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      if (key === 'dob' && typeof value === 'string') {
        next.age = calculateAgeFromDob(value);
      }
      return next;
    });
    if (errors[String(key)]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[String(key)];
        return copy;
      });
    }
  };

  const persistDraft = async (draft: Partial<BiodataProfile>, silent = true) => {
    setSaving(true);
    try {
      const res = await apiFetch<{ profile: BiodataProfile }>('/api/biodata/me', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      setProfile(res.profile);
      if (!silent) showToast('Progress saved.', 'success');
    } catch (err) {
      if (!silent) showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    if (!profile) return;
    const stepErrors = validateBiodataStep(step, profile);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      showToast('Please complete the highlighted required fields.', 'error');
      return;
    }
    setErrors({});
    await persistDraft(profile, true);
    setStep((s) => Math.min(8, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrev = async () => {
    if (profile) await persistDraft(profile, true);
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !profile) return;
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('photo', file);
        const res = await apiFetch<{ url: string }>('/api/uploads', {
          method: 'POST',
          body: fd,
          isFormData: true,
        });
        uploadedUrls.push(res.url);
      }
      const nextPhotos = [...(profile.photos || []), ...uploadedUrls];
      const nextPrimary = profile.primaryPhoto || uploadedUrls[0] || '';
      const updated = { ...profile, photos: nextPhotos, primaryPhoto: nextPrimary };
      setProfile(updated);
      await persistDraft(updated, true);
      showToast('Photograph uploaded securely.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Photo upload failed.', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removePhoto = async (url: string) => {
    if (!profile) return;
    const remaining = (profile.photos || []).filter((p) => p !== url);
    const nextPrimary = profile.primaryPhoto === url ? remaining[0] || '' : profile.primaryPhoto;
    const updated = { ...profile, photos: remaining, primaryPhoto: nextPrimary };
    setProfile(updated);
    await persistDraft(updated, true);
  };

  const handleFinalSubmit = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ profile: BiodataProfile }>('/api/biodata/me', {
        method: 'PUT',
        body: JSON.stringify({ ...profile, submitForApproval: true }),
      });
      setProfile(res.profile);
      showToast('Biodata submitted for Administrator review!', 'success');
      onNavigate('/dashboard');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePayAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const { percentage: latestPct } = calculateBiodataCompletion(profile);
    if (latestPct < 70) {
      showToast('Please complete all required biodata sections and upload a photo before paying.', 'error');
      return;
    }

    const validation = validatePaymentSubmission(paymentMethod, paymentDetail);
    if (!validation.valid) {
      setPaymentError(validation.error || 'Please enter valid payment details.');
      return;
    }
    setPaymentError('');
    setPaying(true);

    try {
      // Save latest draft first so completion_pct & all edited sections are fresh in DB
      await apiFetch<{ profile: BiodataProfile }>('/api/biodata/me', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });

      const payRes = await apiFetch<{
        profile: BiodataProfile;
        payment?: { paymentRef: string; amountInr: number };
      }>('/api/biodata/pay', {
        method: 'POST',
        body: JSON.stringify({
          method: validation.method,
          detail: validation.cleanDetail,
          submitAfterPay: true,
        }),
      });

      setProfile(payRes.profile);
      const refText = payRes.payment?.paymentRef ? ` (${payRes.payment.paymentRef})` : '';
      showToast(`Payment confirmed${refText}! Biodata sent to Admin for approval and listing.`, 'success');
      onNavigate('/dashboard');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Payment could not be completed.', 'error');
    } finally {
      setPaying(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold">{t('wizard.signInRequired')}</h1>
        <p className="text-sm text-[#77716D]">{t('wizard.signInDesc')}</p>
        <Button type="button" onClick={() => onNavigate('/register')}>
          {t('wizard.createAccount')}
        </Button>
      </div>
    );
  }

  if (loading || !profile) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 text-sm text-[#77716D]">
        {t('wizard.preparing')}
      </div>
    );
  }

  const { percentage } = calculateBiodataCompletion(profile);
  const computedAge = calculateAgeFromDob(profile.dob || '');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & Progress */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E8E0D5] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-1">
            {t('wizard.dossierStatus')} {trValue(profile.status || 'DRAFT')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
            {t('wizard.title')}
          </h1>
        </div>
        <div className="w-full md:w-64 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A544F] tabular-nums">
            <span>{t('wizard.completion')}</span>
            <span>{percentage}%</span>
          </div>
          <ProgressBar value={percentage} />
          <p className="text-[11px] text-[#77716D]">
            {saving ? t('wizard.saving') : t('wizard.autoSaved')}
          </p>
        </div>
      </div>

      {profile.rejectionReason && (
        <div className="p-4 rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] text-sm text-[#8F1D1D]">
          <strong>{t('wizard.feedback')}</strong> {profile.rejectionReason}
        </div>
      )}

      {/* Stepper Navigation */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {STEP_KEYS.map((key, idx) => {
          const num = idx + 1;
          const active = step === num;
          const completed = step > num;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStep(num)}
              className={`p-2.5 rounded-lg border text-left transition-colors ${
                active
                  ? 'border-[#641E32] bg-[#641E32] text-[#FAF8F4]'
                  : completed
                  ? 'border-[#C5A46D] bg-[#F9F4EB] text-[#252525]'
                  : 'border-[#E5DDD1] bg-white text-[#77716D] hover:border-[#C5A46D]'
              }`}
            >
              <span className="block text-[11px] font-mono tabular-nums opacity-80">0{num}</span>
              <span className="block text-xs font-medium truncate">{t(key)}</span>
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <Card className="p-6 sm:p-8 space-y-6">
        {step === 1 && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold">{t('wizard.s1Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('wizard.fullNameReq')}
                value={profile.fullName || ''}
                error={errors.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
              />
              <Select
                label={t('wizard.profileType')}
                value={profile.gender || 'Bride'}
                onChange={(e) => updateField('gender', e.target.value as 'Bride' | 'Groom')}
              >
                <option value="Bride">{trValue('Bride')}</option>
                <option value="Groom">{trValue('Groom')}</option>
              </Select>
              <Input
                label={t('wizard.dobReq')}
                type="date"
                value={profile.dob || ''}
                error={errors.dob}
                onChange={(e) => updateField('dob', e.target.value)}
              />
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#5A544F]">{t('wizard.calculatedAge')}</span>
                <div className="rounded-lg border border-[#ECE5DC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium tabular-nums">
                  {computedAge > 0 ? `${computedAge} ${t('detail.years')}` : t('wizard.selectDob')}
                </div>
              </div>
              <Select
                label={t('wizard.heightReq')}
                value={profile.height || ''}
                error={errors.height}
                onChange={(e) => updateField('height', e.target.value)}
              >
                <option value="">{t('wizard.selectHeight')}</option>
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.inches} value={h.label}>
                    {h.label}
                  </option>
                ))}
              </Select>
              <Input
                label={t('wizard.weightOpt')}
                value={profile.weight || ''}
                onChange={(e) => updateField('weight', e.target.value)}
                placeholder="e.g. 58 kg"
              />
              <Select
                label={t('wizard.maritalReq')}
                value={profile.maritalStatus || 'Never Married'}
                error={errors.maritalStatus}
                onChange={(e) => updateField('maritalStatus', e.target.value)}
              >
                <option value="Never Married">{trValue('Never Married')}</option>
                <option value="Divorced">{trValue('Divorced')}</option>
                <option value="Widowed">{trValue('Widowed')}</option>
                <option value="Annulled">{trValue('Annulled')}</option>
              </Select>
              <Select
                label={t('wizard.motherTongueReq')}
                value={profile.motherTongue || ''}
                error={errors.motherTongue}
                onChange={(e) => updateField('motherTongue', e.target.value)}
              >
                <option value="">{t('wizard.selectLanguage')}</option>
                {['Hindi', 'Marathi', 'Gujarati', 'Punjabi', 'Tamil', 'Telugu', 'Kannada', 'Bengali', 'Malayalam', 'English'].map(
                  (l) => (
                    <option key={l} value={l}>
                      {trValue(l)}
                    </option>
                  )
                )}
              </Select>
              <Select
                label={t('wizard.managedByReq')}
                value={profile.managedBy || 'Self'}
                error={errors.managedBy}
                onChange={(e) => updateField('managedBy', e.target.value)}
              >
                <option value="Self">{trValue('Self')}</option>
                <option value="Parents">{trValue('Parents')}</option>
                <option value="Self & Parents">{trValue('Self & Parents')}</option>
                <option value="Guardian">{trValue('Guardian')}</option>
              </Select>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold">{t('wizard.s2Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label={t('wizard.religionReq')}
                value={profile.religion || ''}
                error={errors.religion}
                onChange={(e) => updateField('religion', e.target.value)}
              >
                <option value="">{t('wizard.selectReligion')}</option>
                {['Hindu', 'Sikh', 'Jain', 'Christian', 'Muslim', 'Parsi', 'Buddhist', 'Spiritual / Other'].map(
                  (r) => (
                    <option key={r} value={r}>
                      {trValue(r)}
                    </option>
                  )
                )}
              </Select>
              <Input
                label={t('wizard.communityOpt')}
                value={profile.community || ''}
                onChange={(e) => updateField('community', e.target.value)}
                placeholder="e.g. Maratha, Khatri, Brahmin"
              />
              <Input
                label={t('wizard.subCommunityOpt')}
                value={profile.subCommunity || ''}
                onChange={(e) => updateField('subCommunity', e.target.value)}
                placeholder="Optional"
              />
            </div>

            <Textarea
              label={t('wizard.aboutReq')}
              rows={4}
              value={profile.about || ''}
              error={errors.about}
              onChange={(e) => updateField('about', e.target.value)}
              placeholder="Share your upbringing, outlook on life, and what brings you joy..."
            />

            <Input
              label={t('wizard.personalityReq')}
              value={profile.personality || ''}
              error={errors.personality}
              onChange={(e) => updateField('personality', e.target.value)}
              placeholder="e.g. Warm, grounded, intellectually curious, family-oriented"
            />

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#5A544F]">{t('wizard.hobbiesLabel')}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={hobbyInput}
                  onChange={(e) => setHobbyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && hobbyInput.trim()) {
                      e.preventDefault();
                      updateField('hobbies', [...(profile.hobbies || []), hobbyInput.trim()]);
                      setHobbyInput('');
                    }
                  }}
                  placeholder="Add hobby and press Enter (e.g. Classical Music)"
                  className="flex-1 rounded-lg border border-[#DCD4C8] bg-white px-3.5 py-2 text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!hobbyInput.trim()) return;
                    updateField('hobbies', [...(profile.hobbies || []), hobbyInput.trim()]);
                    setHobbyInput('');
                  }}
                >
                  {t('wizard.addBtn')}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {(profile.hobbies || []).map((h, i) => (
                  <span
                    key={h + i}
                    className="inline-flex items-center gap-1.5 text-xs bg-[#F3EEE6] text-[#252525] px-3 py-1.5 rounded-md"
                  >
                    {h}
                    <button
                      type="button"
                      aria-label={`Remove ${h}`}
                      onClick={() =>
                        updateField(
                          'hobbies',
                          (profile.hobbies || []).filter((_, idx) => idx !== i)
                        )
                      }
                      className="text-[#77716D] hover:text-[#641E32]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold">{t('wizard.s3Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('wizard.educationReq')}
                value={profile.education || ''}
                error={errors.education}
                onChange={(e) => updateField('education', e.target.value)}
                placeholder="e.g. MBA, M.Arch, MD, B.Tech"
              />
              <Input
                label={t('wizard.college')}
                value={profile.college || ''}
                onChange={(e) => updateField('college', e.target.value)}
                placeholder="e.g. IIT Bombay, London Business School"
              />
              <Input
                label={t('wizard.occupationReq')}
                value={profile.occupation || ''}
                error={errors.occupation}
                onChange={(e) => updateField('occupation', e.target.value)}
                placeholder="e.g. Product Director, Physician, Architect"
              />
              <Input
                label={t('wizard.company')}
                value={profile.company || ''}
                onChange={(e) => updateField('company', e.target.value)}
                placeholder="Organization name"
              />
              <Select
                label={t('wizard.incomeReq')}
                value={profile.annualIncome || ''}
                error={errors.annualIncome}
                onChange={(e) => updateField('annualIncome', e.target.value)}
              >
                <option value="">{t('wizard.selectIncome')}</option>
                <option value="₹15L – ₹25L">₹15L – ₹25L</option>
                <option value="₹25L – ₹40L">₹25L – ₹40L</option>
                <option value="₹40L – ₹50L">₹40L – ₹50L</option>
                <option value="₹50L – ₹75L">₹50L – ₹75L</option>
                <option value="₹75L – ₹1Cr">₹75L – ₹1Cr</option>
                <option value="₹1Cr+">₹1Cr+</option>
                <option value="Prefer not to disclose">{trValue('Prefer not to disclose')}</option>
              </Select>
              <Input
                label={t('wizard.workLocReq')}
                value={profile.workLocation || ''}
                error={errors.workLocation}
                onChange={(e) => updateField('workLocation', e.target.value)}
                placeholder="e.g. Mumbai, Bengaluru, London"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold">{t('wizard.s4Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('wizard.fatherNameReq')}
                value={profile.fatherName || ''}
                error={errors.fatherName}
                onChange={(e) => updateField('fatherName', e.target.value)}
              />
              <Input
                label={t('wizard.fatherOcc')}
                value={profile.fatherOccupation || ''}
                onChange={(e) => updateField('fatherOccupation', e.target.value)}
              />
              <Input
                label={t('wizard.motherNameReq')}
                value={profile.motherName || ''}
                error={errors.motherName}
                onChange={(e) => updateField('motherName', e.target.value)}
              />
              <Input
                label={t('wizard.motherOcc')}
                value={profile.motherOccupation || ''}
                onChange={(e) => updateField('motherOccupation', e.target.value)}
              />
              <Input
                label={t('wizard.brothers')}
                type="number"
                min={0}
                max={10}
                value={profile.brothers ?? 0}
                onChange={(e) => updateField('brothers', Number(e.target.value) || 0)}
              />
              <Input
                label={t('wizard.sisters')}
                type="number"
                min={0}
                max={10}
                value={profile.sisters ?? 0}
                onChange={(e) => updateField('sisters', Number(e.target.value) || 0)}
              />
              <Select
                label={t('wizard.familyTypeReq')}
                value={profile.familyType || 'Nuclear'}
                error={errors.familyType}
                onChange={(e) => updateField('familyType', e.target.value)}
              >
                <option value="Nuclear">{trValue('Nuclear')}</option>
                <option value="Joint">{trValue('Joint')}</option>
                <option value="Extended">{trValue('Extended')}</option>
              </Select>
              <Select
                label={t('wizard.familyValuesReq')}
                value={profile.familyValues || 'Moderate'}
                error={errors.familyValues}
                onChange={(e) => updateField('familyValues', e.target.value)}
              >
                <option value="Traditional">{trValue('Traditional')}</option>
                <option value="Moderate">{trValue('Moderate')}</option>
                <option value="Moderate & Cultured">{trValue('Moderate & Cultured')}</option>
                <option value="Liberal">{trValue('Liberal')}</option>
              </Select>
              <Input
                label={t('wizard.familyLocationReq')}
                value={profile.familyLocation || ''}
                error={errors.familyLocation}
                onChange={(e) => updateField('familyLocation', e.target.value)}
                placeholder="e.g. Pune, Jaipur, Chennai"
              />
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold">{t('wizard.s5Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label={t('wizard.foodPrefReq')}
                value={profile.diet || 'Vegetarian'}
                error={errors.diet}
                onChange={(e) => updateField('diet', e.target.value)}
              >
                <option value="Vegetarian">{trValue('Vegetarian')}</option>
                <option value="Jain Vegetarian">{trValue('Jain Vegetarian')}</option>
                <option value="Eggetarian">{trValue('Eggetarian')}</option>
                <option value="Non-Vegetarian">{trValue('Non-Vegetarian')}</option>
                <option value="Vegan">{trValue('Vegan')}</option>
              </Select>
              <Select
                label={t('wizard.smokingReq')}
                value={profile.smoking || 'No'}
                error={errors.smoking}
                onChange={(e) => updateField('smoking', e.target.value)}
              >
                <option value="No">{trValue('No')}</option>
                <option value="Occasionally">{trValue('Occasionally')}</option>
              </Select>
              <Select
                label={t('wizard.drinkingReq')}
                value={profile.drinking || 'Never'}
                error={errors.drinking}
                onChange={(e) => updateField('drinking', e.target.value)}
              >
                <option value="Never">{trValue('Never')}</option>
                <option value="Socially">{trValue('Socially')}</option>
                <option value="Occasionally">{trValue('Occasionally')}</option>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#5A544F]">{t('wizard.languagesKnownReq')}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={langInput}
                  onChange={(e) => setLangInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && langInput.trim()) {
                      e.preventDefault();
                      updateField('languagesKnown', [...(profile.languagesKnown || []), langInput.trim()]);
                      setLangInput('');
                    }
                  }}
                  placeholder="Add language and press Enter (e.g. English, Hindi)"
                  className="flex-1 rounded-lg border border-[#DCD4C8] bg-white px-3.5 py-2 text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!langInput.trim()) return;
                    updateField('languagesKnown', [...(profile.languagesKnown || []), langInput.trim()]);
                    setLangInput('');
                  }}
                >
                  {t('wizard.addBtn')}
                </Button>
              </div>
              {errors.languagesKnown && <p className="text-xs text-[#DC2626]">{errors.languagesKnown}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                {(profile.languagesKnown || []).map((l, i) => (
                  <span
                    key={l + i}
                    className="inline-flex items-center gap-1.5 text-xs bg-[#F3EEE6] text-[#252525] px-3 py-1.5 rounded-md"
                  >
                    {trValue(l)}
                    <button
                      type="button"
                      aria-label={`Remove ${l}`}
                      onClick={() =>
                        updateField(
                          'languagesKnown',
                          (profile.languagesKnown || []).filter((_, idx) => idx !== i)
                        )
                      }
                      className="text-[#77716D] hover:text-[#641E32]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <Textarea
              label={t('wizard.lifestyleNotesOpt')}
              rows={3}
              value={profile.lifestyleNotes || ''}
              onChange={(e) => updateField('lifestyleNotes', e.target.value)}
              placeholder="Wellness routines, travel preferences, spiritual or cultural practices..."
            />
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold">{t('wizard.s6Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('wizard.prefMinAge')}
                type="number"
                min={18}
                max={65}
                value={profile.prefAgeMin ?? 24}
                error={errors.prefAge}
                onChange={(e) => updateField('prefAgeMin', Number(e.target.value) || 24)}
              />
              <Input
                label={t('wizard.prefMaxAge')}
                type="number"
                min={18}
                max={70}
                value={profile.prefAgeMax ?? 34}
                onChange={(e) => updateField('prefAgeMax', Number(e.target.value) || 34)}
              />
              <Select
                label={t('wizard.prefMinHeight')}
                value={profile.prefHeightMin || `5'2"`}
                onChange={(e) => updateField('prefHeightMin', e.target.value)}
              >
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.inches} value={h.label}>
                    {h.label}
                  </option>
                ))}
              </Select>
              <Select
                label={t('wizard.prefMaxHeight')}
                value={profile.prefHeightMax || `6'2"`}
                onChange={(e) => updateField('prefHeightMax', e.target.value)}
              >
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.inches} value={h.label}>
                    {h.label}
                  </option>
                ))}
              </Select>
              <Input
                label={t('wizard.prefEduReq')}
                value={profile.prefEducation || ''}
                error={errors.prefEducation}
                onChange={(e) => updateField('prefEducation', e.target.value)}
                placeholder="e.g. Graduate / Postgraduate"
              />
              <Input
                label={t('wizard.prefOcc')}
                value={profile.prefOccupation || ''}
                onChange={(e) => updateField('prefOccupation', e.target.value)}
                placeholder="e.g. Open to all fulfilled professions"
              />
              <Input
                label={t('wizard.prefLocReq')}
                value={profile.prefLocation || ''}
                error={errors.prefLocation}
                onChange={(e) => updateField('prefLocation', e.target.value)}
                placeholder="e.g. Mumbai, Pune, Bengaluru"
              />
              <Input
                label={t('wizard.prefRel')}
                value={profile.prefReligion || ''}
                onChange={(e) => updateField('prefReligion', e.target.value)}
                placeholder="Optional"
              />
            </div>
            <Textarea
              label={t('wizard.otherExpectations')}
              rows={3}
              value={profile.prefExpectations || ''}
              onChange={(e) => updateField('prefExpectations', e.target.value)}
              placeholder="Share what matters most to you in a lifelong partnership..."
            />
          </div>
        )}

        {step === 7 && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold">{t('wizard.s7Title')}</h2>
            <p className="text-sm text-[#77716D]">
              {t('wizard.photoHelp')}
            </p>

            <div className="border-2 border-dashed border-[#D8CFC4] rounded-xl p-8 text-center bg-[#FAF8F4] space-y-3">
              <ImagePlus className="w-8 h-8 text-[#641E32] mx-auto" />
              <p className="text-sm font-medium text-[#252525]">
                {t('wizard.selectPhotosPrompt')}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
                id="biodata-photo-upload"
              />
              <Button
                type="button"
                variant="outline"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-4 h-4" />
                {uploading ? t('wizard.uploading') : t('wizard.choosePhotos')}
              </Button>
              {errors.primaryPhoto && <p className="text-xs text-[#DC2626]">{errors.primaryPhoto}</p>}
            </div>

            {(profile.photos || []).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {(profile.photos || []).map((url) => {
                  const isPrimary = profile.primaryPhoto === url;
                  return (
                    <div
                      key={url}
                      className={`rounded-xl overflow-hidden border bg-white ${
                        isPrimary ? 'border-[#641E32] ring-2 ring-[#641E32]/20' : 'border-[#E5DDD1]'
                      }`}
                    >
                      <div className="aspect-[3/4] bg-[#EFE8DD]">
                        <img src={url} alt="Uploaded portrait" className="w-full h-full object-cover" />
                      </div>
                      <div className="p-2 flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => updateField('primaryPhoto', url)}
                          className={`text-xs font-medium inline-flex items-center gap-1 px-2 py-1 rounded ${
                            isPrimary
                              ? 'bg-[#641E32] text-white'
                              : 'text-[#5A544F] hover:bg-[#F3EEE6]'
                          }`}
                        >
                          <Star className="w-3 h-3" />
                          {isPrimary ? t('wizard.primary') : t('wizard.setPrimary')}
                        </button>
                        <button
                          type="button"
                          aria-label="Remove photo"
                          onClick={() => removePhoto(url)}
                          className="p-1.5 text-[#77716D] hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 8 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE9E0] pb-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold">{t('wizard.s8Title')}</h2>
                <p className="text-sm text-[#77716D]">
                  {t('wizard.s8Sub')}
                </p>
              </div>
              <span className="text-sm font-medium text-[#641E32] tabular-nums">
                {t('wizard.completion')}: {percentage}%
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              {[
                {
                  title: t('wizard.step1'),
                  stepNum: 1,
                  lines: [
                    `${profile.fullName} · ${trValue(profile.gender || 'Bride')}`,
                    `${computedAge} ${t('detail.years')} · ${profile.height || '—'} · ${trValue(profile.maritalStatus || 'Never Married')}`,
                    `${t('detail.motherTongue')}: ${profile.motherTongue ? trValue(profile.motherTongue) : '—'} · ${trValue(profile.managedBy || 'Self')}`,
                  ],
                },
                {
                  title: t('wizard.step2'),
                  stepNum: 2,
                  lines: [
                    `${profile.religion ? trValue(profile.religion) : '—'} · ${profile.community ? trValue(profile.community) : '—'}`,
                    profile.personality || '—',
                    profile.about || '—',
                  ],
                },
                {
                  title: t('wizard.step3'),
                  stepNum: 3,
                  lines: [
                    `${profile.education || '—'} (${profile.college || '—'})`,
                    `${profile.occupation || '—'} · ${profile.company || '—'}`,
                    `${profile.annualIncome || '—'} · ${profile.workLocation ? trValue(profile.workLocation) : '—'}`,
                  ],
                },
                {
                  title: t('wizard.step4'),
                  stepNum: 4,
                  lines: [
                    `${t('detail.father')}: ${profile.fatherName || '—'} (${profile.fatherOccupation || '—'})`,
                    `${t('detail.mother')}: ${profile.motherName || '—'} (${profile.motherOccupation || '—'})`,
                    `${trValue(profile.familyType || 'Nuclear')} · ${trValue(profile.familyValues || 'Moderate')} · ${profile.familyLocation ? trValue(profile.familyLocation) : '—'}`,
                  ],
                },
                {
                  title: t('wizard.step5'),
                  stepNum: 5,
                  lines: [
                    `${trValue(profile.diet || 'Vegetarian')} · ${trValue(profile.smoking || 'No')} · ${trValue(profile.drinking || 'Never')}`,
                    `${(profile.languagesKnown || []).map((l) => trValue(l)).join(', ') || '—'}`,
                    `${profile.prefAgeMin}–${profile.prefAgeMax} ${t('detail.years')}, ${profile.prefLocation || '—'}`,
                  ],
                },
                {
                  title: t('wizard.step7'),
                  stepNum: 7,
                  lines: [
                    `${(profile.photos || []).length}`,
                    profile.primaryPhoto ? t('wizard.primary') : '—',
                  ],
                },
              ].map((sec) => (
                <div key={sec.title} className="border border-[#ECE5DC] rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-lg font-semibold text-[#252525]">{sec.title}</h3>
                    <button
                      type="button"
                      onClick={() => setStep(sec.stepNum)}
                      className="text-xs text-[#641E32] inline-flex items-center gap-1 hover:underline"
                    >
                      <Edit3 className="w-3 h-3" /> {t('wizard.editBtn')}
                    </button>
                  </div>
                  {sec.lines.map((line, i) => (
                    <p key={i} className="text-xs text-[#5A544F] line-clamp-2">
                      {line}
                    </p>
                  ))}
                </div>
              ))}
            </div>

            {/* Step 8 Listing Payment Gate / Receipt */}
            {profile.paymentStatus === 'PAID' ? (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#065F46] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="font-serif text-xl font-semibold text-[#065F46]">
                      {t('wizard.paymentCompletedTitle')} ({formatInr(profile.paymentAmount || 0)})
                    </h3>
                    <p className="text-xs text-[#047857]">{t('wizard.paymentCompletedDesc')}</p>
                    {profile.paymentRef && (
                      <p className="text-xs font-mono text-[#065F46] pt-0.5">
                        {t('wizard.paymentRefLabel')}: {profile.paymentRef}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : requiresStep8Payment(paymentConfig.feeInr, profile.paymentStatus) ? (
              <form
                onSubmit={handlePayAndSubmit}
                className="rounded-2xl border border-[#DFD2C0] bg-[#FAF8F4] p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8DFD3] pb-4">
                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#641E32] font-semibold">
                      <Lock className="w-3.5 h-3.5" />
                      <span>{t('wizard.paymentTitle')}</span>
                    </div>
                    <p className="text-sm text-[#4A4440]">{t('wizard.paymentDesc')}</p>
                    {paymentConfig.instructions && (
                      <p className="text-xs text-[#77716D]">{paymentConfig.instructions}</p>
                    )}
                  </div>
                  <div className="bg-white border border-[#E5DDD1] rounded-xl px-4 py-2.5 text-right shrink-0">
                    <span className="block text-[11px] text-[#77716D]">{t('wizard.paymentAmount')}</span>
                    <span className="font-serif text-3xl font-semibold text-[#641E32] tabular-nums">
                      {formatInr(paymentConfig.feeInr)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#5A544F]">
                    {t('wizard.paymentMethod')}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="tablist" aria-label={t('wizard.paymentMethod')}>
                    {(
                      [
                        { id: 'UPI', label: t('wizard.methodUpi'), icon: <Smartphone className="w-4 h-4" /> },
                        { id: 'CARD', label: t('wizard.methodCard'), icon: <CreditCard className="w-4 h-4" /> },
                        { id: 'NETBANKING', label: t('wizard.methodNetbanking'), icon: <Landmark className="w-4 h-4" /> },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        role="tab"
                        aria-selected={paymentMethod === m.id}
                        onClick={() => {
                          setPaymentMethod(m.id);
                          setPaymentError('');
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                          paymentMethod === m.id
                            ? 'border-[#641E32] bg-[#641E32] text-[#FAF8F4]'
                            : 'border-[#DCD4C8] bg-white text-[#252525] hover:border-[#641E32]'
                        }`}
                      >
                        {m.icon}
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <Input
                  label={
                    paymentMethod === 'UPI'
                      ? t('wizard.upiLabel')
                      : paymentMethod === 'CARD'
                        ? t('wizard.cardLabel')
                        : t('wizard.bankLabel')
                  }
                  placeholder={
                    paymentMethod === 'UPI'
                      ? t('wizard.upiPlaceholder')
                      : paymentMethod === 'CARD'
                        ? t('wizard.cardPlaceholder')
                        : t('wizard.bankPlaceholder')
                  }
                  value={paymentDetail}
                  onChange={(e) => {
                    setPaymentDetail(e.target.value);
                    if (paymentError) setPaymentError('');
                  }}
                  error={paymentError}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-xs text-[#77716D] tabular-nums">
                    {t('wizard.completion')}: {percentage}%
                  </p>
                  <Button type="submit" size="lg" disabled={paying || saving}>
                    <Send className="w-4 h-4" />
                    {paying
                      ? t('wizard.processingPayment')
                      : `${t('wizard.payAndSubmit')} (${formatInr(paymentConfig.feeInr)})`}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="rounded-xl border border-[#E5D3B3] bg-[#F9F4EB] p-4 text-xs text-[#5A4728]">
                {t('wizard.complimentaryNote')}
              </div>
            )}
          </div>
        )}

        {/* Footer Controls */}
        <div className="pt-6 border-t border-[#EFE9E0] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button type="button" variant="outline" onClick={handlePrev}>
                <ChevronLeft className="w-4 h-4" /> {t('wizard.previous')}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => persistDraft(profile, false)}>
              {t('wizard.saveDraft')}
            </Button>
          </div>

          {step < 8 ? (
            <Button type="button" onClick={handleNext}>
              {t('wizard.continue')} <ChevronRight className="w-4 h-4" />
            </Button>
          ) : requiresStep8Payment(paymentConfig.feeInr, profile.paymentStatus) ? (
            <span className="text-xs font-medium text-[#641E32]">
              {t('wizard.paymentRequiredHint')}
            </span>
          ) : (
            <Button type="button" size="lg" disabled={saving} onClick={handleFinalSubmit}>
              <Send className="w-4 h-4" />
              {saving ? t('wizard.submitting') : t('wizard.submitApproval')}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
