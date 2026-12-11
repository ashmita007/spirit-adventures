import { Users, Star, MapPin, Mountain } from "lucide-react";

/** Glass stats band that overlaps the bottom of the hero. Numbers count up (data-count). */
export default function TrustStrip({ tripCount, destinationCount }: { tripCount: number; destinationCount: number }) {
  const stats = [
    { icon: Users, value: 500, suffix: "+", decimals: 0, label: "Happy adventurers" },
    { icon: Star, value: 5, suffix: "", decimals: 1, label: "Google rating" },
    { icon: Mountain, value: tripCount, suffix: "", decimals: 0, label: "Packages" },
    { icon: MapPin, value: destinationCount, suffix: "", decimals: 0, label: "Destinations" },
  ];
  return (
    <div className="relative z-30 -mt-14 sm:-mt-16 px-4 sm:px-6 lg:px-8">
      <div
        data-anim="stagger"
        className="sa-3d-card mx-auto max-w-5xl overflow-hidden"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200/70">
          {stats.map(({ icon: Icon, value, suffix, decimals, label }) => (
            <div key={label} className="flex items-center gap-3 px-4 py-4 sm:px-6 sm:py-5">
              <span className="sa-3d-icon flex h-11 w-11 shrink-0 items-center justify-center text-brand-ocean">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="font-display text-xl sm:text-2xl font-black text-brand-navy leading-none">
                  <span data-count={value} data-count-decimals={decimals} data-count-suffix={suffix}>
                    {value.toFixed(decimals)}
                    {suffix}
                  </span>
                </div>
                <div className="mt-1 text-[11px] sm:text-xs font-medium text-slate-600 truncate">{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
