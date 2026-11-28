import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { AnimatePresence, motion } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { BackToTopButton } from './components/common/BackToTopButton';
import { MatrimonialIntro } from './components/common/MatrimonialIntro';
import { shouldShowIntro } from './utils/introConfig';
import { LandingPage } from './pages/LandingPage';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { ProfileDetailPage } from './pages/ProfileDetailPage';
import { AuthPage } from './pages/AuthPage';
import { BiodataWizardPage } from './pages/BiodataWizardPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { apiFetch } from './services/api';
import type { InterestItem, ProfileFilters } from './types/matrimonial';

function AppShell() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [discoveryInitialFilters, setDiscoveryInitialFilters] = useState<Partial<ProfileFilters> | undefined>(
    undefined
  );
  const [shortlistedIds, setShortlistedIds] = useState<number[]>([]);
  const [sentInterestProfileIds, setSentInterestProfileIds] = useState<number[]>([]);
  const [introDone, setIntroDone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    return !shouldShowIntro(reduced);
  });

  const lenisRef = useRef<Lenis | null>(null);

  // Smooth Lenis scrolling
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Sync user's shortlist & sent interests when logged in
  const syncMemberActions = useCallback(async () => {
    if (!user || user.role === 'ADMIN') {
      setShortlistedIds([]);
      setSentInterestProfileIds([]);
      return;
    }
    try {
      const [shortRes, intRes] = await Promise.all([
        apiFetch<{ shortlistedIds: number[] }>('/api/shortlists'),
        apiFetch<{ sent: InterestItem[] }>('/api/interests'),
      ]);
      setShortlistedIds(shortRes.shortlistedIds);
      setSentInterestProfileIds(intRes.sent.map((i) => i.receiverProfileId));
    } catch {
      // silent
    }
  }, [user]);

  useEffect(() => {
    syncMemberActions();
  }, [syncMemberActions]);

  const navigate = useCallback((path: string, state?: Record<string, unknown>) => {
    if (path === '/browse' && state) {
      setDiscoveryInitialFilters(state as Partial<ProfileFilters>);
    } else if (path === '/browse' && !state) {
      setDiscoveryInitialFilters(undefined);
    }
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    lenisRef.current?.scrollTo(0, { immediate: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const scrollToTop = useCallback(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lenisRef.current && !prefersReduced) {
      lenisRef.current.scrollTo(0, { duration: 0.85 });
      return;
    }
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  }, []);

  const handleToggleShortlist = async (profileId: number) => {
    if (!user) {
      showToast('Please sign in or register to shortlist profiles.', 'info');
      navigate('/login');
      return;
    }
    if (user.role === 'ADMIN') {
      showToast('Administrator accounts cannot shortlist profiles.', 'info');
      return;
    }
    const isSaved = shortlistedIds.includes(profileId);
    try {
      if (isSaved) {
        await apiFetch(`/api/shortlists/${profileId}`, { method: 'DELETE' });
        setShortlistedIds((prev) => prev.filter((id) => id !== profileId));
        showToast('Removed from shortlist.', 'info');
      } else {
        await apiFetch(`/api/shortlists/${profileId}`, { method: 'POST' });
        setShortlistedIds((prev) => [...prev, profileId]);
        showToast('Added to your shortlist.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update shortlist.', 'error');
    }
  };

  const handleSendInterest = async (profileId: number, message?: string) => {
    if (!user) {
      showToast('Please sign in or register to send an interest request.', 'info');
      navigate('/login');
      return;
    }
    if (user.role === 'ADMIN') {
      showToast('Administrator accounts cannot send interests.', 'info');
      return;
    }
    try {
      await apiFetch('/api/interests', {
        method: 'POST',
        body: JSON.stringify({ receiverProfileId: profileId, message }),
      });
      setSentInterestProfileIds((prev) => [...prev, profileId]);
      showToast('Interest request sent respectfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send interest.', 'error');
    }
  };

  const profileMatch = currentPath.match(/^\/profile\/(\d+)$/);

  const renderPage = () => {
    if (currentPath === '/') {
      return (
        <LandingPage
          onNavigate={navigate}
          shortlistedIds={shortlistedIds}
          sentInterestProfileIds={sentInterestProfileIds}
          onToggleShortlist={handleToggleShortlist}
          onSendInterest={(id) => handleSendInterest(id)}
        />
      );
    }
    if (currentPath === '/browse') {
      return (
        <DiscoveryPage
          initialFilters={discoveryInitialFilters}
          shortlistedIds={shortlistedIds}
          sentInterestProfileIds={sentInterestProfileIds}
          onNavigate={navigate}
          onToggleShortlist={handleToggleShortlist}
          onSendInterest={(id) => handleSendInterest(id)}
        />
      );
    }
    if (profileMatch) {
      return (
        <ProfileDetailPage
          profileId={Number(profileMatch[1])}
          shortlistedIds={shortlistedIds}
          sentInterestProfileIds={sentInterestProfileIds}
          onNavigate={navigate}
          onToggleShortlist={handleToggleShortlist}
          onSendInterestWithNote={(id, msg) => handleSendInterest(id, msg)}
        />
      );
    }
    if (currentPath === '/login') {
      return <AuthPage initialMode="login" onNavigate={navigate} />;
    }
    if (currentPath === '/register') {
      return <AuthPage initialMode="register" onNavigate={navigate} />;
    }
    if (currentPath === '/biodata/create') {
      return <BiodataWizardPage onNavigate={navigate} />;
    }
    if (currentPath === '/dashboard') {
      if (user?.role === 'ADMIN') {
        return <AdminDashboardPage onNavigate={navigate} />;
      }
      return (
        <UserDashboardPage
          onNavigate={navigate}
          shortlistedIds={shortlistedIds}
          sentInterestProfileIds={sentInterestProfileIds}
          onToggleShortlist={handleToggleShortlist}
          onSendInterest={(id) => handleSendInterest(id)}
        />
      );
    }
    if (currentPath === '/admin') {
      return <AdminDashboardPage onNavigate={navigate} />;
    }
    return (
      <LandingPage
        onNavigate={navigate}
        shortlistedIds={shortlistedIds}
        sentInterestProfileIds={sentInterestProfileIds}
        onToggleShortlist={handleToggleShortlist}
        onSendInterest={(id) => handleSendInterest(id)}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#252525]">
      {!introDone && <MatrimonialIntro onComplete={() => setIntroDone(true)} />}
      <Navbar currentPath={currentPath} onNavigate={navigate} />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPath}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer onNavigate={navigate} />
      <BackToTopButton onScrollToTop={scrollToTop} />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
