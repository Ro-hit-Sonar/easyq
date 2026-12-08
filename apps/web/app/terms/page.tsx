import type { Metadata } from "next";

import { LegalPage, type LegalSection } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Terms of service · easyQ",
  description: "The terms for businesses that run their queues on easyQ.",
};

const SECTIONS: LegalSection[] = [
  {
    id: "using",
    title: "Using easyQ",
    body: "easyQ lets a business run digital queues: customers join from a QR code or link, follow their place on a live page, and get called when it’s their turn. By creating an account you agree to these terms on behalf of your business.",
  },
  {
    id: "account",
    title: "Your account",
    body: "Keep your login details private and make sure the staff you invite are allowed to act for your business. You are responsible for what happens under your account, so tell us quickly if you think someone else has got in.",
  },
  {
    id: "data",
    title: "Your customers’ data",
    body: "The names and visit times your customers share belong to your business. We store and process them only to run your queues, as our privacy policy describes, and we never sell them. You should let your customers know you use easyQ.",
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: "Don’t use easyQ to break the law, collect information customers didn’t agree to give, send spam, or disrupt the service for others. We may pause an account that does, and we’ll tell you why.",
  },
  {
    id: "plans",
    title: "Plans and payment",
    body: "The Starter plan is free. Paid plans are billed monthly or yearly in advance, and prices are shown before you pay. If a payment fails we’ll remind you before moving your account back to Starter.",
  },
  {
    id: "changes",
    title: "Changes and ending",
    body: "We may update easyQ and these terms; we’ll give notice of any change that affects you. You can close your account at any time, and we keep your data for 30 days afterwards so you can export it.",
  },
  {
    id: "contact",
    title: "Contact",
    body: "Questions about these terms go to legal@easyq.in.",
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      doc="terms"
      title="Terms of service"
      updated="26 November 2026"
      sections={SECTIONS}
    />
  );
}
