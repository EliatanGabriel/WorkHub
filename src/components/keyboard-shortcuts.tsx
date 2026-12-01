"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const shortcuts: Record<string, string> = {
  "n": "/demands/new",
  "p": "/projects/new",
  "t": "/tasks/new",
  "c": "/calendar/new",
  "k": "/knowledge/new",
  "i": "/inbox",
  "s": "/settings",
};

export function KeyboardShortcuts() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    function handleKeyDown(e: KeyboardEvent) {
      // Ignore if typing in input/textarea
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;

      // Alt + key for navigation
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const href = shortcuts[e.key.toLowerCase()];
        if (href) {
          e.preventDefault();
          router.push(href);
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [router, mounted]);

  return null;
}