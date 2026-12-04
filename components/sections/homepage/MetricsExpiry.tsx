"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Hides the headline metrics once their projection has expired (#523: fail
 * closed). The server already refuses a stale projection; this covers a page
 * that was rendered while the projection was valid and is still served from a
 * cache afterwards. Without JavaScript the server-rendered values stay.
 */
export function MetricsExpiry({ validUntil, children }: { validUntil: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current && Date.now() >= Date.parse(validUntil)) ref.current.hidden = true;
  }, [validUntil]);
  return (
    <div ref={ref} data-valid-until={validUntil}>
      {children}
    </div>
  );
}
