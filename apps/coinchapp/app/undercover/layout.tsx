import type { Metadata, Viewport } from "next";
import { Lilita_One } from "next/font/google";
import { Shell } from "@/components/undercover/Shell";
import "./undercover.css";

const display = Lilita_One({ variable: "--font-uc", subsets: ["latin", "latin-ext"], weight: "400" });

export const metadata: Metadata = {
  title: "Undercover",
  description: "A secret word each, and an impostor at the table. 3 to 8 players, one phone each.",
};

export const viewport: Viewport = { themeColor: "#9a7bcb" };

export default function UndercoverLayout({ children }: { children: React.ReactNode }) {
  return <Shell font={display.variable}>{children}</Shell>;
}
