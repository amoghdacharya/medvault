import { useState, FormEvent, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../services/firebase";
import { createAuditLog } from "../services/auditService";

import { useAuth } from "../store/AuthContext";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { motion } from "motion/react";

export const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [securingSession, setSecuringSession] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const { currentUser } = useAuth();

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setIsLoggingIn(true);
    setError(null);

    try {
      console.log("Starting Firebase login");
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password,
      );
      console.log("Firebase login successful");
      console.log("Showing securing session loader");
      setSecuringSession(true);

      // Force React to render the full-screen loader before continuing heavy async ops
      await new Promise((resolve) => setTimeout(resolve, 50));

      try {
        console.log("Starting Web3Auth authentication");
        const { connectWallet } = await import("../services/web3authService");
        const address = await connectWallet(userCredential.user);
        console.log("Web3Auth initialized");
        console.log("Wallet connected");
        console.log("Wallet address fetched:", address);
        console.log("Firestore wallet update complete");
      } catch (walletError) {
        console.error("Wallet connection failed", walletError);
      }

      console.log("Navigating to dashboard");
      
      const userDoc = await getDoc(doc(db, "users", userCredential.user.uid));
      if (userDoc.exists()) {
        const u = userDoc.data();
        await createAuditLog({
          action: "User login",
          description: "User logged into the system.",
          actorId: u.uid,
          actorName: u.name,
          actorRole: u.role,
        });
      }
      
      navigate("/");
    } catch (err: any) {
      console.error(err);
      setSecuringSession(false);
      setError("Invalid email or password. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (securingSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-900 p-4">
        <div className="flex flex-col items-center justify-center gap-8 text-center max-w-md w-full">
          {/* Logo Animation */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500/20 shadow-[0_0_40px_rgba(16,185,129,0.3)] backdrop-blur-xl border border-emerald-500/30"
          >
            <ShieldCheck className="h-10 w-10 text-emerald-400" />
          </motion.div>

          {/* Loader text */}
          <div className="space-y-4 w-full">
            <motion.h2
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-2xl font-black tracking-widest text-white uppercase"
            >
              Securing Session
            </motion.h2>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-slate-400 text-sm font-medium"
            >
              Initializing your embedded blockchain wallet and cryptographic
              keys for MedVault...
            </motion.p>
          </div>

          {/* Progress Indication */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="relative w-full max-w-[200px] h-1 bg-slate-800 rounded-full overflow-hidden mt-2"
          >
            <motion.div
              className="absolute top-0 left-0 h-full bg-emerald-500"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 2, ease: "easeInOut", repeat: Infinity }}
            />
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 relative overflow-hidden">
      {/* Decorative Gradients */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-[128px] animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-[128px]"></div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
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

        <Card className="border-slate-200 bg-white/80 shadow-2xl shadow-slate-200/50 p-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Welcome Back</h2>
            <p className="text-sm text-slate-500 mt-2">
              Sign in to access your secure health records
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <Input
              label="Email Address"
              type="email"
              placeholder="name@healthcare.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {error && (
              <div className="bg-rose-50 border border-rose-100 rounded-lg p-3">
                <p className="text-xs text-rose-500 font-medium text-center">
                  {error}
                </p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 text-sm uppercase tracking-widest font-bold"
              isLoading={isLoading}
            >
              Sign In <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>

          <div className="mt-8 text-center border-t border-slate-100 pt-6">
            <p className="text-sm text-slate-500">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="text-emerald-600 hover:text-emerald-500 font-semibold transition-colors"
              >
                Create one now
              </Link>
            </p>
          </div>
        </Card>
      </motion.div>
    </div>
  );
};
