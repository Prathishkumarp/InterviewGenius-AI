import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, LogOut, Mail } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatFirestoreDate } from '../services/firestoreService';

export function SettingsPage() {
  const { user, profile, sendPasswordReset, resendVerificationEmail, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [resetSent, setResetSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    try {
      await sendPasswordReset(user.email);
      setResetSent(true);
      showToast('Password reset email sent.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to send password reset email.',
        'error'
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleResendVerification = async () => {
    setSendingVerify(true);
    try {
      await resendVerificationEmail();
      showToast('Verification email sent. Please check your inbox.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to send verification email.',
        'error'
      );
    } finally {
      setSendingVerify(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      showToast('Signed out successfully.', 'info');
      navigate('/login');
    } catch {
      showToast('Sign out failed. Please try again.', 'error');
    }
  };

  const isPasswordProvider = user?.providerData.some((p) => p.providerId === 'password');

  return (
    <AppLayout
      title="Account Settings"
      subtitle="Manage your account details, password recovery, and active session."
    >
      <div className="max-w-2xl space-y-6">
        {/* Account Information */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-950">Account Information</h2>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-slate-500">Name</dt>
              <dd className="font-medium text-slate-900">
                {profile?.name || user?.displayName || '—'}
              </dd>
            </div>
            <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{user?.email || '—'}</dd>
            </div>
            <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-slate-500">Email Verification</dt>
              <dd className="font-medium text-slate-900">
                {user?.emailVerified ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Verified</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-amber-700">Pending verification</span>
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={sendingVerify}
                      className="text-xs font-semibold text-indigo-700 hover:text-indigo-800"
                    >
                      {sendingVerify ? 'Sending...' : 'Send Verification Link'}
                    </button>
                  </div>
                )}
              </dd>
            </div>
            <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-slate-500">Member Since</dt>
              <dd className="font-medium text-slate-900 tabular-nums">
                {formatFirestoreDate(profile?.createdAt)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Password & Security */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-950">Password Reset</h2>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                {isPasswordProvider
                  ? 'Send a secure password reset link to your registered email address.'
                  : 'Your account uses federated Google sign-in. You can still send a password setup link if you wish to add email/password login.'}
              </p>
            </div>
          </div>

          {resetSent ? (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Password reset email sent to {user?.email}.</span>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={handlePasswordReset}
                disabled={sendingReset || !user?.email}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60"
              >
                {sendingReset ? 'Sending Email...' : 'Send Password Reset Email'}
              </button>
            </div>
          )}
        </section>

        {/* Session Control */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Session</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Sign out of InterviewGenius AI on this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors self-start sm:self-auto"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </section>
      </div>
    </AppLayout>
  );
}
