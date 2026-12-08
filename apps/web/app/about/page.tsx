"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import {
  BarChart3,
  Clock,
  QrCode,
  Shield,
  Users,
  Zap,
} from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: QrCode,
    title: "QR code integration",
    description:
      "Customers join queues instantly by scanning QR codes. No app downloads required.",
  },
  {
    icon: Users,
    title: "Real-time management",
    description:
      "Monitor and manage your queues in real-time with live updates and notifications.",
  },
  {
    icon: Clock,
    title: "Reduce wait times",
    description:
      "Eliminate physical queues and reduce customer wait times by up to 70%.",
  },
  {
    icon: BarChart3,
    title: "Analytics dashboard",
    description:
      "Track queue performance, customer flow, and optimize your service delivery.",
  },
  {
    icon: Shield,
    title: "Secure & reliable",
    description:
      "Enterprise-grade security with 99.9% uptime guarantee for your business.",
  },
  {
    icon: Zap,
    title: "Instant setup",
    description:
      "Get started in minutes. No complex setup or technical knowledge required.",
  },
];

const problems = [
  {
    emoji: "⏳",
    title: "Long wait times",
    body: "No clear idea of how long you'll be waiting",
  },
  {
    emoji: "😖",
    title: "No visibility",
    body: "Unclear position in line creates anxiety",
  },
  {
    emoji: "📣",
    title: "Chaotic system",
    body: "Names shouted, numbers skipped, confusion",
  },
];

const steps = [
  {
    title: "Business creates a queue and gets a QR code",
    body: "Simple setup in seconds",
  },
  {
    title: "Customers scan the QR and join digitally",
    body: "No app downloads required",
  },
  {
    title: "Real-time position tracking",
    body: "No need to ask or guess",
  },
  {
    title: "Clean dashboard management",
    body: "Mark served or remove customers easily",
  },
];

const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.6, delay },
});

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteHeader tone="solid" />

      <main className="shell px-5 pb-20 pt-8 sm:px-8">
        {/* ------------------------------------------------------- Hero */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="max-w-3xl"
        >
          <span className="inline-flex rounded-full bg-lime px-3 py-1 text-caption font-semibold text-ink">
            About this project
          </span>
          <h1 className="mt-5 text-[2.5rem] font-medium leading-[1.1] tracking-tight sm:text-[3.5rem]">
            Rethinking a small, everyday frustration.
          </h1>
          <p className="mt-5 text-body-lg text-slate">
            Hi, I&apos;m Rohit Kumar, a software developer passionate about
            solving real-world problems with code.
          </p>
        </motion.div>

        {/* ------------------------------------------------------ Story */}
        <motion.section {...fadeUp(0.1)} className="mt-14 rounded-panel bg-white p-6 sm:p-10">
          <h2 className="text-h2">The story behind easyQ</h2>
          <div className="mt-5 max-w-3xl space-y-4 text-body-lg text-slate">
            <p>
              I built easyQ as part of my{" "}
              <strong className="font-semibold text-ink">
                &ldquo;7 Days, 7 Projects&rdquo;
              </strong>{" "}
              series on LinkedIn — an initiative where I challenged myself to
              build a new project every day using modern tools like Next.js and
              Vercel&apos;s v0.
            </p>
            <p>
              This project wasn&apos;t just about shipping fast — it was about
              rethinking a small, everyday frustration that many of us face.
            </p>
          </div>
        </motion.section>

        {/* ---------------------------------------------------- Problem */}
        <motion.section {...fadeUp(0.15)} className="mt-14">
          <h2 className="text-h2">The problem</h2>
          <p className="mt-3 max-w-2xl text-body-lg text-slate">
            We&apos;ve all been there — standing in long queues at a café,
            clinic, or salon.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {problems.map((problem) => (
              <div key={problem.title} className="rounded-card bg-white p-6">
                <div className="text-[2rem]">{problem.emoji}</div>
                <h3 className="mt-3 text-h3">{problem.title}</h3>
                <p className="mt-2 text-body text-slate">{problem.body}</p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* --------------------------------------------------- Solution */}
        <motion.section {...fadeUp(0.2)} className="mt-14">
          <h2 className="text-h2">The solution</h2>
          <p className="mt-3 max-w-2xl text-body-lg text-slate">
            A lightweight, no-download-needed tool for smooth queue management.
          </p>

          <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
            <ol className="space-y-3">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex items-start gap-4 rounded-card bg-white p-5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime text-label text-ink">
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-label">{step.title}</span>
                    <span className="mt-1 block text-body text-slate">
                      {step.body}
                    </span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="rounded-panel bg-ink p-8 text-white sm:p-10">
              <h3 className="text-h2 text-white">Fast, simple, effective</h3>
              <p className="mt-4 text-body-lg text-white/70">
                No pen-and-paper mess. No clunky apps. Just scan, join, and get
                notified when it&apos;s your turn.
              </p>
            </div>
          </div>
        </motion.section>

        {/* --------------------------------------------------- Features */}
        <motion.section {...fadeUp(0.25)} className="mt-14">
          <h2 className="text-h2">What it does</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="rounded-card bg-white p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime">
                  <feature.icon className="h-5 w-5 text-ink" />
                </span>
                <h3 className="mt-4 text-h3">{feature.title}</h3>
                <p className="mt-2 text-body text-slate">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* ------------------------------------------------ What's next */}
        <motion.section
          {...fadeUp(0.3)}
          className="mt-14 rounded-panel bg-indigo-100 p-6 sm:p-10"
        >
          <h2 className="text-h2">What&apos;s next</h2>
          <p className="mt-4 max-w-3xl text-body-lg text-slate">
            The plan is to evolve easyQ into a{" "}
            <strong className="font-semibold text-ink">
              Progressive Web App
            </strong>{" "}
            — accessible from any device instantly, even offline.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-card bg-white p-6">
              <h3 className="text-h3">For customers</h3>
              <p className="mt-2 text-body text-slate">
                No app installs needed. Just scan any QR code and you&apos;re in
                the system instantly.
              </p>
            </div>
            <div className="rounded-card bg-white p-6">
              <h3 className="text-h3">For businesses</h3>
              <p className="mt-2 text-body text-slate">
                Minimal setup with no hardware or software bloat. Works on any
                device.
              </p>
            </div>
          </div>
        </motion.section>

        {/* --------------------------------------------------------- CTA */}
        <motion.section
          {...fadeUp(0.35)}
          className="mt-14 rounded-panel bg-white p-8 text-center sm:p-14"
        >
          <h2 className="text-h2">Ready to try it?</h2>
          <p className="mx-auto mt-3 max-w-xl text-body-lg text-slate">
            Experience the future of queue management. No sign-up required.
          </p>
          <Button asChild variant="primary" size="md44" className="mt-8">
            <Link href="/dashboard">Try easyQ now</Link>
          </Button>
        </motion.section>
      </main>

      <SiteFooter />
    </div>
  );
}
