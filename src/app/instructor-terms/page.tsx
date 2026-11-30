import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Instructor terms", description: "The agreement for teaching on Laambad." };

/** A19 — Instructor terms (accepted when applying to teach). */
export default function InstructorTermsPage() {
  return (
    <LegalPage
      title="Instructor terms"
      intro="These terms apply to everyone who teaches on Laambad. You accept them when you apply to become an instructor."
      updated="30 November 2026"
      sections={[
        {
          title: "Becoming an instructor",
          body: [
            "You apply on Laambad with true information about yourself and what you teach. An admin reviews every application and may approve or decline it. Instructors sign in at laambad.online/instructor.",
          ],
        },
        {
          title: "Your content",
          body: [
            "You keep the rights to the courses, books and materials you create. You give Laambad the right to host, show, protect and sell them to learners on the platform for as long as they are published.",
            "You confirm that your content is your own or that you have permission to use it, that it is accurate, and that it does not copy other people's work.",
            "New courses and books are checked by an admin before they are published. Laambad may ask for changes or unpublish content that breaks these terms.",
          ],
        },
        {
          title: "Commission and payouts",
          body: [
            "For every sale of your course or book you earn your agreed share (your contract rate; otherwise the platform default). The share of each sale is fixed when the sale is paid.",
            "Refunded or cancelled orders are removed from your earnings. You can request a payout once your balance reaches the minimum shown in My earnings; an admin sends the money (EVC Plus, Zaad, Sahal, eDahab or bank) and records the reference.",
          ],
        },
        {
          title: "Working with learners",
          body: [
            "Answer questions, grade assignments and run live sessions in a respectful and timely way. Use learners' data only to teach them on Laambad — never for other purposes or to contact them outside the platform for sales.",
          ],
        },
        {
          title: "Ending the agreement",
          body: [
            "You may stop teaching by telling us; your published courses stay available to the learners who bought them. Laambad may suspend instructors who break these terms.",
          ],
        },
        {
          title: "Contact",
          body: ["Laambad, Taleh Hodon, Mogadishu, Somalia. E-mail Laambad99@gmail.com, phone +252 61 0887755."],
        },
      ]}
    />
  );
}
