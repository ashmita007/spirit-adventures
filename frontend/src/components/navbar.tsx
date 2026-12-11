"use client";

import React, { useState, useEffect } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Heart, Phone, Compass, Mountain, MapPin, Image as ImageIcon, BookOpen, MessageCircle, Gift } from "lucide-react";
import { cn, isPortalPath } from "@/lib/utils";
import { whatsappUrl, pageMessage } from "@/lib/whatsapp";
import { PHONES } from "@/lib/offices";

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const pathname = usePathname();
  const isHomePage = pathname === "/";
  // Pages that open with a full-bleed photo hero: navbar starts transparent
  const hasHero = isHomePage || ["/trips", "/destinations", "/about", "/contact", "/gallery", "/blog", "/offers"].includes(pathname);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Do not render the public navbar inside the owner portal or CRM (after all hooks)
  if (isPortalPath(pathname)) {
    return null;
  }

  const navLinks = [
    { name: "Explore Packages", href: "/trips", icon: Mountain },
    { name: "Offers", href: "/offers", icon: Gift },
    { name: "Gallery", href: "/gallery", icon: ImageIcon },
    { name: "About Us", href: "/about", icon: Compass },
    { name: "Stories", href: "/blog", icon: BookOpen },
    { name: "Contact", href: "/contact", icon: Phone },
  ];

  // Dynamic header styles based on scroll state and page
  const headerBgClass = hasHero
    ? isScrolled
      ? "bg-brand-navy/[0.97] shadow-md text-white py-3.5 border-b border-white/10"
      : "bg-gradient-to-b from-black/80 via-black/30 to-transparent text-white py-4"
    : "bg-brand-navy/[0.97] shadow-md text-white py-3.5 border-b border-white/10";

  const isLightText = true;

  return (
    <>
      <header
        className={cn(
          "fixed top-[var(--festive-h,0px)] left-0 right-0 z-50 transition duration-300",
          headerBgClass
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Left: Mobile Hamburger Button & Official Logo */}
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open Navigation Menu"
                aria-expanded={mobileMenuOpen}
                className="md:hidden sa-3d-btn sa-3d-light p-2.5 text-brand-navy"
              >
                <Menu className="w-5 h-5" />
              </button>

              <NextLink href="/" aria-label="Spirit Adventures home" className="flex items-center group">
                <div className="bg-gradient-to-b from-white to-[#edf6fc] px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-2xl border-2 border-[#c2d7e8] shadow-[inset_0_2px_0_rgba(255,255,255,0.98),0_3px_0_#9cb8d1,0_8px_16px_-6px_rgba(2,16,29,0.45)] flex items-center justify-center transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:-rotate-1">
                  <img
                    src="/images/logo.png"
                    alt="Spirit Adventures"
                    width={564}
                    height={149}
                    fetchPriority="high"
                    className="h-7 sm:h-8 w-auto object-contain"
                  />
                </div>
              </NextLink>
            </div>

            {/* Center Desktop Links — individual 3D tactile pill buttons matching kashiiupdatez */}
            <nav className="hidden lg:flex items-center space-x-1.5">
              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <NextLink
                    key={link.name}
                    href={link.href}
                    className={cn(
                      "sa-3d-btn text-xs px-3.5 py-2 flex items-center space-x-1.5",
                      isActive
                        ? "sa-3d-navy !text-[#ffd60a]"
                        : "sa-3d-light"
                    )}
                  >
                    <span>{link.name}</span>
                  </NextLink>
                );
              })}
            </nav>

            {/* Right: both office numbers, labelled by city */}
            <div className="flex items-center">
              <div className="hidden sm:flex flex-col rounded-2xl sa-3d-tray-dark backdrop-blur-md px-3.5 py-1.5">
                {PHONES.map((ph) => (
                  <a
                    key={ph.tel}
                    href={`tel:${ph.tel}`}
                    aria-label={`Call ${ph.city} office ${ph.display}`}
                    className="group flex items-center gap-2 leading-tight py-0.5 text-white"
                  >
                    <Phone className="w-3 h-3 text-brand-sky" aria-hidden="true" />
                    <span className="w-[62px] text-[10px] font-bold uppercase tracking-wider text-white/75 group-hover:text-white">{ph.city}</span>
                    <span className="text-xs font-bold tabular-nums group-hover:text-brand-sky transition-colors">{ph.display}</span>
                  </a>
                ))}
              </div>

              {/* Phones: crisp 3D call pills per city */}
              <div className="flex sm:hidden items-center gap-1.5">
                {PHONES.map((ph) => (
                  <a
                    key={ph.tel}
                    href={`tel:${ph.tel}`}
                    aria-label={`Call ${ph.city} office ${ph.display}`}
                    className="sa-3d-btn sa-3d-light flex items-center gap-1 px-3 py-1.5 text-[10px] uppercase tracking-wide"
                  >
                    <Phone className="w-3 h-3 text-brand-ocean" aria-hidden="true" />
                    <span>{ph.city === "Bengaluru" ? "BLR" : ph.city === "Hyderabad" ? "HYD" : ph.city.slice(0, 3)}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Sheet */}
          <div className="relative w-4/5 max-w-sm bg-white h-full shadow-2xl flex flex-col justify-between p-6 z-10 animate-fade-in">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-slate-100">
                <NextLink href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center">
                  <div className="bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-center">
                    <img src="/images/logo.png" alt="Spirit Adventures" className="h-7 w-auto object-contain" />
                  </div>
                </NextLink>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="sa-3d-btn sa-3d-light p-2.5 text-brand-navy"
                  aria-label="Close Navigation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-6 flex flex-col space-y-2">
                {navLinks.map((link) => {
                  const Icon = link.icon;
                  const isActive = pathname === link.href;
                  return (
                    <NextLink
                      key={link.name}
                      href={link.href}
                      className={cn(
                        "sa-3d-btn flex items-center space-x-3 px-4 py-3 text-sm",
                        isActive
                          ? "sa-3d-navy !text-[#ffd60a]"
                          : "sa-3d-light"
                      )}
                    >
                      <Icon className={cn("w-4 h-4", isActive ? "text-[#ffd60a]" : "text-brand-ocean")} />
                      <span>{link.name}</span>
                    </NextLink>
                  );
                })}
              </div>
            </div>

            <div className="pt-6 border-t border-slate-100 space-y-3">
              <a
                href={whatsappUrl(pageMessage(pathname))}
                target="_blank"
                rel="noopener noreferrer"
                className="sa-3d-btn sa-3d-wa flex items-center justify-center space-x-2 w-full py-3 px-4 text-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Expert</span>
              </a>

              {PHONES.map((ph) => (
                <a
                  key={ph.tel}
                  href={`tel:${ph.tel}`}
                  className="sa-3d-btn sa-3d-light flex items-center justify-center space-x-2 w-full py-3 px-4 text-sm"
                >
                  <Phone className="w-4 h-4 text-brand-ocean" />
                  <span className="text-slate-500 text-xs font-bold uppercase">{ph.city}</span>
                  <span>{ph.display}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
