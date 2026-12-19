import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../utils/api';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Check, Clock, XCircle, CheckCircle2, Mail, CalendarCheck, Palmtree, Users } from 'lucide-react';
import './Login.css';

/* ── Branding config ───────────────────────────────────────────────────────
   Pure presentation — does not affect any auth logic. */
const SUPPORT_EMAIL = 'hr@yantra24x7.com';
const FEATURES = [
  { icon: CalendarCheck, title: 'Attendance, automatically', desc: 'Every check-in and check-out tracked in real time — no spreadsheets, no chasing.' },
  { icon: Palmtree, title: 'Leave, without the back-and-forth', desc: 'Apply, approve and plan time off in a few clicks, holidays included.' },
  { icon: Users, title: 'People records, always current', desc: 'One source of truth for every employee, role and reporting line.' },
];

const Spinner = ({ dark }) => <span className={`spinner${dark ? ' spinner-dark' : ''}`} />;

/* Live clock — a literal nod to the Yantra24x7 "Profits round the clock…"
   tagline, not just decoration. */
function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const pad = (n) => String(n).padStart(2, '0');
  return (
    <div className="clock-badge">
      <span className="clock-dot" />
      <span className="clock-time">
        {pad(now.getHours())}<span className="clock-colon">:</span>{pad(now.getMinutes())}<span className="clock-colon">:</span>{pad(now.getSeconds())}
      </span>
      <span className="clock-date">
        {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
      </span>
    </div>
  );
}

/* ── Top bar ───────────────────────────────────────────────────────────── */
const Topbar = () => (
  <header className="topbar">
    <div className="topbar-brand">
      <div className="brand-chip topbar-chip"><img src="/logo-dark.png" alt="Yantra24x7" /></div>
    </div>
    <div className="topbar-right">
      <span className="status-line"><span className="status-dot" />All systems operational</span>
      <LiveClock />
    </div>
  </header>
);

/* ── Hero — two full-height panels so the page fills the viewport edge to
   edge: the brand story + feature list on the left, the brand's own signal
   mark (radar) behind the sign-in card on the right. No floating island. */
const Hero = ({ children }) => (
  <main className="hero">
    <div className="hero-left">
      <div className="hero-left-bg" aria-hidden="true" />
      <div className="hero-left-content">
        <p className="eyebrow"><span className="live-dot" />Employee Workspace</p>
        <h1 className="headline">Built to run <span className="headline-accent">round the clock.</span></h1>
        <p className="subtext">One sign-in for attendance, leave and people management at Yantra24x7.</p>
        <ul className="feature-list">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <li className="feature-item" key={title}>
              <span className="feature-icon"><Icon size={22} /></span>
              <span className="feature-text">
                <span className="feature-title">{title}</span>
                <span className="feature-desc">{desc}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
    <div className="hero-divider" aria-hidden="true" />
    <div className="hero-right">
      <div className="card-wrap">
        <div className="radar" aria-hidden="true">
          <span className="radar-ring r1" /><span className="radar-ring r2" /><span className="radar-ring r3" /><span className="radar-ring r4" />
          <span className="radar-sweep" />
        </div>
        <div className="auth-card">{children}</div>
      </div>
    </div>
  </main>
);

