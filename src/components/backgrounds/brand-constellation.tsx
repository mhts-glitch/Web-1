"use client";

import { PhoneConstellation } from "./phone-constellation";
import { useBackgrounds } from "./use-backgrounds";

/**
 * A stage above the iPhone / Galaxy rails where gold stars gather into an
 * iPhone, drift apart, then gather into a Galaxy. Hidden if the admin turns
 * the constellation off.
 */
export function BrandConstellation() {
  const { constellation } = useBackgrounds();
  if (!constellation) return null;
  return (
    <div aria-hidden className="relative mb-10 h-[280px] sm:mb-14 sm:h-[380px] [mask-image:radial-gradient(closest-side,#000_70%,transparent)]">
      <PhoneConstellation className="absolute inset-0" />
    </div>
  );
}
