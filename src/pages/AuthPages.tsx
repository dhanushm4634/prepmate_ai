import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import {
  authFetch,
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase.ts';
import { useAuth } from '../context/AuthContext.tsx';

const CAREER_GOALS = [
  'Software Development',
  'Cybersecurity',
  'AI and Machine Learning',
  'Data Science',
  'Networking',
  'Cloud Computing',
  'Other IT domains',
];

const ENGLISH_LEVELS = ['Beginner', 'Intermediate', 'Upper Intermediate', 'Advanced'];

const JOB_ROLES = [
  'Software Developer',
  'Full Stack Developer',
  'Python Developer',
  'Java Developer',
  'Cybersecurity Analyst',
  'SOC Analyst',
  'Network Engineer',
  'Linux Administrator',
  'Cloud Engineer',
  'AI/ML Engineer',
  'Data Analyst',
  'Data Scientist',
  'DevOps Engineer',
  'Database Administrator',
  'Web Developer',
  'QA Engineer',
];

function googleAuthErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in was cancelled. Please try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This website domain is not authorized for Google sign-in in Firebase.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google sign-in is not enabled for this Firebase project.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error. Check your connection and try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'The Google sign-in window was blocked. Allow popups or try again.';
  }
  return error instanceof Error ? error.message : 'Google sign-in failed.';
}

export function LoginPage() {
  const navigate = useNavigate();
  const { pushToast, refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      const credential = await signInWithGoogle();
      if (!credential) return;
      await refreshUser();
      pushToast({ type: 'success', title: 'Signed in successfully' });
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(googleAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signInWithEmail(email, password);
      await refreshUser();
      pushToast({ type: 'success', title: 'Welcome back to PrepMate AI' });
      navigate('/dashboard');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in is not enabled in Firebase Console. Please use Continue with Google below.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Invalid email or password.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 sm:p-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-white mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to home
        </Link>

        <h1 className="font-display text-2xl font-bold">Sign in to PrepMate AI</h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Continue your English communication and placement preparation.
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="mt-6 w-full py-2.5 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
        >
          {busy ? 'Signing in...' : 'Continue with Google'}
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#94A3B8]">
          <div className="h-px flex-1 bg-white/[0.08]" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-white/[0.08]" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@college.edu"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="text-xs font-medium text-[#CBD5E1]">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs text-[#22D3EE] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-sm font-medium transition-colors"
          >
            Sign in with Email
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#94A3B8]">
          New to PrepMate AI?{' '}
          <Link to="/register" className="text-[#22D3EE] font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { pushToast, refreshUser } = useAuth();
  const [step, setStep] = useState<'account' | 'profile'>('account');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Account fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Placement profile fields
  const [collegeName, setCollegeName] = useState('');
  const [degree, setDegree] = useState('B.Tech / B.E.');
  const [graduationYear, setGraduationYear] = useState(2027);
  const [careerGoal, setCareerGoal] = useState(CAREER_GOALS[0]);
  const [preferredJobRole, setPreferredJobRole] = useState(JOB_ROLES[1]);
  const [englishProficiency, setEnglishProficiency] = useState(ENGLISH_LEVELS[1]);
  const [skillsText, setSkillsText] = useState('Python, SQL, React, Git');

  const saveProfileToBackend = async (resolvedName: string) => {
    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await authFetch('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({
        fullName: resolvedName,
        collegeName,
        degree,
        graduationYear: Number(graduationYear) || 2027,
        careerGoal,
        preferredJobRole,
        englishProficiency,
        skills,
        onboardingCompleted: true,
      }),
    });
    await refreshUser();
  };

  const handleGoogleSignUp = async () => {
    setError('');
    setBusy(true);
    try {
      const cred = await signInWithGoogle();
      if (!cred) return;
      setFullName(cred.user.displayName || 'Student');
      setStep('profile');
    } catch (err: unknown) {
      setError(googleAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signUpWithEmail(email, password, fullName);
      setStep('profile');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password registration is disabled in Firebase Console. Please use Continue with Google above.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveProfileToBackend(fullName || 'Student');
      pushToast({ type: 'success', title: 'Profile saved! Welcome to PrepMate AI.' });
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-lg rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 sm:p-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-white mb-5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to home
        </Link>

        {step === 'account' ? (
          <>
            <h1 className="font-display text-2xl font-bold">Create your PrepMate AI account</h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Step 1 of 2 · Sign up and customize your placement goals.
            </p>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignUp}
              className="mt-6 w-full py-2.5 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {busy ? 'Connecting...' : 'Continue with Google'}
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-[#94A3B8]">
              <div className="h-px flex-1 bg-white/[0.08]" />
              <span>or register with email</span>
              <div className="h-px flex-1 bg-white/[0.08]" />
            </div>

            <form onSubmit={handleEmailSignUp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Full name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@university.edu"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              {error && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-sm font-medium transition-colors"
              >
                Create Account &amp; Continue
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-[#94A3B8]">
              Already registered?{' '}
              <Link to="/login" className="text-[#22D3EE] font-medium hover:underline">
                Sign in
              </Link>
            </p>
          </>
        ) : (
          <form onSubmit={handleSaveOnboarding} className="space-y-4">
            <h1 className="font-display text-2xl font-bold">Personalize your placement track</h1>
            <p className="text-sm text-[#94A3B8]">
              Step 2 of 2 · Tell us your academic background and target role.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Full name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  College name (optional)
                </label>
                <input
                  type="text"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="e.g. NIT / Anna University"
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Degree</label>
                <input
                  type="text"
                  required
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Graduation year
                </label>
                <input
                  type="number"
                  min={2020}
                  max={2032}
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Career goal
                </label>
                <select
                  value={careerGoal}
                  onChange={(e) => setCareerGoal(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                >
                  {CAREER_GOALS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Preferred job role
                </label>
                <select
                  value={preferredJobRole}
                  onChange={(e) => setPreferredJobRole(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                >
                  {JOB_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  English proficiency
                </label>
                <select
                  value={englishProficiency}
                  onChange={(e) => setEnglishProficiency(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                >
                  {ENGLISH_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Technical skills (comma separated)
                </label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Python, Linux, Networking, SQL, React"
                  className="w-full px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors"
            >
              {busy ? 'Saving...' : 'Complete Setup & Open Dashboard'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B14] text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 sm:p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-white mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to sign in
        </Link>

        <h1 className="font-display text-2xl font-bold">Reset your password</h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Enter your email address and we will send a password reset link.
        </p>

        {sent ? (
          <div className="mt-6 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-emerald-100">Reset link sent</p>
              <p className="text-xs text-[#94A3B8] mt-1">
                Check your inbox at {email} to reset your password and sign back in.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Email address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@college.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors"
            >
              {busy ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
