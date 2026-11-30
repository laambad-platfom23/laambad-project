import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Laambad collects, uses, shares and protects personal information." };

/** Laambad Privacy Policy (read when creating an account; also needed for Google sign-in) — text supplied by Laambad. */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="How Laambad collects, uses, shares and protects personal information of students, instructors and visitors."
      dateLabel="Effective date"
      updated="November 24, 2026"
      sections={[
        {
          title: "Purpose and scope",
          body: [
            "This Privacy Policy explains how Laambad collects, uses, shares and protects personal information when students, instructors and visitors use laambad.com and related services. It applies to platform accounts, learning activities, communications and transactions.",
          ],
        },
        {
          title: "Information we collect",
          body: [
            "Depending on the services used, we may collect account details (name, email, phone number and login information); enrollment, course progress, assessments, certificates and community contributions; instructor profiles, qualifications and payout details; transaction records; support communications; and technical information such as IP address, device, browser, session activity and cookies. Payment providers may collect additional information directly to process transactions.",
          ],
        },
        {
          title: "How we use information",
          body: [
            "We use personal information to operate accounts, deliver courses, maintain lifetime enrollment records, track learning progress, issue certificates, manage instructor services and payments, provide support, improve platform performance, prevent fraud and unauthorized access, and meet legal obligations. Promotional communications are subject to applicable consent requirements and opt-out choices.",
          ],
        },
        {
          title: "Legal grounds for processing",
          body: [
            "Where required by applicable law, we process information to perform our agreement with users, comply with legal obligations, pursue legitimate interests such as platform security and improvement, or obtain consent when necessary. Users may withdraw consent without affecting processing lawfully carried out before withdrawal.",
          ],
        },
        {
          title: "Cookies and tracking technologies",
          body: [
            "Laambad may use essential cookies for authentication, security and platform functionality, and optional cookies for analytics or preferences. Where required, optional cookies are subject to consent. Users can manage cookies through available platform controls or browser settings; disabling essential cookies may affect functionality.",
          ],
        },
        {
          title: "Information sharing and third-party services",
          body: [
            "We may share relevant information with instructors to support enrolled learners, and with authorized providers for hosting, payments, analytics, email, messaging or live classes where these services are enabled. Public profiles, reviews and discussion posts may be visible to other users. Information may also be disclosed when legally required or necessary to protect rights and safety, or in connection with a business transfer subject to applicable safeguards. Third-party services may apply their own privacy policies.",
          ],
        },
        {
          title: "Data retention and lifetime course access",
          body: [
            "We retain personal information only as long as reasonably necessary for the purposes described in this policy, including maintaining lifetime course entitlements, resolving disputes, preventing fraud and fulfilling legal or accounting requirements. Lifetime course access does not mean all personal data is retained indefinitely. Account deletion may affect access to purchased courses; users should contact support before requesting deletion. Information no longer required should be deleted or anonymized, subject to lawful retention obligations.",
          ],
        },
        {
          title: "Data security and international transfers",
          body: [
            "Laambad uses reasonable administrative, technical and organizational safeguards to protect personal information against unauthorized access, loss or misuse. No online service can guarantee absolute security. Where service providers process information outside the user’s country, applicable transfer requirements and appropriate safeguards will be followed. Users should protect their login credentials and report suspected security incidents.",
          ],
        },
        {
          title: "User privacy rights and choices",
          body: [
            "Subject to applicable law, users may request access to, correction or deletion of their personal information; restriction of or objection to processing; data portability; and withdrawal of consent. Users may opt out of promotional messages while continuing to receive essential account and service notices. Requests may require identity verification. Users may also lodge a complaint with a competent data protection authority where applicable.",
          ],
        },
        {
          title: "Children and minors",
          body: [
            "Laambad is intended for users aged 16 or older, subject to applicable legal requirements. Younger users may participate only under the supervision of a parent or legal guardian and with any legally required consent. Parents or guardians may contact Laambad to request review or deletion of a child’s information, subject to applicable law.",
          ],
        },
        {
          title: "Updates to this policy",
          body: [
            "Laambad may update this policy to reflect changes in services, data practices or legal requirements. Material changes will be communicated through appropriate platform channels. The effective date will be revised when changes take effect, and additional consent will be sought where legally required.",
          ],
        },
        {
          title: "Contact and privacy requests",
          body: ["For questions, concerns or requests concerning personal information, contact Laambad through the official support channels available at https://laambad.com."],
        },
      ]}
    />
  );
}
