import { MapPin, MessageSquare } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { t } = useLanguage();

  return (
    <footer className="bg-[#252525] text-[#FAF8F4] border-t border-[#3A3532]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-4">
          <p className="font-serif text-3xl font-semibold tracking-tight text-[#FAF8F4]">
            {t('brand.name')}
          </p>
          <p className="text-sm text-[#CFC7BE] leading-relaxed max-w-md">{t('footer.tagline')}</p>
          <p className="text-xs text-[#9E958C]">{t('footer.cities')}</p>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h4 className="font-serif text-lg font-medium text-[#E5CFA2]">{t('footer.directory')}</h4>
          <ul className="space-y-2 text-sm text-[#CFC7BE]">
            <li>
              <button type="button" onClick={() => onNavigate('/browse')} className="hover:text-white transition-colors">
                {t('nav.browse')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/register')} className="hover:text-white transition-colors">
                {t('home.createBiodata')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/login')} className="hover:text-white transition-colors">
                {t('footer.memberSignIn')}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/admin')} className="hover:text-white transition-colors">
                {t('footer.adminPortal')}
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h4 className="font-serif text-lg font-medium text-[#E5CFA2]">{t('footer.conciergeDesk')}</h4>
          <div className="space-y-2.5 text-sm text-[#CFC7BE]">
            <button
              type="button"
              onClick={() => onNavigate('/#contact')}
              className="flex items-center gap-2.5 hover:text-white transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-[#C5A46D] shrink-0" />
              <span>{t('home.contactTitle')}</span>
            </button>
            <p className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#C5A46D] shrink-0" />
              <span>Ballard Estate, Fort, Mumbai 400001</span>
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#36312E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9E958C]">
          <p>
            © {new Date().getFullYear()} {t('brand.name')}. {t('footer.rights')}
          </p>
          <div className="flex items-center gap-6">
            <span>{t('footer.privacyArch')}</span>
            <span>{t('footer.sampleNote')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
