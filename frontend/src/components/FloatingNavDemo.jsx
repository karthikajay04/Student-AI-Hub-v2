"use client";
import React from "react";
import { FloatingNav } from "../components/floating-navbar";
import AccountSidebar from "./AccountSidebar";
import { IconHome, IconTool, IconTrophy, IconUsers } from "@tabler/icons-react";

export function FloatingNavDemo() {
  const navItems = [
    {
      name: "Home",
      link: "/",
      icon: <IconHome className="h-4 w-4 text-current" />,
    },
    {
      name: "Tools",
      link: "/tools",
      icon: <IconTool className="h-4 w-4 text-current" />,
    },
    {
      name: "Interview Prep",
      link: "/tools/interview-prep",
      icon: <IconTrophy className="h-4 w-4 text-current" />,
    },
    {
      name: "TeamSpace",
      link: "/tools/collab",
      icon: <IconUsers className="h-4 w-4 text-current" />,
    },
  ];

  return (
    <div className="relative w-full">
      <FloatingNav navItems={navItems} />
      <AccountSidebar />
    </div>
  );
}
