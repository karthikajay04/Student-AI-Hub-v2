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
      style={{ fontFamily: "'Onest', 'IBM Plex Sans', sans-serif" }}
      className={cn(
        "flex max-w-fit fixed top-4 inset-x-0 mx-auto h-11 rounded-full backdrop-blur-md z-[5000] px-1.5 items-center gap-1 border border-[#d9d6d0] bg-[#f8f7f3]/85 shadow-[0_10px_28px_-14px_rgba(60,50,40,0.22)]",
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
              "h-8 flex items-center gap-2 px-4 rounded-full text-[13px] font-medium transition-colors duration-150",
              isActive
                ? "bg-[#171717] text-white"
                : "text-[#74716c] hover:text-[#171717]"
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
