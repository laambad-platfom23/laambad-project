import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Terms of service", description: "The rules for using Laambad as a student." };

/** A19 — Terms of service for students (accepted when creating an account). */
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      intro="These terms explain how you may use Laambad as a learner. By creating an account or using the site you agree to them."
      updated="30 November 2026"
      sections={[
        {
          title: "Your account",
          body: [
            "You need an account to enroll in courses, buy books and diplomas, and keep your progress. Give true information and keep your password private; you are responsible for what happens in your account.",
            "One account is for one person. Do not share your account or let others watch courses with it. We may close accounts that are shared, used for fraud, or break these terms.",
          ],
        },
        {
          title: "Courses, books and certificates",
          body: [
            "When you enroll in a course or buy a book, you get a personal, non-transferable right to use it on Laambad for as long as it is offered. Lifetime access means access for as long as Laambad runs the course.",
            "Videos, books, files and quizzes belong to Laambad and its instructors. Do not download, record, copy, sell or publish them. Books open in the online reader only; videos are protected and carry your name.",
            "Certificates are issued when you complete every requirement of a course (lessons, quizzes and assignments). Anyone can check a certificate with its verification code.",
          ],
        },
        {
          title: "Payments and refunds",
          body: [
            "Prices are shown in US dollars. You can pay with EVC Plus, Zaad, Sahal (WaafiPay) or by a manual transfer that an admin confirms. A coupon or a running campaign may lower the price.",
            "If something is wrong with a purchase, contact us within 30 days. Refunds are decided case by case; when a payment is refunded, access to the course or book ends.",
          ],
        },
        {
          title: "Behaviour in the community",
          body: [
            "Be respectful in class discussions, Q&A, reviews and live sessions. No insults, spam, advertising, cheating on quizzes, or sharing other people's personal information.",
            "Reviews must be honest and about the course. We may hide messages or reviews that break these rules.",
          ],
        },
        {
          title: "Changes and availability",
          body: [
            "We improve Laambad all the time and may change or stop features, courses or prices. We will tell you about important changes to these terms by e-mail or on the site.",
            "We do our best to keep the site available, but we cannot promise it will never be interrupted.",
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
