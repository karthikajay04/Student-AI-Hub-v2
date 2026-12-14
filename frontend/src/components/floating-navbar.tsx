"use client";
import React, { JSX } from "react";
import { cn } from "../lib/utils";
import { Link, useLocation } from "react-router-dom";

export const FloatingNav = ({
  navItems,
  className,
}: {
  navItems: {
    name: string;
    link: string;
    icon?: JSX.Element;
  }[];
  className?: string;
}) => {
  const location = useLocation();

  return (
    <nav
      aria-label="Primary navigation"
      className={cn(
        "flex max-w-fit fixed top-4 inset-x-0 mx-auto h-10 border border-white/[0.08] rounded-[10px] bg-[#19191b]/95 backdrop-blur-md z-[5000] px-1.5 items-center gap-1",
        className
      )}
    >
      {navItems.map((navItem, idx) => {
        const isActive =
          navItem.link === "/"
            ? location.pathname === "/"
            : location.pathname === navItem.link ||
              (navItem.link !== "/tools" && location.pathname.startsWith(navItem.link));

        return (
          <Link
            key={`link=${idx}`}
            to={navItem.link}
            className={cn(
              "h-7 flex items-center gap-2 px-3 rounded-[7px] text-[13px] font-medium transition-colors duration-150",
              isActive
                ? "bg-[#232325] text-[#ededed] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                : "text-[#a1a1a6] hover:text-[#ededed]"
            )}
          >
            <span className="block sm:hidden">{navItem.icon}</span>
            <span className="hidden sm:block">{navItem.name}</span>
          </Link>
        );
      })}
    </nav>
  );
};
