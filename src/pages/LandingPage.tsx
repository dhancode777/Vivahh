import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ChevronDown, MapPin, ShieldCheck, Sparkles, Check } from 'lucide-react';
import { MagneticButton } from '../components/effects/MagneticButton';
import { FallingRosePetals } from '../components/effects/FallingRosePetals';
import { ProfileCard } from '../components/common/ProfileCard';
import { HomepageChatbot } from '../components/common/HomepageChatbot';
import { Button, Input, Textarea } from '../components/ui/Primitives';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import type { BiodataProfile, HomepageContent, SuccessStory } from '../types/matrimonial';

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onNavigate: (path: string, state?: Record<string, unknown>) => void;
  shortlistedIds: number[];
  sentInterestProfileIds: number[];
  onToggleShortlist: (id: number) => void;
  onSendInterest: (id: number) => void;
}

const DEFAULT_HERO_TITLE = 'Where Two Souls Begin Their Journey';
const DEFAULT_HERO_SUBTITLE = 'Discover meaningful connections. Celebrate shared values. Begin your forever.';
const DEFAULT_PROMO_TITLE = 'Private Matchmaking, Rooted in Trust';
const DEFAULT_PROMO_SUBTITLE =
  'Every Vivah profile undergoes discreet editorial review and family verification before joining our curated directory.';
const LEGACY_PROMO_SUBTITLE =
  'Every Aurelia profile undergoes discreet editorial review and family verification before joining our curated directory.';

const DEFAULT_PILLAR_KEYS: Record<string, { titleKey: string; descKey: string }> = {
  'Hand-Reviewed Biodatas': { titleKey: 'home.pillar1Title', descKey: 'home.pillar1Desc' },
  'Privacy by Architecture': { titleKey: 'home.pillar2Title', descKey: 'home.pillar2Desc' },
  'Thoughtful Family Alignment': { titleKey: 'home.pillar3Title', descKey: 'home.pillar3Desc' },
  'Curated Introductions': { titleKey: 'home.pillar4Title', descKey: 'home.pillar4Desc' },
};

