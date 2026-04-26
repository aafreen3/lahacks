import Image from "next/image";
import type { InsuranceProvider } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILE_BY_PROVIDER: Record<InsuranceProvider, string> = {
  Aetna: "/insurance/aetna.svg",
  "Aetna Better Health": "/insurance/aetna-better-health.svg",
  BCBS: "/insurance/bcbs.svg",
  Cigna: "/insurance/cigna.svg",
  UnitedHealthcare: "/insurance/unitedhealthcare.svg",
  Humana: "/insurance/humana.svg",
  Kaiser: "/insurance/kaiser.svg",
  Medicare: "/insurance/medicare.svg",
  "Medicare Advantage": "/insurance/medicare-advantage.svg",
};

export function InsuranceLogo({
  provider,
  size = "sm",
  className,
}: {
  provider: InsuranceProvider;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const heights = { sm: 18, md: 24, lg: 36 };
  const widths = { sm: 80, md: 110, lg: 160 };
  const h = heights[size];
  const w = widths[size];

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-sm border border-[color:var(--border)] bg-white px-1.5",
        className,
      )}
      style={{ height: h + 4 }}
      title={provider}
    >
      <Image
        src={FILE_BY_PROVIDER[provider]}
        alt={`${provider} logo`}
        width={w}
        height={h}
        className="object-contain"
        style={{ height: h }}
      />
    </span>
  );
}
