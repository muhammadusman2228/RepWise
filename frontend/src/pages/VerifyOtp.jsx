import { useContext, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Activity, ArrowLeft, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import api from "../api/api.js";
import { AuthContext } from "../context/auth-context.js";
import OtpInput from "../components/OtpInput.jsx";
import fitnessBg from "../assets/fitness-bg-ultra.png";

const RESEND_SECONDS = 60;

const extractApiError = (err, fallback) => {
  if (err.response?.data?.error && Array.isArray(err.response.data.error)) {
    return err.response.data.error.join(". ");
  }
  return err.response?.data?.message || fallback;
};

const VerifyOtp = () => {
  const { completeOtpAuth } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialEmail = location.state?.email || searchParams.get("email") || "";
  const initialWarning = location.state?.warning || "";
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(
    location.state?.fromRegister && !initialWarning ? RESEND_SECONDS : 0,
  );
  const [error, setError] = useState(initialWarning);
  const [infoMessage, setInfoMessage] = useState(
    !initialWarning && initialEmail
      ? `Enter the 6-digit verification code sent to ${initialEmail}.`
      : "",
  );

  useEffect(() => {
    if (cooldown <= 0) return undefined;

    const timer = window.setInterval(() => {
      setCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (event) => {
    event.preventDefault();
    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await api.post("/verify-otp", { email: email.trim(), otp });
      completeOtpAuth(response.data.accessToken, response.data.user);
      navigate("/", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "OTP verification failed. Please check the code."));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError("Enter your registered email address first.");
      return;
    }

    setResending(true);
    setError("");
    setInfoMessage("");

    try {
      const response = await api.post("/resend-otp", {
        email: email.trim(),
        purpose: "email_verification",
      });
      setCooldown(RESEND_SECONDS);
      setInfoMessage(response.data.message || "A new 6-digit OTP has been sent.");
    } catch (err) {
      const retryAfter = err.response?.data?.retryAfterSeconds;
      if (retryAfter) {
        setCooldown(retryAfter);
      }
      setError(extractApiError(err, "Could not resend OTP right now."));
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
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="max-w-lg text-4xl font-semibold">One quick check, then straight into training.</h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/80">
            Email OTP verification keeps every athlete profile protected without leaving your browser.
          </p>
        </div>
      </section>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
        <section className="w-full max-w-md rounded-lg border border-[#dfe5ec] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-7">
            <Link to="/login" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#14171f]">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14171f] text-white">
                <Activity className="h-4 w-4" />
              </span>
              RepWise
            </Link>
            <h2 className="text-3xl font-semibold text-[#14171f]">Verify your email</h2>
            <p className="mt-2 text-sm leading-6 text-[#687385]">
              Enter the 6-digit verification code sent to your email to activate your account.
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

          <form onSubmit={handleVerify} className="space-y-5">
            <div>
              <label htmlFor="verify-email" className="mb-2 block text-sm font-medium text-[#445064]">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#687385]" />
                <input
                  id="verify-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-lg border border-[#dfe5ec] bg-[#f8fafc] pl-10 pr-3 text-sm text-[#14171f] outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-2 focus:ring-[#0f766e]/15"
                />
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-medium text-[#445064]">6-digit OTP code</span>
              <OtpInput value={otp} onChange={setOtp} disabled={loading} />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#14171f] px-4 text-sm font-semibold text-white transition hover:bg-[#2b303b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Verifying OTP..." : "Verify & enter dashboard"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-[#edf1f5] pt-5 text-sm">
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || cooldown > 0}
              className="inline-flex items-center gap-2 font-semibold text-[#0f766e] transition hover:text-[#115e59] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${resending ? "animate-spin" : ""}`} />
              {cooldown > 0 ? `Resend OTP in ${cooldown}s` : resending ? "Sending..." : "Resend OTP"}
            </button>

            <Link to="/login" className="inline-flex items-center gap-1 font-medium text-[#687385] hover:text-[#14171f]">
              <ArrowLeft className="h-4 w-4" />
              Back to login
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
};

export default VerifyOtp;