export function LandingPage({
  onNavigate,
  shortlistedIds,
  sentInterestProfileIds,
  onToggleShortlist,
  onSendInterest,
}: LandingPageProps) {
  const { user } = useAuth();
  const { t, trValue } = useLanguage();
  const { showToast } = useToast();

  const [content, setContent] = useState<HomepageContent | null>(null);
  const [featuredBrides, setFeaturedBrides] = useState<BiodataProfile[]>([]);
  const [featuredGrooms, setFeaturedGrooms] = useState<BiodataProfile[]>([]);
  const [recentlyJoined, setRecentlyJoined] = useState<BiodataProfile[]>([]);
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [chatbotEnabled, setChatbotEnabled] = useState(false);
  const [fallingRosesEnabled, setFallingRosesEnabled] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Contact form
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sendingContact, setSendingContact] = useState(false);

  const heroSectionRef = useRef<HTMLDivElement>(null);
  const heroPhotoRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{
      content: HomepageContent;
      featuredBrides: BiodataProfile[];
      featuredGrooms: BiodataProfile[];
      recentlyJoined: BiodataProfile[];
      stories: SuccessStory[];
      chatbotEnabled?: boolean;
      fallingRosesEnabled?: boolean;
    }>('/api/public/homepage')
      .then((res) => {
        if (!active) return;
        setContent(res.content);
        setFeaturedBrides(res.featuredBrides);
        setFeaturedGrooms(res.featuredGrooms);
        setRecentlyJoined(res.recentlyJoined);
        setStories(res.stories);
        setChatbotEnabled(Boolean(res.chatbotEnabled));
        setFallingRosesEnabled(res.fallingRosesEnabled !== false);
      })
      .catch(() => {
        showToast('Unable to load curated homepage profiles.', 'error');
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger', {
        y: 22,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      if (heroPhotoRef.current && heroSectionRef.current) {
        gsap.to(heroPhotoRef.current, {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      gsap.utils.toArray<HTMLElement>('.reveal-section').forEach((sec) => {
        gsap.from(sec, {
          y: 16,
          duration: 0.55,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: sec,
            start: 'top 90%',
            once: true,
          },
        });
      });
    }, heroSectionRef);

    return () => ctx.revert();
  }, [featuredBrides.length]);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingContact(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      showToast(res.message, 'success');
      setContactForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send inquiry.', 'error');
    } finally {
      setSendingContact(false);
    }
  };

  const heroTitle =
    !content?.heroTitle || content.heroTitle === DEFAULT_HERO_TITLE
      ? t('home.heroTitle')
      : content.heroTitle;
  const heroSubtitle =
    !content?.heroSubtitle || content.heroSubtitle === DEFAULT_HERO_SUBTITLE
      ? t('home.heroSubtitle')
      : content.heroSubtitle;
  const promoTitle =
    !content?.promoTitle || content.promoTitle === DEFAULT_PROMO_TITLE
      ? t('home.promoTitle')
      : content.promoTitle;
  const promoSubtitle =
    !content?.promoSubtitle ||
    content.promoSubtitle === DEFAULT_PROMO_SUBTITLE ||
    content.promoSubtitle === LEGACY_PROMO_SUBTITLE
      ? t('home.promoSubtitle')
      : content.promoSubtitle;
  const heroImage = content?.heroImage || '/src/assets/images/hero_wedding_editorial_1795757536802.jpg';

  const howItWorks = [
    { num: '01.', title: t('home.step1Title'), desc: t('home.step1Desc') },
    { num: '02.', title: t('home.step2Title'), desc: t('home.step2Desc') },
    { num: '03.', title: t('home.step3Title'), desc: t('home.step3Desc') },
    { num: '04.', title: t('home.step4Title'), desc: t('home.step4Desc') },
  ];

  const faqs = [
    { q: t('home.faq1Q'), a: t('home.faq1A') },
    { q: t('home.faq2Q'), a: t('home.faq2A') },
    { q: t('home.faq3Q'), a: t('home.faq3A') },
    { q: t('home.faq4Q'), a: t('home.faq4A') },
  ];

  return (
    <div ref={heroSectionRef} className="overflow-x-hidden">
      {fallingRosesEnabled && <FallingRosePetals />}
      {/* 1. IMMERSIVE HERO WITH EDITORIAL PHOTOGRAPHY */}
      <section className="relative min-h-[88vh] flex items-center bg-[#231419] text-[#FAF8F4] overflow-hidden">
        <img
          ref={heroPhotoRef}
          src={heroImage}
          alt="Bride and groom in heritage courtyard"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1E0D12]/85 via-[#1E0D12]/38 to-transparent pointer-events-none z-[5]" />

        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-2xl space-y-6">
            <p className="hero-stagger text-xs uppercase tracking-[0.22em] text-[#E5CFA2] font-medium">
              {t('home.eyebrow')}
            </p>
            <h1 className="hero-stagger font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] tracking-tight text-[#FAF8F4]">
              {heroTitle}
            </h1>
            <p className="hero-stagger text-base sm:text-lg text-[#EAE2D8] leading-relaxed max-w-xl">
              {heroSubtitle}
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-4 pt-2">
              <MagneticButton
                type="button"
                onClick={() => onNavigate('/browse')}
                className="px-7 py-3.5 rounded-lg bg-[#C5A46D] text-[#1F1714] font-medium text-sm hover:bg-[#D4B682] inline-flex items-center gap-2 shadow-lg min-h-[46px]"
              >
                <span>{t('home.findPartner')}</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => onNavigate(user ? '/biodata/create' : '/register')}
                className="border-[#E5CFA2]/60 bg-transparent text-[#FAF8F4] hover:bg-[#FAF8F4] hover:text-[#252525]"
              >
                {t('home.createBiodata')}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED BRIDE PROFILES */}
      <section className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 border-b border-[#E8E0D5] pb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-2">
              {t('home.featuredBridesTag')}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
              {t('home.featuredBridesTitle')}
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onNavigate('/browse', { gender: 'Bride' })}
          >
            {t('home.viewAllBrides')} <ArrowRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredBrides.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              shortlisted={shortlistedIds.includes(profile.id)}
              interestSent={sentInterestProfileIds.includes(profile.id)}
              onViewProfile={(id) => onNavigate(`/profile/${id}`)}
              onToggleShortlist={onToggleShortlist}
              onSendInterest={onSendInterest}
            />
          ))}
        </div>
      </section>

      {/* 3. FEATURED GROOM PROFILES */}
      <section className="reveal-section bg-white border-y border-[#EAE2D7] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 border-b border-[#ECE5DC] pb-6">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-2">
                {t('home.featuredGroomsTag')}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
                {t('home.featuredGroomsTitle')}
              </h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onNavigate('/browse', { gender: 'Groom' })}
            >
              {t('home.viewAllGrooms')} <ArrowRight className="w-4 h-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredGrooms.map((profile) => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                shortlisted={shortlistedIds.includes(profile.id)}
                interestSent={sentInterestProfileIds.includes(profile.id)}
                onViewProfile={(id) => onNavigate(`/profile/${id}`)}
                onToggleShortlist={onToggleShortlist}
                onSendInterest={onSendInterest}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. HOW OUR PLATFORM WORKS */}
      <section id="how-it-works" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-2">
            {t('home.howTag')}
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
            {t('home.howTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {howItWorks.map((step) => (
            <div key={step.num} className="border-t border-[#D8CFC4] pt-6 space-y-3">
              <span className="font-serif text-3xl font-semibold text-[#C5A46D] tabular-nums">
                {step.num}
              </span>
              <h3 className="font-serif text-2xl font-semibold text-[#252525]">{step.title}</h3>
              <p className="text-sm text-[#77716D] leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. WHY CHOOSE US */}
      <section className="reveal-section bg-[#641E32] text-[#FAF8F4] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[#E5CFA2]">{t('home.whyTag')}</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight">
              {promoTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#E6DDD4] leading-relaxed">
              {promoSubtitle}
            </p>
            <div className="pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => onNavigate(user ? '/biodata/create' : '/register')}
              >
                {t('home.beginDossier')}
              </Button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {(content?.whyChooseUs || []).map((item, idx) => {
              const mapped = DEFAULT_PILLAR_KEYS[item.title];
              const pillarTitle = mapped ? t(mapped.titleKey) : item.title;
              const pillarDesc = mapped ? t(mapped.descKey) : item.description;
              return (
                <div
                  key={idx}
                  className="border border-white/15 rounded-xl p-6 bg-white/5 space-y-2.5"
                >
                  <div className="flex items-center gap-2 text-[#E5CFA2]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <h3 className="font-serif text-xl font-semibold text-white">{pillarTitle}</h3>
                  </div>
                  <p className="text-sm text-[#E2D8CE] leading-relaxed">{pillarDesc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6 & 7. BROWSE BY RELIGION / COMMUNITY & LOCATION */}
      <section className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div className="space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-1">
              {t('home.religionTag')}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#252525]">
              {t('home.religionTitle')}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {(content?.categories.religions || ['Hindu', 'Sikh', 'Jain', 'Christian', 'Muslim', 'Parsi']).map(
              (rel) => (
                <button
                  key={rel}
                  type="button"
                  onClick={() => onNavigate('/browse', { religion: rel })}
                  className="px-4 py-2.5 rounded-lg border border-[#DCD4C8] bg-white text-sm text-[#252525] hover:border-[#641E32] hover:text-[#641E32] transition-colors"
                >
                  {trValue(rel)}
                </button>
              )
            )}
          </div>
          <div className="pt-2 border-t border-[#E8E0D5]">
            <p className="text-xs text-[#77716D] mb-3">{t('home.popularCommunities')}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {(content?.categories.communities || []).slice(0, 8).map((comm) => (
                <button
                  key={comm}
                  type="button"
                  onClick={() => onNavigate('/browse', { community: comm })}
                  className="text-[#4E4844] hover:text-[#641E32] underline underline-offset-4 decoration-[#D8CFC4]"
                >
                  {trValue(comm)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-1">
              {t('home.locationTag')}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#252525]">{t('home.locationTitle')}</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {(content?.categories.locations || ['Mumbai', 'New Delhi', 'Bengaluru', 'Pune', 'Jaipur', 'London']).map(
              (city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => onNavigate('/browse', { location: city })}
                  className="flex items-center justify-between px-4 py-3 rounded-lg border border-[#DCD4C8] bg-white text-sm font-medium text-[#252525] hover:border-[#641E32] hover:text-[#641E32] transition-colors"
                >
                  <span className="flex items-center gap-2 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
                    <span className="truncate">{trValue(city)}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* 8. RECENTLY JOINED PROFILES */}
      <section className="reveal-section bg-white border-y border-[#EAE2D7] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-2">
                {t('home.recentTag')}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
                {t('home.recentTitle')}
              </h2>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => onNavigate('/browse', { sortBy: 'recent' })}
            >
              {t('home.exploreLatest')}
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentlyJoined.map((profile) => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                shortlisted={shortlistedIds.includes(profile.id)}
                interestSent={sentInterestProfileIds.includes(profile.id)}
                onViewProfile={(id) => onNavigate(`/profile/${id}`)}
                onToggleShortlist={onToggleShortlist}
                onSendInterest={onSendInterest}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 9. SUCCESS STORIES */}
      <section id="success-stories" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-2">
            {t('home.storiesTag')}
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
            {t('home.storiesTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {stories.map((story) => (
            <article
              key={story.id}
              className="bg-white border border-[#E9E2D8] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12"
            >
              <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-[#EFE8DD]">
                <img
                  src={story.imageUrl}
                  alt={story.coupleNames}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <p className="text-xs text-[#77716D]">
                    {story.location} · {story.weddingDate}
                  </p>
                  <h3 className="font-serif text-2xl font-semibold text-[#252525]">
                    {story.coupleNames}
                  </h3>
                  <p className="text-sm text-[#5A544F] leading-relaxed">{story.story}</p>
                </div>
                {story.quote && (
                  <blockquote className="pt-3 border-t border-[#EFE9E0] font-serif italic text-base text-[#641E32]">
                    “{story.quote}”
                  </blockquote>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 10. TESTIMONIALS */}
      <section className="reveal-section bg-[#F3EEE6] border-y border-[#E6DDD1] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-2">
              {t('home.testimonialsTag')}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
              {t('home.testimonialsTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(content?.testimonials || []).map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E5DDD2] rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <p className="text-sm text-[#3F3A37] leading-relaxed">“{item.quote}”</p>
                <div className="pt-4 border-t border-[#EFE9E0]">
                  <p className="font-serif text-lg font-semibold text-[#252525]">{item.author}</p>
                  <p className="text-xs text-[#77716D]">
                    {item.relation} · {item.outcome}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. FAQ */}
      <section className="reveal-section max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-2">
            {t('home.faqTag')}
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
            {t('home.faqTitle')}
          </h2>
        </div>

        <div className="divide-y divide-[#E5DDD2] border-y border-[#E5DDD2]">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="py-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left py-2"
                >
                  <span className="font-serif text-xl font-medium text-[#252525]">{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#641E32] transition-transform shrink-0 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pt-2 pb-1 text-sm text-[#5A544F] leading-relaxed">{faq.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 12. PREMIUM CTA & CONCIERGE CONTACT */}
      <section id="contact" className="reveal-section bg-white border-t border-[#E6DDD1] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium">
              {t('home.ctaTag')}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
              {t('home.ctaTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[#5A544F] leading-relaxed max-w-lg">
              {t('home.ctaDesc')}
            </p>
            <ul className="space-y-2 text-sm text-[#3F3A37]">
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#641E32]" />
                <span>{t('home.ctaBullet1')}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#641E32]" />
                <span>{t('home.ctaBullet2')}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#641E32]" />
                <span>{t('home.ctaBullet3')}</span>
              </li>
            </ul>
            <div className="pt-2 flex flex-wrap gap-3">
              <Button type="button" size="lg" onClick={() => onNavigate(user ? '/biodata/create' : '/register')}>
                <Sparkles className="w-4 h-4" />
                {t('home.createBiodata')}
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={() => onNavigate('/browse')}>
                {t('home.browseDirectory')}
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#FAF8F4] border border-[#E6DDD1] rounded-2xl p-6 sm:p-8">
            <h3 className="font-serif text-2xl font-semibold text-[#252525] mb-1">
              {t('home.contactTitle')}
            </h3>
            <p className="text-xs text-[#77716D] mb-6">
              {t('home.contactSubtitle')}
            </p>
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={t('home.contactName')}
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Kavita Deshmukh"
                />
                <Input
                  label={t('home.contactEmail')}
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="family@example.com"
                />
              </div>
              <Input
                label={t('home.contactSubject')}
                value={contactForm.subject}
                onChange={(e) => setContactForm((p) => ({ ...p, subject: e.target.value }))}
                placeholder={t('home.contactSubject')}
              />
              <Textarea
                label={t('home.contactMessage')}
                rows={4}
                required
                value={contactForm.message}
                onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                placeholder={t('home.contactSubtitle')}
              />
              <Button type="submit" disabled={sendingContact} className="w-full sm:w-auto">
                {sendingContact ? t('home.contactSending') : t('home.contactSend')}
              </Button>
            </form>
          </div>
        </div>
      </section>

      <HomepageChatbot enabled={chatbotEnabled} />
    </div>
  );
}
