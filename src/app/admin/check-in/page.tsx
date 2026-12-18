import type { Metadata } from "next";
import { CheckInScanner } from "@/components/admin/CheckInScanner";

export const metadata: Metadata = { title: "Gate check-in" };

export default function CheckInPage() {
  return (
    <>
      <h1 className="font-display text-2xl font-bold md:text-3xl">Gate check-in</h1>
      <p className="mb-6 mt-1 text-on-surface-variant">Scan a ticket QR or type the code. Each ticket is accepted once; resold tickets reject old codes.</p>
      <CheckInScanner />
    </>
  );
}
