import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Shield } from 'lucide-react';
import { Button, Card, Input } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../services/api';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthPageProps {
  initialMode?: AuthMode;
  onNavigate: (path: string) => void;
}

export function AuthPage({ initialMode = 'login', onNavigate }: AuthPageProps) {
  const { login, register } = useAuth();
  const { t, trValue } = useLanguage();
  const { showToast } = useToast();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    profileType: 'Bride' as 'Bride' | 'Groom',
    dob: '',
    termsAccepted: false,
  });

  // Forgot / Reset state
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [issuedCodeHint, setIssuedCodeHint] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const u = await login(loginEmail, loginPassword);
      showToast(`Welcome back, ${u.fullName}.`, 'success');
      onNavigate('/dashboard');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to sign in.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const u = await register(regForm);
      showToast(`Welcome, ${u.fullName}. Let us prepare your biodata.`, 'success');
      onNavigate('/biodata/create');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to register.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; demoResetCode?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      showToast(res.message, 'info');
      if (res.demoResetCode) {
        setIssuedCodeHint(res.demoResetCode);
      }
      setMode('reset');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to request reset.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, code: resetCode, newPassword }),
      });
      showToast(res.message, 'success');
      setIssuedCodeHint('');
      setMode('login');
      setLoginEmail(resetEmail);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reset password.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF8F4] py-12 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Editorial Left Panel */}
        <div className="lg:col-span-5 bg-[#641E32] text-[#FAF8F4] rounded-2xl p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 text-xs text-[#E5CFA2] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('auth.backHome')}
            </button>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight pt-2">
              {mode === 'register'
                ? t('auth.beginDossier')
                : mode === 'login'
                ? t('auth.welcomeBack')
                : t('auth.recovery')}
            </h1>
            <p className="text-sm text-[#E5DCD3] leading-relaxed">
              {t('auth.privacyNote')}
            </p>
          </div>

          <div className="pt-8 border-t border-white/15 space-y-3 text-xs text-[#E5DCD3]">
            <p className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#E5CFA2] shrink-0" />
              <span>{t('auth.onboarding')}</span>
            </p>
            <p className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#E5CFA2] shrink-0" />
              <span>{t('auth.encrypted')}</span>
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="text-[#E5CFA2] underline underline-offset-4 hover:text-white pt-1"
            >
              {t('auth.adminPortalLink')}
            </button>
          </div>
        </div>

        {/* Form Panel */}
        <Card className="lg:col-span-7 p-6 sm:p-8">
          {(mode === 'login' || mode === 'register') && (
            <div className="flex items-center gap-1 p-1 bg-[#F3EEE6] rounded-lg mb-6">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                  mode === 'login' ? 'bg-white text-[#252525] shadow-sm' : 'text-[#77716D] hover:text-[#252525]'
                }`}
              >
                {t('auth.memberLogin')}
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                  mode === 'register' ? 'bg-white text-[#252525] shadow-sm' : 'text-[#77716D] hover:text-[#252525]'
                }`}
              >
                {t('auth.createAccount')}
              </button>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                label={t('auth.email')}
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <Input
                label={t('auth.password')}
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder={t('auth.passwordPlaceholder')}
              />
              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-[#641E32] hover:underline font-medium"
                >
                  {t('auth.forgotPassword')}
                </button>
              </div>
              <Button type="submit" disabled={submitting} className="w-full" size="lg">
                {submitting ? t('auth.signingIn') : t('auth.signInBtn')}
              </Button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-[#5A544F] mb-1.5">{t('auth.registeringFor')}</span>
                <div className="grid grid-cols-2 gap-3">
                  {(['Bride', 'Groom'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setRegForm((p) => ({ ...p, profileType: type }))}
                      className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                        regForm.profileType === type
                          ? 'border-[#641E32] bg-[#F7EFF2] text-[#641E32]'
                          : 'border-[#DCD4C8] bg-white text-[#5A544F] hover:border-[#C5A46D]'
                      }`}
                    >
                      {trValue(type)}
                    </button>
                  ))}
                </div>
              </div>

              <Input
                label={t('auth.fullName')}
                required
                value={regForm.fullName}
                onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Ananya Deshmukh"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={t('auth.email')}
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="ananya@example.com"
                />
                <Input
                  label={t('auth.mobile')}
                  type="tel"
                  required
                  value={regForm.mobile}
                  onChange={(e) => setRegForm((p) => ({ ...p, mobile: e.target.value }))}
                  placeholder="+91 98765 43210"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={t('auth.dob')}
                  type="date"
                  required
                  value={regForm.dob}
                  onChange={(e) => setRegForm((p) => ({ ...p, dob: e.target.value }))}
                />
                <Input
                  label={t('auth.passwordMin')}
                  type="password"
                  required
                  minLength={8}
                  value={regForm.password}
                  onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={t('auth.passwordMinPlaceholder')}
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#5A544F] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={regForm.termsAccepted}
                  onChange={(e) => setRegForm((p) => ({ ...p, termsAccepted: e.target.checked }))}
                  className="mt-0.5 rounded border-[#DCD4C8] text-[#641E32] focus:ring-[#641E32]"
                />
                <span>{t('auth.terms')}</span>
              </label>

              <Button type="submit" disabled={submitting} className="w-full" size="lg">
                {submitting ? t('auth.creating') : t('auth.createBtn')}
              </Button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="flex items-center gap-2 text-[#641E32] mb-2">
                <KeyRound className="w-5 h-5" />
                <h2 className="font-serif text-2xl font-semibold text-[#252525]">{t('auth.forgotTitle')}</h2>
              </div>
              <p className="text-sm text-[#77716D]">{t('auth.forgotDesc')}</p>
              <Input
                label={t('auth.registeredEmail')}
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <div className="flex items-center gap-3 pt-2">
                <Button type="submit" disabled={submitting}>
                  {submitting ? t('auth.sending') : t('auth.requestReset')}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setMode('login')}>
                  {t('auth.backToLogin')}
                </Button>
              </div>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#252525]">{t('auth.resetTitle')}</h2>
              {issuedCodeHint && (
                <div className="p-3.5 rounded-lg bg-[#F9F4EB] border border-[#E5D3B3] text-xs text-[#5A4728]">
                  {t('auth.previewCode')}{' '}
                  <strong className="font-mono text-sm">{issuedCodeHint}</strong>
                </div>
              )}
              <Input
                label={t('auth.email')}
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
              />
              <Input
                label={t('auth.verificationCode')}
                required
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder={t('auth.verificationCode')}
              />
              <Input
                label={t('auth.newPassword')}
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <div className="flex items-center gap-3 pt-2">
                <Button type="submit" disabled={submitting}>
                  {submitting ? t('auth.updating') : t('auth.saveNewPassword')}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setMode('login')}>
                  {t('auth.cancel')}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