/* ── STEP 1 — Email ────────────────────────────────────────────────────── */
function StepEmail({ onNext, onGoogleMfaRequired }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { checkEmail } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const val = email.trim();
    if (!val || !val.includes('@')) { setError('Please enter a valid work email.'); return; }
    setLoading(true);
    try {
      const result = await checkEmail(val);
      onNext(val, result);
    } catch (err) {
      // Distinguish a server/connection failure (no response) from a real
      // verification error, so a transient backend hiccup doesn't look like a
      // bad email.
      setError(!err.response
        ? 'Cannot reach the server. Please check your connection and try again.'
        : (err.response?.data?.message || 'Could not verify email. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <span className="brand-rule" aria-hidden="true" />
      <h1 className="step-title">Sign in</h1>
      <p className="step-sub">Enter your work email to continue</p>

      <form className="form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="inp-email">Work Email</label>
          <input
            type="email" id="inp-email" value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@yantra24x7.com" autoComplete="email" autoFocus
          />
        </div>
        {error && <p className="msg-error">{error}</p>}
        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? <Spinner /> : <>Continue <ArrowRight size={16} /></>}
        </button>
      </form>

      {/* Google Sign-In — GIS token flow (unchanged). Renders nothing when
          VITE_GOOGLE_CLIENT_ID is not configured. */}
      <GoogleSignInButton onMfaRequired={onGoogleMfaRequired} />
    </>
  );
}

/* ── STEP 2 — Password ─────────────────────────────────────────────────── */
function StepPassword({ email, firstName, onBack, onForgot, onMfaRequired }) {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!password) { setError('Please enter your password.'); return; }
    setLoading(true);
    try {
      const result = await login(email, password);
      if (result?.mfaRequired) { onMfaRequired?.(result.mfaTicket); return; }
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      setError(!err.response
        ? 'Cannot reach the server. Please check your connection and try again.'
        : (err.response?.data?.message || 'Incorrect password. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="email-back" onClick={onBack}>
        <ArrowLeft size={14} />
        <span className="email-back-addr">{email}</span>
      </button>

      <div className="welcome-block">
        <h1 className="welcome-title">Welcome back</h1>
        <p className="welcome-sub">
          Hi{firstName ? ` ${firstName}` : ''}, enter your password to continue.
        </p>
      </div>

      <form className="form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <div className="label-row">
            <label htmlFor="inp-password">Password</label>
            <button type="button" className="forgot-btn" onClick={onForgot}>Forgot password?</button>
          </div>
          <div className="pw-wrap">
            <input
              type={showPass ? 'text' : 'password'} id="inp-password" value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••" autoComplete="current-password" autoFocus
            />
            <button type="button" className="pw-toggle" onClick={() => setShowPass(v => !v)}
              aria-label={showPass ? 'Hide password' : 'Show password'}>
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        {error && <p className="msg-error">{error}</p>}
        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? <Spinner /> : <>Sign In <ArrowRight size={16} /></>}
        </button>
      </form>
    </>
  );
}

/* ── STEP — Pending approval ───────────────────────────────────────────── */
function StepPending({ email, firstName, onBack }) {
  return (
    <>
      <button type="button" className="email-back" onClick={onBack}>
        <ArrowLeft size={14} /> Use a different email
      </button>
      <div className="status-icon" style={{ background: 'rgba(245,158,11,0.1)' }}>
        <Clock size={26} color="#d97706" />
      </div>
      <h1 className="step-title">Awaiting Approval</h1>
      <p className="step-sub" style={{ marginBottom: 20 }}>
        Hi{firstName ? ` ${firstName}` : ''}, your registration request is being reviewed by an administrator.
      </p>
      <div className="info-card warn">
        <p className="info-card-title">What happens next?</p>
        <ul className="info-list">
          <li>An admin will review your request</li>
          <li>You'll be notified once approved</li>
          <li>Come back here to confirm and access the app</li>
        </ul>
      </div>
      <p className="step-sub" style={{ marginTop: 16, marginBottom: 0 }}>{email}</p>
    </>
  );
}

/* ── STEP — Rejected ───────────────────────────────────────────────────── */
function StepRejected({ email, onBack }) {
  return (
    <>
      <button type="button" className="email-back" onClick={onBack}>
        <ArrowLeft size={14} /> Back
      </button>
      <div className="status-icon" style={{ background: 'rgba(230,51,41,0.1)' }}>
        <XCircle size={26} color="#e63329" />
      </div>
      <h1 className="step-title">Request Not Approved</h1>
      <p className="step-sub">
        Your registration request for <strong>{email}</strong> was not approved. Please contact your HR administrator.
      </p>
    </>
  );
}

/* ── STEP — Accept terms ───────────────────────────────────────────────── */
function StepAccept({ email, firstName, setupToken, onBack }) {
  const [loading, setLoading] = useState(false);
  const { acceptTerms } = useAuth();
  const navigate = useNavigate();

  const handleAccept = async () => {
    setLoading(true);
    try {
      await acceptTerms(email, setupToken);
      toast.success(`Welcome, ${firstName || ''}!`);
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not complete setup');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="email-back" onClick={onBack}>
        <ArrowLeft size={14} /> Back
      </button>
      <div className="status-icon" style={{ background: 'rgba(5,150,105,0.1)' }}>
        <CheckCircle2 size={26} color="#059669" />
      </div>
      <h1 className="step-title">You're approved!</h1>
      <p className="step-sub" style={{ marginBottom: 16 }}>
        Hi{firstName ? ` ${firstName}` : ''}, your account has been approved. Please confirm to access the platform.
      </p>
      <div className="terms-box">
        <p style={{ fontWeight: 600, color: '#f1f5f9', marginBottom: 6 }}>Platform Usage Agreement</p>
        By confirming access, you agree to use Yantra HRMS responsibly and in accordance with your organization's
        HR policies. All activity on this platform may be monitored and is subject to company guidelines. Your
        personal data will be processed as described in the company privacy policy.
      </div>
      <button type="button" className="submit-btn" onClick={handleAccept} disabled={loading}>
        {loading ? <Spinner /> : <><CheckCircle2 size={16} /> I Accept — Continue</>}
      </button>
    </>
  );
}

/* ── STEP — Forgot password ────────────────────────────────────────────── */
function StepForgotPassword({ email, onBack }) {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleForgot = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reset email');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <>
        <button type="button" className="email-back" onClick={onBack}>
          <ArrowLeft size={14} /> Back to sign in
        </button>
        <div className="status-icon" style={{ background: 'rgba(5,150,105,0.1)' }}>
          <Mail size={26} color="#059669" />
        </div>
        <h1 className="step-title">Check your inbox</h1>
        <p className="step-sub">
          If an account exists for <strong>{email}</strong>, we've sent a password-reset link. It expires in
          10 minutes — open it on this device and you'll land on a "set new password" page.
        </p>
        <p className="step-sub" style={{ marginBottom: 0 }}>
          Didn't get it? Check spam, or{' '}
          <button type="button" className="forgot-btn" onClick={() => setSent(false)}>try again</button>.
        </p>
      </>
    );
  }

  return (
    <>
      <button type="button" className="email-back" onClick={onBack}>
        <ArrowLeft size={14} /> Back to sign in
      </button>
      <h1 className="step-title">Reset password</h1>
      <p className="step-sub">We'll email a reset link to <strong>{email}</strong>.</p>
      <form className="form" onSubmit={handleForgot} noValidate>
        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? <Spinner /> : <>Send Reset Email <ArrowRight size={16} /></>}
        </button>
      </form>
    </>
  );
}

