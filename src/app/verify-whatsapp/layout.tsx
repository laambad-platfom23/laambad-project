import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confirm WhatsApp",
  description: "Confirm your WhatsApp number with the code we sent you.",
};

export default function VerifyWhatsappLayout({ children }: { children: React.ReactNode }) {
  return children;
}
