import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  User,
  KeyRound,
  Info,
  Mail,
  LogOut,
  X,
  Activity,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/store/auth";

export default function AccountSidebar({ inline = false, open: controlledOpen, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const [internalOpen, setInternalOpen] = useState(false);

  const isControlled = typeof onClose === "function";
  const open = isControlled ? Boolean(controlledOpen) : internalOpen;
  const setOpen = (val) => {
    if (isControlled) {
      if (!val) onClose();
    } else {
      setInternalOpen(val);
    }
  };

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const initials = (user?.name || "S")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate("/login");
  };

  const primaryLinks = [
    { label: "Profile and streak", icon: User, path: "/profile" },
    { label: "API keys", icon: KeyRound, path: "/profile?tab=keys" },
    { label: "Gateway telemetry", icon: Activity, path: "/tools/telemetry" },
  ];

  const secondaryLinks = [
    { label: "About", icon: Info, path: "/about" },
    { label: "Contact", icon: Mail, path: "/contact" },
  ];

  return (
    <>
      {!isControlled && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open account menu"
          className={`${
            inline ? "relative" : "fixed top-4 right-6 z-[5001]"
          } flex items-center gap-2.5 h-10 pl-1.5 pr-3.5 rounded-full bg-white/85 hover:bg-white border border-[#d9d6d0] text-[#171717] shadow-[0_4px_14px_-6px_rgba(60,50,40,0.16)] backdrop-blur-md transition-colors duration-150`}
        >
          <div className="w-7 h-7 rounded-full bg-[#171717] flex items-center justify-center font-mono text-[11px] font-medium text-white">
            {initials}
          </div>
          <span className="hidden md:block text-[13px] font-medium text-[#171717] max-w-[110px] truncate">
            {user?.name || "Account"}
          </span>
        </button>
      )}

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[5002] bg-[#171717]/30 backdrop-blur-[2px] flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="Account menu"
            onClick={() => setOpen(false)}
          >
            <aside
              className="w-[280px] h-full bg-[#f8f7f3] border-l border-[#d9d6d0] flex flex-col justify-between shadow-2xl"
              style={{ fontFamily: "'Onest', 'IBM Plex Sans', sans-serif" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="p-4 border-b border-[#d9d6d0] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#171717] flex items-center justify-center font-mono text-[12px] font-medium text-white shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#171717] truncate">
                        {user?.name || "Student"}
                      </p>
                      <p className="text-[12px] text-[#74716c] truncate">
                        {user?.email || "Signed in"}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setOpen(false)}
                    aria-label="Close sidebar"
                    className="p-1.5 rounded-full text-[#74716c] hover:text-[#171717] hover:bg-black/5 transition-colors duration-150"
                  >
                    <X className="w-4 h-4 stroke-[1.6]" />
                  </button>
                </div>

                <div className="p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#74716c] px-2.5 mb-2">
                    Account
                  </p>
                  <div className="space-y-1">
                    {primaryLinks.map(({ label, icon: Icon, path }) => (
                      <button
                        key={path}
                        onClick={() => go(path)}
                        className="w-full h-10 flex items-center justify-between gap-2 px-2.5 rounded-xl text-left text-[14px] text-[#171717] hover:bg-white hover:shadow-xs transition-all duration-150"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 stroke-[1.6] text-[#ff7a2f]" />
                          {label}
                        </span>
                        <ChevronRight className="w-4 h-4 stroke-[1.5] text-[#74716c]" />
                      </button>
                    ))}
                  </div>

                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#74716c] px-2.5 mt-6 mb-2">
                    Information
                  </p>
                  <div className="space-y-1">
                    {secondaryLinks.map(({ label, icon: Icon, path }) => (
                      <button
                        key={path}
                        onClick={() => go(path)}
                        className="w-full h-10 flex items-center justify-between gap-2 px-2.5 rounded-xl text-left text-[14px] text-[#171717] hover:bg-white hover:shadow-xs transition-all duration-150"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 stroke-[1.6] text-[#74716c]" />
                          {label}
                        </span>
                        <ChevronRight className="w-4 h-4 stroke-[1.5] text-[#74716c]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-[#d9d6d0]">
                <button
                  onClick={handleLogout}
                  className="w-full h-10 flex items-center justify-center gap-2 rounded-full bg-white hover:bg-[#fff5f5] border border-[#d9d6d0] text-[#dc2626] text-[13px] font-medium transition-colors duration-150"
                >
                  <LogOut className="w-4 h-4 stroke-[1.6]" />
                  Sign out
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}
