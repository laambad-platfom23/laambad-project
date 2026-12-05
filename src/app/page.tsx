import { Plus_Jakarta_Sans } from "next/font/google";
import { HomeLanding } from "@/components/home/home-landing";

/** Headings on the home page (design "Home (Landing)") */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export default function LandingPage() {
  return <HomeLanding fontClassName={jakarta.variable} />;
}
