import { Inter } from "next/font/google";
import { HomeLanding } from "@/components/home/home-landing";

/** Laambad Theme typeface: Inter (the Figma fallback for "TBJ Neuetra"), 400–800 */
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-lb",
  display: "swap",
});

export default function LandingPage() {
  return <HomeLanding fontClassName={inter.variable} />;
}
