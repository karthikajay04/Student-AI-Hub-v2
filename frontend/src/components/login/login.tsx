"use client";

import { useState, useEffect } from "react";
import { SplineScene } from "@/components/login/splite";
import { motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import axios from "axios";
import { useAuth } from "@/store/auth";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../api";

export function Login() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [oauthError, setOauthError] = useState("");

  const login = useAuth((s) => s.login);
  const navigate = useNavigate();

  // Handle Google Redirect (token in URL)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const name = params.get("name");
    const email = params.get("email");
    const authError = params.get("authError");

    if (authError) {
      setOauthError(authError);
    }

    if (token) {
      try {
        localStorage.setItem(
          "auth",
          JSON.stringify({ token, user: { name, email } })
        );
      } catch (e) {
        console.error("Failed to store auth in localStorage", e);
      }

      login({ token, user: { name, email } });
      navigate("/tools");
    }
  }, [login, navigate]);

  return (
    <div
      className="w-screen h-screen bg-[#f8f7f3] relative overflow-hidden text-[#171717]"
      style={{ fontFamily: "'Onest', 'IBM Plex Sans', sans-serif" }}
    >
      <div className="flex flex-col md:flex-row h-full">
        {/* LEFT SIDE – AUTH CARD (original layout, warm white theme) */}
        <div className="flex-1 flex items-center justify-center p-6 z-20">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "w-full max-w-md p-10 rounded-2xl",
              "border border-[#d9d6d0]",
              "bg-white/90 backdrop-blur-xl",
              "shadow-[0_20px_50px_-24px_rgba(90,78,62,0.28)]",
              "text-[#171717]"
            )}
          >
            <h1 className="text-4xl font-medium tracking-[-0.03em] text-center mb-8 text-[#171717]">
              {mode === "login" ? "Welcome Back" : "Create Account"}
            </h1>

            {oauthError && (
              <div className="mb-4 p-3 rounded-xl bg-[#fff7ed] border border-[#fed7aa] text-[#c2410c] text-xs text-center">
                {oauthError}
              </div>
            )}

            <AuthForm mode={mode} />

            {/* Switch Login <-> Signup */}
            <p className="text-center text-[#74716c] text-sm mt-6">
              {mode === "login" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <span
                    className="text-[#171717] font-medium underline underline-offset-4 hover:text-[#ff7a2f] cursor-pointer transition-colors"
                    onClick={() => setMode("signup")}
                  >
                    Sign up
                  </span>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <span
                    className="text-[#171717] font-medium underline underline-offset-4 hover:text-[#ff7a2f] cursor-pointer transition-colors"
                    onClick={() => setMode("login")}
                  >
                    Login
                  </span>
                </>
              )}
            </p>
          </motion.div>
        </div>

        {/* RIGHT SIDE – FULL-BLEED SPLINE ROBOT (ORIGINAL COLORS ON WARM PAPER BG) */}
        <div className="flex-1 hidden md:block relative overflow-hidden">
          <SplineScene
            scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
            className="w-full h-full"
            onLoad={(spline) => {
              try {
                spline.setBackgroundColor("#f8f7f3");
              } catch (e) {
                console.warn("Could not set Spline background color:", e);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* ===============================
      FORM COMPONENT
==================================*/

function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const login = useAuth((s) => s.login);
  const navigate = useNavigate();

  async function handleSubmit(e: any) {
    e.preventDefault();
    setError("");

    const form = new FormData(e.target);
    const name = form.get("name");
    const email = form.get("email");
    const password = form.get("password");

    try {
      if (mode === "login") {
        const res = await axios.post(`${API_BASE_URL}/api/auth/login`, {
          email,
          password,
        });
        login(res.data);
        navigate("/tools");
        return;
      }

      const res = await axios.post(`${API_BASE_URL}/api/auth/signup`, {
        name,
        email,
        password,
      });

      login(res.data);
      navigate("/tools");
    } catch (err: any) {
      setError(err.response?.data?.error || "Authentication failed.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {mode === "signup" && (
        <FloatingInput label="Full Name" type="text" name="name" required />
      )}

      <FloatingInput label="Email" type="email" name="email" required />

      <PasswordInput
        show={showPassword}
        toggle={() => setShowPassword(!showPassword)}
        name="password"
      />

      {mode === "signup" && (
        <PasswordInput
          label="Confirm Password"
          show={showPassword}
          toggle={() => setShowPassword(!showPassword)}
          name="confirmPassword"
        />
      )}

      {/* GOOGLE LOGIN BUTTON */}
      <button
        type="button"
        onClick={() => {
          window.location.href = `${API_BASE_URL}/api/auth/google`;
        }}
        className="w-full py-3 flex items-center gap-3 justify-center bg-[#f8f7f3] border border-[#d9d6d0] text-[#171717] font-medium rounded-xl hover:bg-white hover:border-[#171717]/30 transition-all"
      >
        <img
          src="https://www.gstatic.com/images/branding/product/1x/gsa_48dp.png"
          alt="google"
          className="w-5 h-5"
        />
        Continue with Google
      </button>

      {/* SUBMIT BUTTON */}
      <button
        type="submit"
        className="w-full py-3 bg-[#171717] text-white rounded-xl font-semibold hover:bg-[#ff7a2f] transition-colors"
      >
        {mode === "login" ? "Login" : "Sign Up"}
      </button>

      {/* 1-CLICK INTERACTIVE DEMO BUTTON */}
      <button
        type="button"
        onClick={async () => {
          try {
            setError("");
            const res = await fetch(`${API_BASE_URL}/api/auth/demo`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Demo login failed");
            login({ token: data.token, user: data.user });
            navigate("/tools");
          } catch (err: any) {
            setError(err.message || "Demo login unavailable");
          }
        }}
        className="w-full py-2.5 bg-[#fff7ed] border border-[#ff7a2f]/35 text-[#ea681e] rounded-xl text-sm font-semibold hover:bg-[#ff7a2f] hover:text-white transition-colors"
      >
        Try 1-Click Interactive Demo (No Signup)
      </button>

      {/* ERROR MESSAGE */}
      {error && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-[#dc2626] text-center text-sm"
        >
          {error}
        </motion.p>
      )}
    </form>
  );
}

/* ===============================
      INPUT COMPONENTS
==================================*/

function FloatingInput({
  label,
  type,
  name,
  required,
}: {
  label: string;
  type: string;
  name: string;
  required?: boolean;
}) {
  return (
    <div className="relative">
      <input
        required={required}
        type={type}
        name={name}
        placeholder=" "
        className="w-full px-4 py-3 bg-[#f8f7f3] border border-[#d9d6d0] rounded-xl text-[#171717] outline-none peer focus:bg-white focus:border-[#ff7a2f] transition-colors"
      />
      <label
        className="absolute left-3 top-3 px-1 text-[#74716c] text-sm transition-all pointer-events-none bg-transparent
                   peer-focus:-top-2.5 peer-focus:text-xs peer-focus:bg-white peer-focus:text-[#ff7a2f]
                   peer-[:not(:placeholder-shown)]:-top-2.5 peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:bg-white"
      >
        {label}
      </label>
    </div>
  );
}

function PasswordInput({
  show,
  toggle,
  label = "Password",
  name,
}: {
  show: boolean;
  toggle: () => void;
  label?: string;
  name: string;
}) {
  return (
    <div className="relative">
      <input
        required
        name={name}
        type={show ? "text" : "password"}
        placeholder=" "
        className="w-full px-4 py-3 pr-11 bg-[#f8f7f3] border border-[#d9d6d0] rounded-xl text-[#171717] outline-none peer focus:bg-white focus:border-[#ff7a2f] transition-colors"
      />
      <label
        className="absolute left-3 top-3 px-1 text-[#74716c] text-sm transition-all pointer-events-none bg-transparent
                   peer-focus:-top-2.5 peer-focus:text-xs peer-focus:bg-white peer-focus:text-[#ff7a2f]
                   peer-[:not(:placeholder-shown)]:-top-2.5 peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:bg-white"
      >
        {label}
      </label>

      <button
        type="button"
        onClick={toggle}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-4 top-3.5 text-[#74716c] hover:text-[#171717] transition-colors"
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
