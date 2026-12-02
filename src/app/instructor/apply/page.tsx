"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, GraduationCap, Loader2, LogIn, Send, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import apiClient from "@/services/api/client";
import { getApiErrorMessage } from "@/lib/utils";

/**
 * A19 — "Become an instructor": anyone applies here (accepting the Instructor terms); an admin reviews the
 * application and the applicant gets an e-mail. Instructors then sign in at /instructor only.
 */
export default function InstructorApplyPage() {
  const [f, setF] = useState({ name: "", email: "", phone: "", expertise: "", bio: "", course_idea: "", links: "" });
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accepted) return toast.error("Please accept the Instructor Terms");
    setBusy(true);
    try {
      await apiClient.post("/api/instructor-applications", { ...f, accept_terms: true });
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not send the application"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F8FC] dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <section className="bg-brand-navy text-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center lg:py-16">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-orange-light">
                <GraduationCap className="h-4 w-4" /> Become an instructor
              </p>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">Teach what you know on Laambad</h1>
              <p className="mt-4 max-w-2xl text-white/80 sm:text-lg">
                Share your skills with thousands of Somali learners. Apply below — our team reviews every application and answers by e-mail.
              </p>
            </div>
            <div className="space-y-3 rounded-3xl border border-white/10 bg-white/[0.06] p-5">
              {[
                { icon: Users, t: "Reach learners", d: "Your courses on Laambad's website and app." },
                { icon: Wallet, t: "Earn from every sale", d: "Your share of each sale, paid to EVC Plus, Zaad or bank." },
                { icon: CheckCircle2, t: "We help you", d: "Course Builder, protected videos, live classes." },
              ].map((x) => (
                <div key={x.t} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                    <x.icon className="h-[18px] w-[18px] text-brand-orange-light" />
                  </span>
                  <span>
                    <span className="block font-semibold">{x.t}</span>
                    <span className="block text-sm text-white/65">{x.d}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-sm">
            <span>Already an instructor?</span>
            <Link href="/instructor" className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
              <LogIn className="h-4 w-4" /> Instructor sign in
            </Link>
          </div>

          {done ? (
            <div className="rounded-3xl border bg-card p-8 text-center shadow-sm">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
              <h2 className="mt-3 text-2xl font-bold">Application sent</h2>
              <p className="mx-auto mt-2 max-w-md text-muted-foreground">
                Thank you, {f.name.split(" ")[0] || "teacher"}! We will review your application and write to <b>{f.email}</b>. When it is approved you
                sign in at <b>laambad.online/instructor</b>.
              </p>
              <Button asChild variant="outline" className="mt-6 rounded-full">
                <Link href="/">Back to the home page</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5 rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
              <div>
                <h2 className="text-xl font-bold">Your application</h2>
                <p className="text-sm text-muted-foreground">It takes about 3 minutes.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name *</Label>
                  <Input id="name" value={f.name} onChange={set("name")} required maxLength={160} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail *</Label>
                  <Input id="email" type="email" value={f.email} onChange={set("email")} required maxLength={255} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone (WhatsApp)</Label>
                  <Input id="phone" value={f.phone} onChange={set("phone")} placeholder="061 …" maxLength={40} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="expertise">What do you teach? *</Label>
                  <Input id="expertise" value={f.expertise} onChange={set("expertise")} placeholder="e.g. Accounting, SPSS, English" required maxLength={200} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bio">About you *</Label>
                <Textarea id="bio" rows={4} value={f.bio} onChange={set("bio")} placeholder="Your education, experience and teaching background" required maxLength={4000} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="idea">Your first course idea</Label>
                <Textarea id="idea" rows={3} value={f.course_idea} onChange={set("course_idea")} placeholder="Title, who it is for, and what learners will be able to do" maxLength={4000} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="links">Links (CV, LinkedIn, YouTube, sample video)</Label>
                <Input id="links" value={f.links} onChange={set("links")} maxLength={1000} />
              </div>
              <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
                <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-orange" required />
                <span>
                  I agree to the{" "}
                  <Link href="/instructor-terms" target="_blank" className="font-semibold text-brand hover:underline">
                    Instructor Terms
                  </Link>{" "}
                  and the{" "}
                  <Link href="/privacy" target="_blank" className="font-semibold text-brand hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              <Button type="submit" disabled={busy} className="h-12 w-full rounded-full bg-brand text-[15px] font-bold text-white hover:bg-brand-hover">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send my application
              </Button>
            </form>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