/* ── STEP — Reset password ─────────────────────────────────────────────── */
function StepResetPassword({ token, onBack }) {
  const [newPassword, setNewPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/auth/reset-password/${token}`, { newPassword });
      toast.success('Password reset successfully — please log in with your new password.');
      // Invalidate any current session so the new password takes effect immediately.
      localStorage.removeItem('nxt_token');
      localStorage.removeItem('nxt_refresh_token');
      delete api.defaults.headers.common.Authorization;
      setTimeout(() => { window.location.assign('/login'); }, 800);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="email-back" onClick={onBack}>
        <ArrowLeft size={14} /> Back
      </button>
      <h1 className="step-title">New password</h1>
      <p className="step-sub">Enter your new password.</p>
      <form className="form" onSubmit={handleReset} noValidate>
        <div className="field">
          <label htmlFor="inp-newpw">New Password</label>
          <div className="pw-wrap">
            <input
              type={showPass ? 'text' : 'password'} id="inp-newpw" value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="••••••••" minLength={6} required
            />
            <button type="button" className="pw-toggle" onClick={() => setShowPass(v => !v)}
              aria-label={showPass ? 'Hide password' : 'Show password'}>
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? <Spinner /> : <><CheckCircle2 size={16} /> Save Password</>}
        </button>
      </form>
    </>
  );
}

/* ── STEP — MFA challenge ──────────────────────────────────────────────── */
function StepMfa({ email, mfaTicket, onBack }) {
  const [code, setCode] = useState('');
  const [useBackup, setUseBackup] = useState(false);
  const [loading, setLoading] = useState(false);
  const { loginMfa } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    try {
      const payload = useBackup
        ? { mfaTicket, backupCode: code.trim() }
        : { mfaTicket, code: code.trim() };
      await loginMfa(payload);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="email-back" onClick={onBack}>
        <ArrowLeft size={14} /> <span className="email-back-addr">{email}</span>
      </button>
      <h1 className="step-title">Two-factor authentication</h1>
      <p className="step-sub">
        {useBackup
          ? 'Enter one of your saved backup codes (e.g. ABCD-EFGH).'
          : 'Enter the 6-digit code from your authenticator app.'}
      </p>
      <form className="form" onSubmit={submit} noValidate>
        <input
          autoFocus
          className="mfa-input"
          value={code}
          onChange={(e) => setCode(useBackup ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, ''))}
          inputMode={useBackup ? 'text' : 'numeric'}
          maxLength={useBackup ? 9 : 6}
          placeholder={useBackup ? 'ABCD-EFGH' : '123456'}
        />
        <button type="submit" className="submit-btn" disabled={loading || !code.trim()}>
          {loading ? <Spinner /> : 'Verify & continue'}
        </button>
      </form>
      <button type="button" className="link-btn" onClick={() => { setUseBackup(v => !v); setCode(''); }}>
        {useBackup ? 'Use authenticator code instead' : 'Use a backup code instead'}
      </button>
    </>
  );
}

/* ── Main Login component ──────────────────────────────────────────────── */
export default function Login() {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const setupToken = searchParams.get('setupToken');
  const [step, setStep] = useState(token ? 'reset' : 'email'); // email | pending | rejected | accept | password | mfa | forgot | reset
  const [emailData, setEmailData] = useState({ email: '', status: null, hasAccepted: false, firstName: '' });
  const [resetToken, setResetToken] = useState(token || '');
  const [mfaTicket, setMfaTicket] = useState('');

  useEffect(() => {
    if (token) { setStep('reset'); setResetToken(token); }
  }, [token]);

  const handleEmailNext = (email, result) => {
    setEmailData({ email, ...result });
    const { status, hasAccepted } = result;
    if (status === 'new') {
      toast.error('Account not found. Please contact HR for an onboarding link.');
      setStep('email');
    }
    else if (status === 'pending') setStep('pending');
    else if (status === 'rejected') setStep('rejected');
    else if (status === 'approved' && !hasAccepted) setStep('accept');
    else setStep('password'); // active
  };

  const reset = () => { setStep('email'); setEmailData({ email: '', status: null, hasAccepted: false, firstName: '' }); setResetToken(''); };

  // Google sign-in landed on an MFA-enabled account → jump to the TOTP step.
  const handleGoogleMfaRequired = (ticket, googleEmail) => {
    if (googleEmail) setEmailData(d => ({ ...d, email: googleEmail }));
    setMfaTicket(ticket);
    setStep('mfa');
  };

  return (
    <div className="nxt-login">
      <Topbar />
      <Hero>
        {step === 'email' && <StepEmail onNext={handleEmailNext} onGoogleMfaRequired={handleGoogleMfaRequired} />}
        {step === 'pending' && <StepPending email={emailData.email} firstName={emailData.firstName} onBack={reset} />}
        {step === 'rejected' && <StepRejected email={emailData.email} onBack={reset} />}
        {step === 'accept' && <StepAccept email={emailData.email} firstName={emailData.firstName} setupToken={setupToken} onBack={reset} />}
        {step === 'password' && <StepPassword
          email={emailData.email}
          firstName={emailData.firstName}
          onBack={reset}
          onForgot={() => setStep('forgot')}
          onMfaRequired={(ticket) => { setMfaTicket(ticket); setStep('mfa'); }}
        />}
        {step === 'mfa' && <StepMfa email={emailData.email} mfaTicket={mfaTicket} onBack={() => setStep('password')} />}
        {step === 'forgot' && <StepForgotPassword email={emailData.email} onBack={() => setStep('password')} />}
        {step === 'reset' && <StepResetPassword token={resetToken} onBack={() => setStep('forgot')} />}

        <div className="right-foot">Need help? <a href={`mailto:${SUPPORT_EMAIL}`}>Contact IT Support</a></div>
      </Hero>
      {/* Legal labels, presentational only — no Privacy Policy / Terms of
          Use pages exist in this app yet, so these are plain text rather
          than links to nowhere. */}
      <footer className="pagefoot">
        <span>© {new Date().getFullYear()} Profimax</span>
        <div className="pagefoot-legal">
          <span>Privacy Policy</span>
          <span className="dot-sep">·</span>
          <span>Terms of Use</span>
        </div>
      </footer>
    </div>
  );
}
