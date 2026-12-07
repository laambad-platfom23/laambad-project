"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Plus, X } from "lucide-react";
import apiClient from "@/services/api/client";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, LbButton, SectionTitle } from "./lb-ui";

type Faq = { id: string; question: string; answer: string; category: string };

/** Shown until questions are written on Dashboard → FAQ. */
const FALLBACK: Faq[] = [
  {
    id: "what",
    question: "What is Laambad?",
    answer: "Laambad is an e-learning platform offering practical courses taught by experienced instructors — so students gain job-ready skills and certificates.",
    category: "",
  },
  {
    id: "certificate",
    question: "Do I get a certificate after finishing a course?",
    answer: "Yes. When you complete all the lessons and requirements of a course, your certificate is ready in your dashboard under Certificates.",
    category: "",
  },
  {
    id: "pace",
    question: "Can I learn at my own pace?",
    answer: "Yes. Lessons are online, so you can study anywhere and anytime — on your phone, tablet or computer.",
    category: "",
  },
  {
    id: "who",
    question: "Who teaches the courses?",
    answer: "Experienced instructors and practitioners who use real-life examples to teach job-ready skills.",
    category: "",
  },
  {
    id: "enroll",
    question: "How do I enroll in a course?",
    answer: "Open the course, choose Enroll (or add it to your cart), create a free account and pay with your mobile wallet. Free courses start right away.",
    category: "",
  },
];

/** "Frequently Asked Questions" (Figma "FAQ"): the first 5 questions from Dashboard → FAQ, one open at a time. */
export function LbFaq() {
  const { data } = useQuery({
    queryKey: ["public-faqs"],
    queryFn: () => apiClient.get<{ data: Faq[] }>("/api/faqs").then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  });
  const list = (data?.length ? data : FALLBACK).slice(0, 5);
  const [open, setOpen] = useState(0);
  const base = useId();

  return (
    <section id="faq" className="scroll-mt-24 bg-lb-subtle py-16 sm:py-20 lg:py-[88px]">
      <Container className="grid gap-10 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-[30px] xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Eyebrow>FAQ&apos;s</Eyebrow>
          <SectionTitle
            before={
              <>
                Frequently <br className="hidden lg:block" />
                Asked{" "}
              </>
            }
            highlight="Questions"
            className="max-w-[420px] lg:text-[2.5rem] xl:text-[2.75rem]"
          />
          <p className="m-0 max-w-[420px] text-[15px] leading-6 text-lb-soft">
            Get answers to the most common questions about Laambad courses, certificates and how learning works.
          </p>
          <div
            className="mt-4 flex flex-col items-start gap-3 rounded-[20px] p-6 text-white shadow-[0_16px_36px_-14px_rgba(11,31,58,0.45)] ring-1 ring-white/[0.06]"
            style={{ backgroundImage: "linear-gradient(149.5deg, #16345E 0%, #0B1F3A 71.4%)" }}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lb-orange text-lb-navy">
              <MessageSquare className="h-5 w-5" aria-hidden />
            </span>
            <b className="text-lg font-semibold">Still have questions?</b>
            <p className="m-0 text-sm leading-[22px] text-white/70">Our support team is here to help you choose the right course.</p>
            <LbButton href={LAAMBAD_CONTACT.whatsappUrl} external className="mt-1 rounded-[10px] px-4 py-2.5 text-sm">
              Contact Support
            </LbButton>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {list.map((f, i) => {
            const isOpen = open === i;
            const panel = `${base}-a${i}`;
            return (
              <div
                key={f.id}
                className={cn(
                  "rounded-2xl border bg-lb-card transition-[border-color,box-shadow] duration-300",
                  isOpen ? "border-lb-orange/60 shadow-lb-landing" : "border-lb-line hover:border-lb-ink/20",
                )}
              >
                <h3 className="m-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panel}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    className="flex w-full items-center gap-3 rounded-2xl px-4 py-[18px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60 sm:gap-4 sm:px-5"
                  >
                    <span className="w-6 shrink-0 text-[13px] font-semibold text-lb-orange tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 text-[15px] font-semibold leading-[22px] text-lb-ink sm:text-base">{f.question}</span>
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                        isOpen ? "bg-lb-orange text-lb-navy" : "bg-lb-muted text-lb-ink",
                      )}
                      aria-hidden
                    >
                      {isOpen ? <X className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Plus className="h-4 w-4" strokeWidth={2.2} />}
                    </span>
                  </button>
                </h3>
                <div
                  id={panel}
                  role="region"
                  className={cn("grid transition-[grid-template-rows] duration-300 ease-out", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
                >
                  <div className="overflow-hidden">
                    <p className="m-0 whitespace-pre-line pb-5 pl-[52px] pr-5 text-sm leading-[22px] text-lb-soft sm:pl-[60px]">{f.answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
          <Link href="/faq" className="mt-2 self-start text-sm font-semibold text-lb-accent hover:text-lb-orange">
            All questions →
          </Link>
        </div>
      </Container>
    </section>
  );
}
