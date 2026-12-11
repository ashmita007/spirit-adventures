"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Home, MapPin, PhoneCall } from "lucide-react";
import { cn, isPortalPath } from "@/lib/utils";
import { whatsappUrl, pageMessage } from "@/lib/whatsapp";

/** True while the visitor scrolls down past the first screen; false as soon as they scroll up. */
function useHideOnScrollDown() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      if (Math.abs(delta) > 6) {
        // Always visible near the top and at the very bottom of the page.
        const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 80;
        setHidden(delta > 0 && y > 240 && !atBottom);
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return hidden;
}

export default function MobileBottomNav() {
  const pathname = usePathname();
  const scrolledAway = useHideOnScrollDown();

  // Hide on owner dashboard so it does not collide with admin tools
  const onTripPage = /^\/trips\/[^/]+/.test(pathname || "");
  if (isPortalPath(pathname)) {
    return null;
  }

  const navItems = [
    {
      label: "Home",
      href: "/",
      icon: Home,
      isActive: pathname === "/",
    },
    {
      label: "Trips",
      href: "/trips",
      icon: Compass,
      isActive: pathname.startsWith("/trips"),
    },
    {
      label: "Destinations",
      href: "/destinations",
      icon: MapPin,
      isActive: pathname.startsWith("/destinations"),
    },
    {
      label: "Book / Contact",
      href: "/contact",
      icon: PhoneCall,
      isActive: pathname.startsWith("/contact"),
    },
  ];

  const waHref = whatsappUrl(pageMessage(pathname));
  const [first, second, third, fourth] = navItems;

  const renderItem = (item: (typeof navItems)[number]) => {
    const Icon = item.icon;
    return (
      <Link
        key={item.label}
        href={item.href}
        aria-current={item.isActive ? "page" : undefined}
        className={cn(
          "relative flex flex-1 flex-col items-center justify-center min-h-[48px] rounded-2xl mx-0.5 transition duration-200 active:scale-95",
          item.isActive
            ? "bg-gradient-to-b from-[#148ad4] to-[#0A6FAE] border border-[#7dd3fc]/50 text-[#ffd60a] font-bold shadow-[inset_0_1.5px_0_rgba(255,255,255,0.34),0_2px_0_#041e34]"
            : "text-slate-200 hover:text-white"
        )}
      >
        <Icon className={cn("w-5 h-5", item.isActive ? "stroke-[2.5] text-[#ffd60a]" : "stroke-[1.75]")} aria-hidden />
        <span className="text-[10px] mt-0.5 tracking-tight">{item.label}</span>
      </Link>
    );
  };

  return (
    <div
      className={cn(
        "md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none transition-transform duration-300 ease-out motion-reduce:transition-none",
        scrolledAway && "translate-y-[120%] focus-within:translate-y-0",
        onTripPage && "hidden"
      )}
    >
      <nav
        aria-label="Main"
        className="pointer-events-auto mx-auto max-w-lg rounded-t-[22px] border-t-2 border-x-2 border-[#1b649e] bg-gradient-to-b from-[#0d4570] to-[#062B49] shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_-8px_28px_rgba(2,16,29,0.5)] px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] flex items-center"
      >
        {renderItem(first)}
        {renderItem(second)}
        {/* WhatsApp: the main way customers reach us, so it gets the centre spot */}
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="flex flex-1 flex-col items-center justify-center min-h-[48px]"
        >
          <span className="-mt-6 flex h-13 w-13 items-center justify-center sa-3d-btn sa-3d-wa ring-4 ring-[#062B49]">
            <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden>
              <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.88 9.88 0 0 1 9.88 9.9c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.48-8.41" />
            </svg>
          </span>
          <span className="text-[10px] mt-0.5 tracking-tight text-[#6EE7A0] font-bold">WhatsApp</span>
        </a>
        {renderItem(third)}
        {renderItem({ ...fourth, label: "Contact" })}
      </nav>
    </div>
  );
}
