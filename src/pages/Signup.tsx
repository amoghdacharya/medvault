import { useState, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../services/authService";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { ShieldCheck, UserPlus } from "lucide-react";
import { motion } from "motion/react";

export const Signup = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("patient");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const user = await register(name, email, password, role);
      console.log("Firebase registration successful");

      try {
        const { connectWallet } = await import("../services/web3authService");
        await connectWallet(user);
        console.log("Wallet connection completed");
      } catch (walletError) {
        console.error(
          "Wallet initialization failed (non-blocking):",
          walletError,
        );
      }

      // Let the AuthContext handle navigation when role is loaded,
      // or force navigation to the chosen role dashboard
      navigate(`/${role}`);
    } catch (err: any) {
      console.error("Signup UI error:", err);
      setError(err.message || "Failed to create account. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 relative overflow-hidden">
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-[128px]"></div>
      <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-[128px]"></div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md z-10"
      >
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 shadow-xl shadow-emerald-600/40">
            <ShieldCheck className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 italic">
            MedVault
          </h1>
        </div>

        <Card className="border-slate-200 bg-white/80 shadow-2xl p-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900">
              Create Account
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Join our secure healthcare network
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <Input
              label="Full Name"
              type="text"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder="Min 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 ml-1">
                Select Your Role
              </label>
              <div className="grid grid-cols-3 gap-2">
                {["patient", "doctor", "lab"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`rounded-xl py-3 text-xs font-bold uppercase tracking-widest transition-all ${
                      role === r
                        ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"
                        : "bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-100 rounded-lg p-3 mt-4">
                <p className="text-xs text-rose-500 font-medium text-center">
                  {error}
                </p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 mt-6 uppercase tracking-widest font-bold"
              isLoading={isLoading}
            >
              Register <UserPlus className="ml-2 h-4 w-4" />
            </Button>
          </form>

          <div className="mt-8 text-center border-t border-slate-100 pt-6">
            <p className="text-sm text-slate-500">
              Already have an account?{" "}
              <Link
                to="/login"
                className="text-emerald-600 hover:text-emerald-500 font-semibold transition-colors"
              >
                Sign in instead
              </Link>
            </p>
          </div>
        </Card>
      </motion.div>
    </div>
  );
};
