import { useState } from 'react';
import { Award, Globe, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button, Modal } from '../ui/Primitives';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);

  const handleLink = (path: string) => {
    setMobileOpen(false);
    if (path.startsWith('/#')) {
      const id = path.slice(2);
      if (currentPath !== '/') {
        onNavigate('/');
        window.setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    onNavigate(path);
  };

  return (
    <>
      <header className="sticky top-0 z-50 bg-[#FAF8F4] border-b border-[#E8E1D6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Single text wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/');
            }}
            className="font-serif text-2xl font-semibold tracking-tight text-[#641E32] whitespace-nowrap shrink-0"
          >
            {t('brand.name')}
          </a>

          {/* Zone 2: Primary nav links */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#4A4440]">
            <a
              href="/browse"
              onClick={(e) => {
                e.preventDefault();
                handleLink('/browse');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#641E32] ${
                currentPath === '/browse' ? 'text-[#641E32] underline underline-offset-8' : ''
              }`}
            >
              {t('nav.browse')}
            </a>
            <a
              href="/#how-it-works"
              onClick={(e) => {
                e.preventDefault();
                handleLink('/#how-it-works');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#641E32]"
            >
              {t('nav.howItWorks')}
            </a>
            <a
              href="/#success-stories"
              onClick={(e) => {
                e.preventDefault();
                handleLink('/#success-stories');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#641E32]"
            >
              {t('nav.stories')}
            </a>
            <a
              href="/#contact"
              onClick={(e) => {
                e.preventDefault();
                handleLink('/#contact');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#641E32]"
            >
              {t('nav.contact')}
            </a>
            {user ? (
              <a
                href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(user.role === 'ADMIN' ? '/admin' : '/dashboard');
                }}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#641E32] ${
                  currentPath.startsWith('/dashboard') || currentPath.startsWith('/admin')
                    ? 'text-[#641E32] underline underline-offset-8'
                    : ''
                }`}
              >
                {user.role === 'ADMIN' ? t('nav.admin') : t('nav.dashboard')}
              </a>
            ) : (
              <a
                href="/login"
                onClick={(e) => {
                  e.preventDefault();
                  handleLink('/login');
                }}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#641E32] ${
                  currentPath === '/login' ? 'text-[#641E32] underline underline-offset-8' : ''
                }`}
              >
                {t('nav.login')}
              </a>
            )}
          </nav>

          {/* Zone 3: Language Toggle + Credit + Primary CTA */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Language Switcher: ENG | मराठी */}
            <div
              role="group"
              aria-label="Language switch"
              className="inline-flex items-center rounded-lg border border-[#DCD4C8] bg-white p-0.5 text-xs font-medium shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#77716D] ml-1.5 mr-1 hidden sm:inline shrink-0" />
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-[#641E32] text-[#FAF8F4]' : 'text-[#5A544F] hover:text-[#252525]'
                }`}
              >
                ENG
              </button>
              <button
                type="button"
                onClick={() => setLang('mr')}
                aria-pressed={lang === 'mr'}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                  lang === 'mr' ? 'bg-[#641E32] text-[#FAF8F4]' : 'text-[#5A544F] hover:text-[#252525]'
                }`}
              >
                मराठी
              </button>
            </div>

            {/* Credit Button near Create Profile */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex whitespace-nowrap"
              onClick={() => setCreditOpen(true)}
            >
              <Award className="w-3.5 h-3.5 text-[#C5A46D]" />
              {t('nav.credit')}
            </Button>

            {user ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="hidden sm:inline-flex whitespace-nowrap"
                onClick={async () => {
                  await logout();
                  handleLink('/');
                }}
              >
                {t('nav.signOut')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="hidden sm:inline-flex whitespace-nowrap"
                onClick={() => handleLink('/register')}
              >
                {t('nav.createProfile')}
              </Button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden p-2 rounded-lg text-[#252525] hover:bg-[#EFEAE1] min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-[#FAF8F4] border-t border-[#E8E1D6] px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => handleLink('/')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#252525] hover:bg-[#EFEAE1]"
            >
              {t('nav.home')}
            </button>
            <button
              type="button"
              onClick={() => handleLink('/browse')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#252525] hover:bg-[#EFEAE1]"
            >
              {t('nav.browse')}
            </button>
            <button
              type="button"
              onClick={() => handleLink('/#how-it-works')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#252525] hover:bg-[#EFEAE1]"
            >
              {t('nav.howItWorks')}
            </button>
            <button
              type="button"
              onClick={() => handleLink('/#success-stories')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#252525] hover:bg-[#EFEAE1]"
            >
              {t('nav.stories')}
            </button>
            <button
              type="button"
              onClick={() => handleLink('/#contact')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#252525] hover:bg-[#EFEAE1]"
            >
              {t('nav.contact')}
            </button>
            <div className="pt-2 border-t border-[#E8E1D6] flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setMobileOpen(false);
                  setCreditOpen(true);
                }}
              >
                <Award className="w-4 h-4 text-[#C5A46D]" />
                {t('nav.credit')}
              </Button>
              {user ? (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    onClick={() => handleLink(user.role === 'ADMIN' ? '/admin' : '/dashboard')}
                  >
                    {user.role === 'ADMIN' ? t('nav.admin') : t('nav.myDashboard')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={async () => {
                      await logout();
                      handleLink('/');
                    }}
                  >
                    {t('nav.signOut')}
                  </Button>
                </>
              ) : (
                <>
                  <Button type="button" variant="outline" className="w-full" onClick={() => handleLink('/login')}>
                    {t('nav.login')}
                  </Button>
                  <Button type="button" variant="primary" className="w-full" onClick={() => handleLink('/register')}>
                    {t('nav.createProfile')}
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Credit Modal */}
      <Modal
        open={creditOpen}
        onClose={() => setCreditOpen(false)}
        title={t('credit.badge')}
        maxWidth="max-w-md"
      >
        <div className="text-center space-y-4 py-2">
          <div className="w-12 h-12 rounded-full bg-[#F7EFF2] border border-[#E5CFA2] flex items-center justify-center mx-auto">
            <Award className="w-6 h-6 text-[#641E32]" />
          </div>
          <div className="space-y-1.5">
            <p className="font-serif text-2xl sm:text-3xl font-semibold text-[#641E32]">
              {t('credit.title')}
            </p>
            <p className="text-sm text-[#5A544F] leading-relaxed">
              {t('credit.subtitle')}
            </p>
          </div>
          <div className="pt-2">
            <Button type="button" variant="primary" onClick={() => setCreditOpen(false)}>
              {t('credit.close')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
