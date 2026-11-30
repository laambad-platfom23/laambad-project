import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Instructor Terms and Conditions", description: "The terms for instructors who teach on Laambad." };

/** Laambad Instructor Terms and Conditions (accepted when applying to teach) — text supplied by Laambad. */
export default function InstructorTermsPage() {
  return (
    <LegalPage
      title="Instructor Terms and Conditions"
      intro="The terms for instructors who create, publish or deliver educational content on Laambad. Accepting them is required to apply as an instructor."
      dateLabel="Effective date"
      updated="November 24, 2026"
      sections={[
        {
          title: "Scope and acceptance",
          body: [
            "These Terms govern instructors who create, publish or deliver educational content through laambad.com. By accepting these Terms or publishing content, instructors agree to comply with the Terms of Use, Community Guidelines, Privacy Policy and their individual instructor agreement. The signed agreement governs specific commercial terms; applicable law prevails.",
          ],
        },
        {
          title: "Instructor eligibility and accounts",
          body: [
            "Instructors must have legal capacity to contract, provide accurate identity, qualifications and payment information, and maintain secure accounts. Laambad may verify credentials and request relevant documentation. Instructors must promptly report unauthorized access and update their information.",
          ],
        },
        {
          title: "Course standards and responsibilities",
          body: [
            "Instructors shall record courses through Laambad, update course content, respond to questions from enrolled students and publish relevant announcements. Instructors may be required to contribute to Laambad’s monthly seminars. Courses must be accurate, original, professionally structured and compliant with applicable laws and platform policies.",
          ],
        },
        {
          title: "Intellectual property and content protection",
          body: [
            "Intellectual property rights in educational content created for Laambad belong to Laambad, as stipulated in the signed instructor agreement and subject to applicable law. Instructors must record courses through Laambad and must not transfer or republish contracted course content elsewhere without written authorization. Laambad is responsible for safeguarding the intellectual property rights in the course. Instructors must obtain permission for any third-party materials used.",
          ],
        },
        {
          title: "Lifetime access and course withdrawal",
          body: [
            "Students who enroll in a course retain lifetime access to its content, subject to the Terms of Use. Following termination and completion of the six-month notice period, Laambad shall stop new sales of the course while preserving access for existing students. Lifetime access does not include indefinite live instructor support.",
          ],
        },
        {
          title: "Pricing, promotions and enrollment",
          body: [
            "Laambad manages platform discounts, including monthly and annual promotions, seminar offers, holidays, events and special offers. Instructors may propose improvements or provide advice on promotional activities. Course pricing and the financial treatment of discounts remain subject to the signed instructor agreement.",
          ],
        },
        {
          title: "Commission and earnings",
          body: [
            "Under the supplied contract model, course revenue is shared equally: 50% to the instructor and 50% to Laambad. Any different rate must be expressly agreed in the individual written instructor agreement. The agreement should specify the revenue calculation basis and treatment of discounts, refunds, taxes and fees.",
          ],
        },
        {
          title: "Withdrawals, refunds and taxes",
          body: [
            "Instructors may request payment of eligible earnings through approved channels, subject to identity verification and the agreed payout schedule, minimum balance and settlement requirements. Refund requests follow the Laambad Terms of Use, including the fourteen-calendar-day request window and applicable legal exceptions. Related earnings may be reversed or offset. Each party is responsible for its own taxes, subject to legally required withholding.",
          ],
        },
        {
          title: "Learner privacy and professional conduct",
          body: [
            "Instructors may use learner information only to deliver authorized educational services. They must protect confidentiality, avoid unauthorized marketing or disclosure, and promptly report suspected data breaches. Harassment, discrimination, plagiarism, fabricated reviews, misleading credentials and exploitation of learners are prohibited. Any external communication or group activity must respect privacy and platform rules.",
          ],
        },
        {
          title: "Review, enforcement and termination",
          body: [
            "Instructor agreements are open-ended unless otherwise agreed in writing. Either party may propose amendments in writing or terminate the agreement by giving the other party six months’ written notice, starting on the date the notice is submitted. New course sales shall cease upon expiry of that period; existing students retain lifetime access. Laambad may restrict unlawful or harmful content in accordance with platform policies and applicable law.",
          ],
        },
        {
          title: "Relationship, liability and disputes",
          body: [
            "Instructors act independently; these Terms do not establish employment, agency or partnership. Instructors are responsible for their content and conduct. To the extent permitted by law, Laambad does not guarantee enrollment, revenue or uninterrupted service. Parties should first seek resolution through official support, followed by the dispute process and applicable law specified in their instructor agreement. Mandatory legal rights remain unaffected.",
          ],
        },
        {
          title: "Updates and contact",
          body: [
            "Laambad may update these Terms and communicate material changes through official channels. Updates do not unilaterally amend signed contractual terms. For instructor support or contractual inquiries, contact laambad99@gmail.com or visit https://laambad.com.",
          ],
        },
      ]}
    />
  );
}
