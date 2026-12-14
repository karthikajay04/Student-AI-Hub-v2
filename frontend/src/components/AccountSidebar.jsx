import React, { useEffect, useState } from "react";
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

export default function AccountSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const [open, setOpen] = useState(false);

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
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open account menu"
        className="fixed top-4 right-6 z-[5001] flex items-center gap-2.5 h-10 pl-1.5 pr-3 rounded-[10px] bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] transition-colors duration-150"
      >
        <div className="w-7 h-7 rounded-[6px] bg-[#232325] border border-white/[0.08] flex items-center justify-center font-mono text-[12px] font-medium text-[#ededed]">
          {initials}
        </div>
        <span className="hidden md:block text-[13px] font-medium text-[#ededed] max-w-[110px] truncate">
          {user?.name || "Account"}
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[5002] bg-black/60 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Account menu"
          onClick={() => setOpen(false)}
        >
          <aside
            className="w-[272px] h-full bg-[#0f0f10] border-l border-white/[0.08] flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="p-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-[8px] bg-[#232325] border border-white/[0.08] flex items-center justify-center font-mono text-[13px] font-medium text-[#ededed] shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#ededed] truncate">
                      {user?.name || "Student"}
                    </p>
                    <p className="text-[12px] text-[#85858b] truncate">
                      {user?.email || "Signed in"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close sidebar"
                  className="p-1.5 rounded-[8px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
                >
                  <X className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>

              <div className="p-4">
                <p className="text-[12px] text-[#85858b] px-2 mb-2">Account</p>
                <div className="space-y-1">
                  {primaryLinks.map(({ label, icon: Icon, path }) => (
                    <button
                      key={path}
                      onClick={() => go(path)}
                      className="w-full h-9 flex items-center justify-between gap-2 px-2.5 rounded-[8px] text-left text-[14px] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b] transition-colors duration-150"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 stroke-[1.5] text-[#85858b]" />
                        {label}
                      </span>
                      <ChevronRight className="w-4 h-4 stroke-[1.5] text-[#85858b]" />
                    </button>
                  ))}
                </div>

                <p className="text-[12px] text-[#85858b] px-2 mt-6 mb-2">Information</p>
                <div className="space-y-1">
                  {secondaryLinks.map(({ label, icon: Icon, path }) => (
                    <button
                      key={path}
                      onClick={() => go(path)}
                      className="w-full h-9 flex items-center justify-between gap-2 px-2.5 rounded-[8px] text-left text-[14px] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b] transition-colors duration-150"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 stroke-[1.5] text-[#85858b]" />
                        {label}
                      </span>
                      <ChevronRight className="w-4 h-4 stroke-[1.5] text-[#85858b]" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-white/[0.08]">
              <button
                onClick={handleLogout}
                className="w-full h-9 flex items-center justify-center gap-2 rounded-[8px] bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#e5484d] text-[13px] font-medium transition-colors duration-150"
              >
                <LogOut className="w-4 h-4 stroke-[1.5]" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
