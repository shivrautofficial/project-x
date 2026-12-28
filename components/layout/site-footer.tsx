import Link from "next/link";
import { UrjaLogo } from "./brand";

export function SiteFooter() {
  return (
    <footer className="border-t border-urja-border-dark bg-urja-ink text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <UrjaLogo dark />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
              Find a charge. Share a charger. Keep moving. A trusted marketplace connecting EV
              drivers with private hosts and verified commercial charging stations across
              launch metropolitan cities.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/80">
              <span className="h-1.5 w-1.5 rounded-full bg-urja-accent" />
              MVP Sandbox · Live payments disabled pending compliance review
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-white/50">
              Marketplace
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-white/75">
              <li><Link href="/explore" className="hover:text-white">Explore chargers</Link></li>
              <li><Link href="/how-it-works" className="hover:text-white">How it works</Link></li>
              <li><Link href="/for-providers" className="hover:text-white">For private hosts</Link></li>
              <li><Link href="/for-businesses" className="hover:text-white">For businesses</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-white/50">
              Company
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-white/75">
              <li><Link href="/about" className="hover:text-white">About URJA</Link></li>
              <li><Link href="/safety" className="hover:text-white">Safety & trust</Link></li>
              <li><Link href="/faq" className="hover:text-white">FAQ</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-white/50">
              Legal & Access
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-white/75">
              <li><Link href="/terms" className="hover:text-white">Terms of use</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy policy</Link></li>
              <li><Link href="/login" className="hover:text-white">Sign in</Link></li>
              <li><Link href="/register" className="hover:text-white">Create account</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} URJA Marketplace. Built as an API-ready web MVP.</p>
          <p>
            Electrical, tax, DPDP, and RBI marketplace payment compliance reviews are required prior to live launch.
          </p>
        </div>
      </div>
    </footer>
  );
}
