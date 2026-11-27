import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
} from "lucide-react";
import api from "../api/api.js";
import OtpInput from "../components/OtpInput.jsx";
import fitnessBg from "../assets/fitness-bg-ultra.png";

const RESEND_SECONDS = 60;

const extractApiError = (err, fallback) => {
  if (err.response?.data?.error && Array.isArray(err.response.data.error)) {
    return err.response.data.error.join(". ");
  }
  return err.response?.data?.message || fallback;
};

const ForgotPassword = () => {
  const [step, setStep] = useState("request");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return undefined;

    const timer = window.setInterval(() => {
      setCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setInfoMessage("");

    try {
      const response = await api.post("/forgot-password", { email: email.trim() });
      setCooldown(RESEND_SECONDS);
      setInfoMessage(response.data.message);
      setStep("reset");
    } catch (err) {
      setError(extractApiError(err, "Could not send password reset OTP."));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    if (otp.length !== 6) {
      setError("Please enter the 6-digit OTP code.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await api.post("/reset-password", {
        email: email.trim(),
        otp,
        newPassword,
      });
      setStep("done");
    } catch (err) {
      setError(extractApiError(err, "Failed to reset password."));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError("");
    setInfoMessage("");

    try {
      const response = await api.post("/resend-otp", {
        email: email.trim(),
        purpose: "password_reset",
      });
      setCooldown(RESEND_SECONDS);
      setInfoMessage(response.data.message);
    } catch (err) {
      const retryAfter = err.response?.data?.retryAfterSeconds;
      if (retryAfter) setCooldown(retryAfter);
      setError(extractApiError(err, "Could not resend reset OTP."));
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#f6f8fb] bg-cover bg-center text-[#14171f] lg:grid lg:grid-cols-[minmax(0,1fr)_500px]"
      style={{
        backgroundImage: `linear-gradient(90deg, rgba(20, 23, 31, 0.34), rgba(var(--auth-panel-rgb), 0.94)), url(${fitnessBg})`,
      }}
    >
      <section
        className="relative hidden bg-cover bg-center lg:block"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(20, 23, 31, 0.06), rgba(20, 23, 31, 0.78)), url(${fitnessBg})`,
        }}
      >
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-lg bg-white/15 backdrop-blur">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="max-w-lg text-4xl font-semibold">Back on track in seconds.</h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/80">
            Verify with a short-lived OTP and recover access to all your logged workout history.
          </p>
        </div>
      </section>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
        <section className="w-full max-w-md rounded-lg border border-[#dfe5ec] bg-white p-6 shadow-sm sm:p-8">
          <Link to="/login" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#14171f]">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14171f] text-white">
              <Activity className="h-4 w-4" />
            </span>
            RepWise
          </Link>

          {step === "done" ? (
            <div className="text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-lg bg-[#eefaf7] text-[#0f766e]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-semibold text-[#14171f]">Password updated</h2>
              <p className="mt-3 text-sm leading-6 text-[#687385]">
                Your password has been reset. You can sign in now with your new credentials.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#14171f] px-4 text-sm font-semibold text-white transition hover:bg-[#2b303b]"
              >
                Go to login
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <h2 className="text-3xl font-semibold text-[#14171f]">
                  {step === "request" ? "Reset password" : "Enter reset OTP"}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#687385]">
                  {step === "request"
                    ? "Enter your account email and we will send a 6-digit reset code to your inbox."
                    : `Enter the 6-digit code sent to ${email} and choose a strong new password.`}
                </p>
              </div>

              {infoMessage && (
                <div className="mb-5 rounded-lg border border-[#bfe7df] bg-[#eefaf7] px-4 py-3 text-sm font-medium text-[#0f766e]">
                  {infoMessage}
                </div>
              )}

              {error && (
                <div className="mb-5 rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-4 py-3 text-sm font-medium text-[#be123c]">
                  {error}
                </div>
              )}

              {step === "request" ? (
                <form onSubmit={handleRequestOtp} className="space-y-5">
                  <div>
                    <label htmlFor="reset-email" className="mb-2 block text-sm font-medium text-[#445064]">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#687385]" />
                      <input
                        id="reset-email"
                        type="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        className="h-11 w-full rounded-lg border border-[#dfe5ec] bg-[#f8fafc] pl-10 pr-3 text-sm text-[#14171f] outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-2 focus:ring-[#0f766e]/15"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#14171f] px-4 text-sm font-semibold text-white transition hover:bg-[#2b303b] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? "Sending OTP..." : "Send reset OTP"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-5">
                  <div>
                    <span className="mb-2 block text-sm font-medium text-[#445064]">6-digit OTP code</span>
                    <OtpInput value={otp} onChange={setOtp} disabled={loading} />
                  </div>

                  <div>
                    <label htmlFor="new-password" className="mb-2 block text-sm font-medium text-[#445064]">
                      New password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#687385]" />
                      <input
                        id="new-password"
                        type={showPassword ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder="Enter a strong new password"
                        className="h-11 w-full rounded-lg border border-[#dfe5ec] bg-[#f8fafc] pl-10 pr-11 text-sm text-[#14171f] outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-2 focus:ring-[#0f766e]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        title={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#687385] transition hover:bg-[#edf1f5] hover:text-[#14171f]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[#687385]">
                      Use at least 8 characters with uppercase, lowercase, number, and symbol.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otp.length !== 6}
                    className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#14171f] px-4 text-sm font-semibold text-white transition hover:bg-[#2b303b] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? "Resetting password..." : "Reset password"}
                  </button>

                  <div className="flex items-center justify-between pt-2 text-sm">
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resending || cooldown > 0}
                      className="inline-flex items-center gap-2 font-semibold text-[#0f766e] transition hover:text-[#115e59] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${resending ? "animate-spin" : ""}`} />
                      {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? "Sending..." : "Resend OTP"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setStep("request")}
                      className="text-sm font-medium text-[#687385] hover:text-[#14171f]"
                    >
                      Change email
                    </button>
                  </div>
                </form>
              )}

              <p className="mt-8 text-center text-sm text-[#687385]">
                <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-[#0f766e] hover:text-[#115e59]">
                  <ArrowLeft className="h-4 w-4" />
                  Back to sign in
                </Link>
              </p>
            </>
          )}
        </section>
      </main>
    </div>
  );
};

export default ForgotPassword;
