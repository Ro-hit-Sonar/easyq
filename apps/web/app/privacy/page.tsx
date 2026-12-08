import type { Metadata } from "next";

import { LegalPage, type LegalSection } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy · easyQ",
  description: "What easyQ collects when you join a queue, and how it is used.",
};

const SECTIONS: LegalSection[] = [
  {
    id: "collect",
    title: "What we collect",
    body: "When you join a queue we collect the name you enter, the service you chose and the times you joined, were called and were served. We don’t ask for your phone number. If you turn on turn alerts, your browser gives us a push address so we can notify you.",
  },
  {
    id: "use",
    title: "How we use it",
    body: "Only to run the queue: to update your ticket page and send push alerts about your turn, to show staff who is next, and to give the business anonymous reports about wait times.",
  },
  {
    id: "share",
    title: "Who sees it",
    body: "The business you queued with and their staff. Your browser’s push service delivers alerts but only sees an encrypted message. We never sell your data.",
  },
  {
    id: "keep",
    title: "How long we keep it",
    body: "Ticket details are kept for 90 days for the business’s records, then removed or made anonymous.",
  },
  {
    id: "rights",
    title: "Your choices",
    body: "You can leave a queue at any time, turn off push alerts in your browser, and ask us to delete your details by writing to privacy@easyq.in.",
  },
  {
    id: "contact",
    title: "Contact",
    body: "Questions about this policy go to privacy@easyq.in.",
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      doc="privacy"
      title="Privacy policy"
      updated="26 November 2026"
      sections={SECTIONS}
    />
  );
}
