import React from "react";
import { Metadata } from "next";
import { Phone, Mail, MapPin, MessageCircle, Instagram, Youtube, Clock, ShieldCheck } from "lucide-react";
import ContactForm from "./contact-form";
import PageHero from "@/components/page-hero";
import OfficeMaps from "@/components/office-maps";
import { OFFICES, PHONES, mapOpenUrl } from "@/lib/offices";
import { whatsappUrl, pageMessage } from "@/lib/whatsapp";
import { socialLinks } from "@/lib/social";
import { getSiteContent } from "@/lib/api";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "Contact & Plan Your Trip | Spirit Adventures",
  description: "Connect directly with our adventure desk via WhatsApp, phone, or email to discuss custom itineraries and upcoming batches.",
};

export default async function ContactPage() {
  const social = socialLinks(await getSiteContent());
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "+919666567551";
  const email = process.env.NEXT_PUBLIC_EMAIL || "info@spiritadventures.in";

  return (
    <div className="min-h-dvh bg-[#eef5fb] pb-20">
      <PageHero
        eyebrow="Get in Touch"
        title="Connect With Our Team"
        subtitle={<>Have questions about upcoming weekend getaways, combo packages, or customized group departures?</>}
        image="https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341329/spirit_adventures/shorts/ooty_train_poster.jpg"
        crumbs={[{ label: "Contact" }]}
        edge="text-[#eef5fb]"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
          {/* Direct Channels */}
          <div data-anim="fade-up" className="space-y-6 sm:space-y-8">
            <div className="sa-3d-card-dark p-6 sm:p-8 text-white space-y-6">
              <h3 className="font-display font-bold text-xl uppercase tracking-wide text-brand-sky">
                Contact details
              </h3>

              <div className="space-y-4 text-sm">
                <a
                  href={whatsappUrl(pageMessage("/contact"))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sa-3d-btn sa-3d-wa !rounded-2xl flex items-center space-x-3 p-3.5 min-h-14 text-white"
                >
                  <MessageCircle className="w-5 h-5 text-white shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-emerald-100 block">WhatsApp Expert</span>
                    <span className="font-semibold">{whatsappNumber}</span>
                  </div>
                </a>

                {PHONES.map((ph) => (
                  <a
                    key={ph.city}
                    href={`tel:${ph.tel}`}
                    className="sa-3d-btn sa-3d-glass !rounded-2xl flex items-center space-x-3 p-3.5 min-h-14"
                  >
                    <Phone className="w-5 h-5 text-brand-sky shrink-0" />
                    <div>
                      <span className="text-[10px] font-bold text-sky-200/80 block">{ph.city} phone</span>
                      <span className="font-semibold">{ph.display}</span>
                    </div>
                  </a>
                ))}

                <a
                  href={`mailto:${email}`}
                  className="sa-3d-btn sa-3d-glass !rounded-2xl flex items-center space-x-3 p-3.5 min-h-14"
                >
                  <Mail className="w-5 h-5 text-brand-sky shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-sky-200/80 block">Email Inquiries</span>
                    <span className="font-semibold break-all">{email}</span>
                  </div>
                </a>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-3 text-xs text-slate-300">
                {OFFICES.map((o) => (
                  <div key={o.city} className="flex items-start space-x-2.5">
                    <MapPin className="w-4 h-4 text-brand-sky flex-shrink-0 mt-0.5" />
                    <a href={mapOpenUrl(o)} target="_blank" rel="noopener noreferrer" className="hover:text-white leading-relaxed">
                      <span className="font-semibold text-white">{o.city}:</span> {o.address}
                    </a>
                  </div>
                ))}
                <div className="flex items-center space-x-2.5">
                  <Clock className="w-4 h-4 text-brand-sky flex-shrink-0" />
                  <span>Desk hours: 9 AM to 9 PM IST, Monday to Sunday</span>
                </div>
              </div>
            </div>

            {/* Social Links */}
            <div className="sa-3d-card p-6 flex items-center justify-between">
              <span className="text-xs font-bold text-brand-navy">Follow The Trails</span>
              <div className="flex items-center space-x-3">
                <a
                  href={social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="sa-3d-btn sa-3d-light w-11 h-11 flex items-center justify-center"
                >
                  <Instagram className="w-5 h-5" />
                </a>
                <a
                  href={social.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  className="sa-3d-btn sa-3d-light w-11 h-11 flex items-center justify-center"
                >
                  <Youtube className="w-5 h-5" />
                </a>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div data-anim="fade-up" data-delay="0.1" className="lg:col-span-2">
            <ContactForm />
          </div>
        </div>

        <OfficeMaps />
      </div>
    </div>
  );
}
