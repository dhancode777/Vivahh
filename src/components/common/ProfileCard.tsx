import { useState } from 'react';
import { Bookmark, Heart, ShieldCheck, MapPin, Briefcase, GraduationCap, Lock } from 'lucide-react';
import type { BiodataProfile } from '../../types/matrimonial';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../ui/Primitives';

interface ProfileCardProps {
  profile: BiodataProfile;
  shortlisted?: boolean;
  interestSent?: boolean;
  onViewProfile: (id: number) => void;
  onToggleShortlist?: (id: number) => void;
  onSendInterest?: (id: number) => void;
}

export function ProfileCard({
  profile,
  shortlisted = false,
  interestSent = false,
  onViewProfile,
  onToggleShortlist,
  onSendInterest,
}: ProfileCardProps) {
  const { t, trValue } = useLanguage();
  const [imgError, setImgError] = useState(false);
  const showPhoto = Boolean(profile.primaryPhoto) && !imgError;

  return (
    <article
      data-cursor-label={t('card.viewProfile')}
      className="group bg-white border border-[#E9E2D8] rounded-xl overflow-hidden transition-all duration-300 hover:border-[#C5A46D] flex flex-col"
    >
      <div className="relative aspect-[3/4] bg-[#F2ECE2] overflow-hidden">
        {showPhoto ? (
          <img
            src={profile.primaryPhoto}
            alt={`${profile.fullName} portrait`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F4EDE3] to-[#E6DCCF] text-[#641E32] p-6 text-center">
            <Lock className="w-7 h-7 mb-2 opacity-70" />
            <p className="font-serif text-xl font-semibold">{profile.fullName}</p>
            <p className="text-xs text-[#77716D] mt-1">
              {profile.photoVisibility !== 'PUBLIC' ? t('card.photoLocked') : t('card.photoPending')}
            </p>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/35 to-transparent pointer-events-none" />

        <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-white">
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-serif text-2xl font-semibold leading-none tracking-tight">
                {profile.fullName}
              </h3>
              {profile.verified && (
                <ShieldCheck
                  className="w-4 h-4 text-[#E6C78B] shrink-0"
                  aria-label={t('detail.verified')}
                />
              )}
            </div>
            <p className="text-xs text-white/90 mt-1 tabular-nums">
              {profile.age} {t('card.yrs')} · {profile.height || '—'} · {trValue(profile.religion)}
            </p>
          </div>
        </div>

        {onToggleShortlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleShortlist(profile.id);
            }}
            aria-label={shortlisted ? `Remove ${profile.fullName} from shortlist` : `Shortlist ${profile.fullName}`}
            className={`absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
              shortlisted
                ? 'bg-[#641E32] text-[#FAF8F4]'
                : 'bg-white/90 text-[#252525] hover:bg-white'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${shortlisted ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="text-xs text-[#77716D] flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
            <span className="shrink-0">{trValue(profile.gender)}</span>
            <span aria-hidden="true" className="shrink-0">·</span>
            <span className="truncate">{profile.community ? trValue(profile.community) : trValue(profile.motherTongue)}</span>
            {profile.isDemo && (
              <>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0">{t('card.sample')}</span>
              </>
            )}
          </div>

          <div className="space-y-1.5 text-sm text-[#3F3A37]">
            <p className="flex items-center gap-2 truncate">
              <GraduationCap className="w-4 h-4 text-[#C5A46D] shrink-0" />
              <span className="truncate">{profile.education || 'Postgraduate'}</span>
            </p>
            <p className="flex items-center gap-2 truncate">
              <Briefcase className="w-4 h-4 text-[#C5A46D] shrink-0" />
              <span className="truncate">
                {profile.occupation}
                {profile.company ? `, ${profile.company}` : ''}
              </span>
            </p>
            <p className="flex items-center gap-2 truncate">
              <MapPin className="w-4 h-4 text-[#C5A46D] shrink-0" />
              <span className="truncate">{trValue(profile.workLocation || profile.familyLocation)}</span>
            </p>
          </div>

          <p className="text-xs text-[#77716D] line-clamp-2 leading-relaxed pt-1">
            {profile.about}
          </p>
        </div>

        <div className="pt-3 border-t border-[#F0EAE1] flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onViewProfile(profile.id)}
          >
            {t('card.viewProfile')}
          </Button>
          {onSendInterest && (
            <Button
              type="button"
              variant={interestSent ? 'secondary' : 'primary'}
              size="sm"
              className="flex-1"
              disabled={interestSent}
              onClick={() => onSendInterest(profile.id)}
            >
              <Heart className="w-3.5 h-3.5" />
              {interestSent ? t('card.interestSent') : t('card.sendInterest')}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
