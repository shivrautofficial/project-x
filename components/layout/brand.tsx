import Link from "next/link";
import { cn } from "@/lib/utils";

export function UrjaLogo({
  dark = false,
  className,
}: {
  dark?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2.5 group", className)}
      aria-label="URJA Home"
    >
      <span
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
          dark
            ? "border-white/15 bg-urja-accent text-urja-ink"
            : "border-urja-ink bg-urja-ink text-urja-accent"
        )}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M13 2 4.5 13H12l-1 9 8.5-11H12l1-9Z" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span
        className={cn(
          "text-base font-bold tracking-[0.14em]",
          dark ? "text-white" : "text-urja-ink"
        )}
      >
        URJA
      </span>
    </Link>
  );
}
