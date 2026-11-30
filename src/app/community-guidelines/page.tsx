import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Community Guidelines", description: "How we keep Laambad a safe, inclusive and respectful place to learn." };

/** Laambad Community Guidelines (accepted when creating an account) — text supplied by Laambad. */
export default function CommunityGuidelinesPage() {
  return (
    <LegalPage
      title="Community Guidelines"
      intro="How students and instructors keep Laambad a safe, inclusive and respectful place to learn."
      dateLabel="Effective date"
      updated="November 24, 2026"
      sections={[
        {
          title: "Purpose",
          body: [
            "Laambad is committed to maintaining a safe, inclusive and respectful learning environment where students and instructors can develop skills, exchange knowledge and engage in meaningful educational discussions.",
          ],
        },
        {
          title: "Scope and Applicability",
          body: [
            "These guidelines apply to all users and interactions within Laambad, including courses, learning resources, assignments, class discussions, questions and answers, reviews, comments and messages.",
          ],
        },
        {
          title: "Expected Conduct",
          bullets: [
            { label: "Respectful communication", text: "Treat others with courtesy and professionalism." },
            { label: "Constructive participation", text: "Share relevant, accurate and educational contributions." },
            { label: "Academic integrity", text: "Act honestly in assessments, assignments and knowledge sharing." },
            { label: "Intellectual property", text: "Use authorized materials and acknowledge original sources." },
            { label: "Privacy", text: "Protect personal information and obtain consent before sharing private details." },
          ],
        },
        {
          title: "Prohibited Conduct",
          bullets: [
            { label: "Harassment and discrimination", text: "Bullying, threats, hate speech, abuse or discriminatory behavior." },
            { label: "Spam and advertising", text: "Unsolicited promotions, repetitive posts or unauthorized third-party advertising." },
            { label: "Content piracy", text: "Unauthorized copying, recording, downloading, sharing or resale of course materials." },
            { label: "Academic misconduct", text: "Plagiarism, cheating and other forms of academic dishonesty." },
            { label: "Fraud and impersonation", text: "Misrepresentation of identity or qualifications and deceptive activities." },
            { label: "Illegal or harmful content", text: "Content or conduct that violates applicable laws or threatens the safety of others." },
          ],
        },
        {
          title: "Reporting and Moderation",
          body: [
            "Users should report suspected violations through available reporting features or official Laambad support channels. Laambad may review reports and take proportionate action based on the nature, severity and frequency of violations.",
          ],
          bullets: [
            { label: "Warnings", text: "Notify users of violations and required corrective action." },
            { label: "Content removal", text: "Remove or restrict content that violates these guidelines." },
            { label: "Account restrictions", text: "Limit platform privileges or temporarily suspend access." },
            { label: "Account termination", text: "Permanently terminate accounts for serious or repeated violations, subject to the Terms of Use and applicable law." },
          ],
        },
        {
          title: "User-Generated Content",
          body: [
            "Users retain ownership of their original contributions. By submitting content, users grant Laambad a non-exclusive, royalty-free license to host, display and distribute that content within its services. Users are responsible for ensuring their contributions comply with applicable laws and platform policies. Instructor course materials are also subject to applicable instructor agreements.",
          ],
        },
        {
          title: "Legal and Policy Compliance",
          body: [
            "All users must comply with applicable laws, Laambad’s Terms of Use, Privacy Policy and other relevant platform policies, including requirements relating to intellectual property and data protection.",
          ],
        },
        {
          title: "Updates to These Guidelines",
          body: [
            "Laambad may update these guidelines to reflect legal, operational or community requirements. Significant changes will be communicated through appropriate platform channels. Continued use constitutes acceptance of the revised guidelines where permitted by applicable law.",
          ],
        },
        {
          title: "Contact and Support",
          body: ["For questions, concerns or reports regarding these guidelines, please contact Laambad through its official support channels.", "Website: https://laambad.com"],
        },
      ]}
      closing="By participating in the Laambad community, users agree to uphold these guidelines and contribute to a safe, respectful and productive learning environment."
    />
  );
}
