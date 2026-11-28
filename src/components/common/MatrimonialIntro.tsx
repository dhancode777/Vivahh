import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useLanguage } from '../../context/LanguageContext';
import { INTRO_DISPLAY_DURATION_MS, INTRO_EXIT_DURATION_MS } from '../../utils/introConfig';

interface MatrimonialIntroProps {
  onComplete: () => void;
}

const SILKY_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function MatrimonialIntro({ onComplete }: MatrimonialIntroProps) {
  const { t } = useLanguage();
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, INTRO_DISPLAY_DURATION_MS);

    const doneTimer = window.setTimeout(() => {
      document.body.style.overflow = previousOverflow;
      onComplete();
    }, INTRO_DISPLAY_DURATION_MS + INTRO_EXIT_DURATION_MS);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      document.body.style.overflow = previousOverflow;
    };
  }, [onComplete]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      document.body.style.overflow = '';
      onComplete();
    }, 380);
  };

  return (
    <motion.div
      data-testid="matrimonial-intro"
      role="dialog"
      aria-modal="true"
      aria-label={t('brand.name')}
      initial={{ opacity: 1, scale: 1 }}
      animate={{
        opacity: exiting ? 0 : 1,
        scale: exiting ? 1.028 : 1,
        filter: exiting ? 'blur(4px)' : 'blur(0px)',
      }}
      transition={{ duration: INTRO_EXIT_DURATION_MS / 1000, ease: SILKY_EASE }}
      style={{
        willChange: 'opacity, transform, filter',
        backgroundImage:
          'radial-gradient(circle at 50% 44%, rgba(126, 36, 61, 0.46) 0%, rgba(44, 13, 23, 0.93) 56%, #19070C 100%)',
      }}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center px-6 overflow-hidden bg-[#220B12] text-[#FAF8F4] select-none"
    >
      {/* Subtle outer ceremonial invitation frame */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: exiting ? 0 : 1 }}
        transition={{ duration: 0.9, ease: SILKY_EASE }}
        className="pointer-events-none absolute inset-4 sm:inset-7 rounded-2xl border border-[#C5A46D]/25"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: exiting ? 0 : 1 }}
        transition={{ delay: 0.12, duration: 0.9, ease: SILKY_EASE }}
        className="pointer-events-none absolute inset-6 sm:inset-9 rounded-xl border border-[#C5A46D]/12"
      />

      {/* Ambient radial gold halo with gentle breathing bloom */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: exiting ? 0 : 0.78, scale: exiting ? 1.12 : 1.04 }}
        transition={{ duration: 1.5, ease: SILKY_EASE }}
        className="pointer-events-none absolute w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] rounded-full bg-[#C5A46D]/10 blur-3xl"
      />

      {/* Center Matrimonial Crest & Typography */}
      <motion.div
        animate={{
          opacity: exiting ? 0 : 1,
          y: exiting ? -12 : 0,
          scale: exiting ? 0.985 : 1,
        }}
        transition={{ duration: 0.5, ease: SILKY_EASE }}
        className="relative z-10 flex flex-col items-center text-center max-w-xl"
      >
        {/* Sacred Union Intertwined Rings & Lotus Crest */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.9, ease: SILKY_EASE }}
          className="mb-6"
        >
          <svg
            width="132"
            height="86"
            viewBox="0 0 132 86"
            fill="none"
            aria-hidden="true"
            className="drop-shadow-[0_6px_18px_rgba(197,164,109,0.24)]"
          >
            <defs>
              <linearGradient id="vivah-intro-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F4DFB0" />
                <stop offset="50%" stopColor="#C5A46D" />
                <stop offset="100%" stopColor="#9D7A41" />
              </linearGradient>
              <linearGradient id="vivah-intro-rose" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E47B8C" />
                <stop offset="100%" stopColor="#8E1F35" />
              </linearGradient>
            </defs>

            {/* Decorative arch halo behind rings */}
            <motion.path
              d="M22 66 C34 22 98 22 110 66"
              stroke="url(#vivah-intro-gold)"
              strokeOpacity="0.35"
              strokeWidth="1"
              strokeDasharray="3 4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.15, ease: SILKY_EASE }}
            />

            {/* Left wedding ring */}
            <motion.circle
              cx="50"
              cy="46"
              r="22"
              stroke="url(#vivah-intro-gold)"
              strokeWidth="2.4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.0, ease: SILKY_EASE }}
            />
            <motion.circle
              cx="50"
              cy="46"
              r="18"
              stroke="url(#vivah-intro-gold)"
              strokeOpacity="0.35"
              strokeWidth="0.9"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.65, ease: SILKY_EASE }}
            />

            {/* Right wedding ring */}
            <motion.circle
              cx="82"
              cy="46"
              r="22"
              stroke="url(#vivah-intro-gold)"
              strokeWidth="2.4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: 0.14, duration: 1.0, ease: SILKY_EASE }}
            />
            <motion.circle
              cx="82"
              cy="46"
              r="18"
              stroke="url(#vivah-intro-gold)"
              strokeOpacity="0.35"
              strokeWidth="0.9"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.65, ease: SILKY_EASE }}
            />

            {/* Central blooming lotus/rose crest where the two rings meet */}
            <motion.g
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.38, duration: 0.75, ease: SILKY_EASE }}
              style={{ transformOrigin: '66px 24px' }}
            >
              <path
                d="M66 11 C69 16 70 21 66 25 C62 21 63 16 66 11 Z"
                fill="url(#vivah-intro-rose)"
              />
              <path
                d="M57 17 C62 17 65 20 66 25 C61 24 58 21 57 17 Z"
                fill="url(#vivah-intro-gold)"
              />
              <path
                d="M75 17 C70 17 67 20 66 25 C71 24 74 21 75 17 Z"
                fill="url(#vivah-intro-gold)"
              />
            </motion.g>
          </svg>
        </motion.div>

        {/* Auspicious matrimonial header */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.7, ease: SILKY_EASE }}
          className="text-xs sm:text-sm tracking-[0.26em] uppercase text-[#E6C78B] font-medium mb-3"
        >
          {t('intro.blessing')}
        </motion.p>

        {/* Editorial Brand Wordmark */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.78, ease: SILKY_EASE }}
          className="flex items-center gap-4 sm:gap-6 mb-4"
        >
          <span className="h-px w-8 sm:w-14 bg-gradient-to-r from-transparent to-[#C5A46D]/70" />
          <h1 className="font-serif text-5xl sm:text-6xl font-semibold tracking-tight text-[#FAF8F4]">
            {t('brand.name')}
          </h1>
          <span className="h-px w-8 sm:w-14 bg-gradient-to-l from-transparent to-[#C5A46D]/70" />
        </motion.div>

        {/* Matrimonial Tagline */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.62, duration: 0.75, ease: SILKY_EASE }}
          className="font-serif italic text-lg sm:text-xl text-[#E9DDD0] tracking-wide"
        >
          {t('intro.tagline')}
        </motion.p>

        {/* Smooth golden progress underline completing gently just before dissolve */}
        <div className="mt-8 w-40 sm:w-48 h-[2px] rounded-full bg-[#C5A46D]/20 overflow-hidden">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: (INTRO_DISPLAY_DURATION_MS - 180) / 1000,
              ease: [0.25, 0.46, 0.45, 0.94],
            }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-gradient-to-r from-[#C5A46D] via-[#F2D9A2] to-[#C5A46D]"
          />
        </div>
      </motion.div>

      {/* Subtle Skip / Enter control */}
      <motion.button
        type="button"
        data-testid="intro-skip-btn"
        onClick={handleSkip}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: exiting ? 0 : 0.85, y: 0 }}
        whileHover={{ opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.55, ease: SILKY_EASE }}
        className="relative z-10 mt-10 px-4 py-2 min-h-[40px] rounded-lg border border-[#C5A46D]/35 bg-[#3B1420]/50 text-xs uppercase tracking-[0.2em] text-[#E6C78B] hover:bg-[#4F1B2B]/80 hover:border-[#E6C78B]/70 transition-colors cursor-pointer whitespace-nowrap"
      >
        {t('intro.skip')}
      </motion.button>
    </motion.div>
  );
}
