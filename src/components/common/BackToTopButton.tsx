import { ArrowUp } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLanguage } from '../../context/LanguageContext';
import { usePageScrolled } from '../../hooks/usePageScrolled';

interface BackToTopButtonProps {
  onScrollToTop: () => void;
}

export function BackToTopButton({ onScrollToTop }: BackToTopButtonProps) {
  const { t } = useLanguage();
  const isScrolled = usePageScrolled();

  return (
    <AnimatePresence>
      {isScrolled && (
        <motion.button
          key="vivah-back-to-top"
          type="button"
          data-testid="back-to-top-btn"
          onClick={onScrollToTop}
          aria-label={t('common.backToTop')}
          title={t('common.backToTop')}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-20 right-5 z-[35] inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] rounded-lg bg-[#641E32] text-[#FAF8F4] border border-[#C5A46D]/65 shadow-xl hover:bg-[#501627] hover:border-[#E6C78B] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A46D] focus-visible:ring-offset-2"
        >
          <ArrowUp className="w-4 h-4 text-[#E6C78B] shrink-0" />
          <span className="hidden sm:inline text-xs font-medium tracking-wide">
            {t('common.backToTop')}
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
