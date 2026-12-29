import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Courier_Prime } from "next/font/google";
import { Shell } from "@/components/undercover/Shell";
import "./undercover.css";

const sans = Bricolage_Grotesque({ variable: "--font-uc", subsets: ["latin", "latin-ext"] });
const type = Courier_Prime({ variable: "--font-uc-type", subsets: ["latin", "latin-ext"], weight: "700" });

export const metadata: Metadata = {
  title: "Undercover",
  description: "A secret word each, and an impostor at the table. 3 to 8 players, one phone each.",
};

export const viewport: Viewport = { themeColor: "#10141f" };

export default function UndercoverLayout({ children }: { children: React.ReactNode }) {
  return <Shell fonts={`${sans.variable} ${type.variable}`}>{children}</Shell>;
}
