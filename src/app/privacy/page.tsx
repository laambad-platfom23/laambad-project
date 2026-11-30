import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Privacy Policy", description: "What personal data Laambad keeps and why." };

/** A19 — Privacy policy (accepted when creating an account; also needed for Google sign-in). */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="This policy explains what personal data Laambad collects, why, and what choices you have."
      updated="30 November 2026"
      sections={[
        {
          title: "What we collect",
          body: [
            "Account data: your name, e-mail address, phone number and, if you add one, your profile photo. If you sign in with Google we receive your name, e-mail address and Google profile photo — nothing else from your Google account.",
            "Learning data: the courses you enroll in, lessons watched, quiz answers, assignments, notes, certificates, learning days (streak) and messages in class discussions.",
            "Payment data: what you bought, the amount, the payment method and the phone number or reference you paid with. We do not see your mobile-money PIN.",
          ],
        },
        {
          title: "Why we use it",
          body: [
            "To run your account and your courses, issue certificates, process payments, answer your questions, and send messages about your learning (for example reminders, which you can turn off).",
            "To keep Laambad safe — for example to stop shared accounts and fraud — and to improve the platform with overall statistics.",
          ],
        },
        {
          title: "Who can see it",
          body: [
            "Your instructors see your progress, quiz and assignment results in their courses. Other learners see your name and photo in class discussions and, as a first name and initial, on the leaderboard.",
            "We use trusted services to run the site: hosting (Vercel), database (Neon), e-mail (Resend), video protection (VdoCipher), file storage (Amazon S3), payments (WaafiPay) and Google sign-in / Google Meet. They only process data for us.",
            "We never sell your personal data.",
          ],
        },
        {
          title: "How long we keep it",
          body: ["We keep your account data while your account is open, and certificates as long as they can be verified. Payment records are kept as long as the law requires."],
        },
        {
          title: "Your choices",
          body: [
            "You can change your profile in Settings, turn off reminder e-mails, and remove your passkeys. To get a copy of your data or to delete your account, write to Laambad99@gmail.com.",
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
