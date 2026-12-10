"use client";
export function PrintButton() {
  return <button className="btn-ghost print:hidden" onClick={() => window.print()}>Print / Save PDF</button>;
}
