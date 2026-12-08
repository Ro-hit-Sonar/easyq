"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { PublicQueue, PublicTicket } from "@easyq/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusPill } from "@/components/ui/status-pill";
import { TicketCard } from "@/components/ui/ticket-card";
import { InfoBanner, QueueProgress } from "@/components/ui/queue-progress";
import { EasyQLogo } from "@/components/easyq-logo";
import { useToast } from "@/hooks/use-toast";
import { api, errorMessage, isApiError } from "@/lib/api-client";
import { Bell, Loader2, RefreshCw, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Where this browser keeps its ticket token for a queue. */
const tokenKey = (slug: string) => `easyq-ticket-${slug}`;

const readToken = (slug: string) => {
  try {
    return localStorage.getItem(tokenKey(slug));
  } catch {
    return null;
  }
};

const writeToken = (slug: string, token: string | null) => {
  try {
    if (token) localStorage.setItem(tokenKey(slug), token);
    else localStorage.removeItem(tokenKey(slug));
  } catch {
    // Storage blocked (private mode): the ticket lives only in this tab.
  }
};

const isWaiting = (t: PublicTicket): boolean =>
  t.status === "waiting" || t.status === "called" || t.status === "serving";

export default function QueueJoinPage() {
  const [customerName, setCustomerName] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [queueData, setQueueData] = useState<PublicQueue | null>(null);
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPolling, setIsPolling] = useState(false);
  // The ticket token this browser holds. Setting it starts the 5 s polling.
  const [token, setToken] = useState<string | null>(null);
  const lastPosition = useRef<number | null>(null);
  const { toast } = useToast();

  // The route segment is the queue's slug (old demo ids are kept as slugs).
  const { queueId: slug } = useParams<{ queueId: string }>();

  const forgetTicket = useCallback(() => {
    writeToken(slug, null);
    setToken(null);
    setTicket(null);
    lastPosition.current = null;
  }, [slug]);

  const getOrdinalSuffix = (num: number): string => {
    const j = num % 10;
    const k = num % 100;
    if (j === 1 && k !== 11) return `${num}st`;
    if (j === 2 && k !== 12) return `${num}nd`;
    if (j === 3 && k !== 13) return `${num}rd`;
    return `${num}th`;
  };

  // Load the queue and, if this browser holds a ticket, the ticket.
  const fetchQueueData = useCallback(
    async (currentToken: string | null) => {
      try {
        setIsPolling(true);
        const { queue } = await api.public.getQueue(slug);
        setQueueData(queue);

        if (!currentToken) return;
        try {
          const { ticket: latest } = await api.public.getTicket(currentToken);
          if (!isWaiting(latest)) {
            forgetTicket();
            toast(
              latest.status === "served"
                ? { title: "You've been served", description: "Thanks for waiting with easyQ." }
                : {
                    title: "Queue update",
                    description: "You have been removed from the queue.",
                    variant: "destructive",
                  }
            );
            return;
          }
          setTicket(latest);
          if (
            latest.position !== null &&
            lastPosition.current !== null &&
            latest.position !== lastPosition.current
          ) {
            toast({
              title: "Position update",
              description: `You are now ${getOrdinalSuffix(latest.position)} in line.`,
            });
          }
          lastPosition.current = latest.position;
        } catch (error) {
          if (isApiError(error) && error.code === "NOT_FOUND") {
            forgetTicket();
            toast({
              title: "Queue update",
              description: "You have been removed from the queue.",
              variant: "destructive",
            });
            return;
          }
          throw error;
        }
      } catch (error) {
        toast({
          title: "Error",
          description: isApiError(error) && error.code === "NOT_FOUND"
            ? "This queue doesn't exist any more."
            : "Failed to update queue information.",
          variant: "destructive",
        });
      } finally {
        setIsPolling(false);
      }
    },
    [slug, forgetTicket, toast]
  );

  // Initial load
  useEffect(() => {
    const stored = readToken(slug);
    setToken(stored);
    fetchQueueData(stored).finally(() => setIsLoading(false));
  }, [slug, fetchQueueData]);

  // Polling for real-time updates, only while this visitor holds a ticket.
  useEffect(() => {
    if (!token) return;

    const interval = setInterval(() => fetchQueueData(token), 5000); // Poll every 5 seconds
    return () => clearInterval(interval);
  }, [token, fetchQueueData]);

  const joinQueue = async () => {
    if (!customerName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter your name to join the queue.",
        variant: "destructive",
      });
      return;
    }
    if (!queueData) return;

    setIsJoining(true);

    try {
      const { ticket: joined } = await api.public.joinQueue(queueData.id, {
        name: customerName.trim(),
      });

      writeToken(slug, joined.token);
      setToken(joined.token);
      setTicket(joined);
      lastPosition.current = joined.position;

      await fetchQueueData(joined.token);

      toast({
        title: "You're in the queue",
        description: `You are ${getOrdinalSuffix(joined.position ?? 1)} in line.`,
      });
    } catch (error) {
      toast({
        title: "Failed to join queue",
        description: errorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsJoining(false);
    }
  };

  const leaveQueue = async () => {
    if (token) {
      try {
        await api.public.leave(token);
      } catch (error) {
        // Already served or removed: there is nothing left to leave.
        if (!isApiError(error) || (error.code !== "CONFLICT" && error.code !== "NOT_FOUND")) {
          toast({ title: "Couldn't leave the queue", description: errorMessage(error), variant: "destructive" });
          return;
        }
      }
    }
    forgetTicket();
    setCustomerName("");
    fetchQueueData(null);
    toast({
      title: "You left the queue",
      description: "You can join again at any time.",
    });
  };

  // "All done" at the counter: staff close the ticket, so just forget it here.
  const finishAtCounter = () => {
    forgetTicket();
    setCustomerName("");
    fetchQueueData(null);
  };

  const shareQueue = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: queueData?.name ?? "easyQ", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast({
        title: "Link copied",
        description: "Share it with whoever is coming with you.",
      });
    } catch {
      // The user dismissed the share sheet — nothing to report.
    }
  };

  const getEstimatedWaitTime = (position: number): string => {
    const avgServiceTime = 5; // minutes per customer
    const waitTime = position * avgServiceTime;

    if (waitTime < 60) {
      return `${waitTime} min`;
    }
    const hours = Math.floor(waitTime / 60);
    const minutes = waitTime % 60;
    return `${hours}h ${minutes}m`;
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-4">
        <div className="flex flex-col items-center rounded-card bg-white px-10 py-12">
          <Loader2 className="mb-4 h-7 w-7 animate-spin text-indigo" />
          <p className="text-body text-slate">Loading queue…</p>
        </div>
      </div>
    );
  }

  const customer = token && ticket && isWaiting(ticket) ? ticket : null;
  const waitingCount = customer?.waitingCount ?? queueData?.waitingCount ?? 0;
  const position = customer?.position ?? 0;
  const aheadOfYou = Math.max(0, position - 1);
  const isYourTurn =
    Boolean(customer) &&
    (position <= 1 || customer?.status === "called" || customer?.status === "serving");
  const isAlmost = Boolean(customer) && position === 2;

  // ------------------------------------------------------ It's your turn
  if (isYourTurn && customer) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-lime px-5 py-10 text-ink">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md text-center"
        >
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-ink">
            <Bell className="h-6 w-6 animate-pulse-dot text-lime" />
          </span>
          <h1 className="mt-6 text-h2">It&apos;s your turn</h1>
          <p className="mt-10 text-[5rem] font-medium leading-none tracking-tight">
            {customer.displayNumber}
          </p>
          <p className="mt-4 text-body text-ink/70">
            {customer.name} · {queueData?.name}
          </p>
          <Button
            variant="secondaryPill"
            size="md44"
            onClick={finishAtCounter}
            className="mt-10 w-full"
          >
            I&apos;m at the counter — all done
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "min-h-screen px-5 py-8 text-ink transition-colors",
        isAlmost ? "bg-warning" : "bg-surface"
      )}
    >
      <div className="mx-auto w-full max-w-md">
        <header className="flex items-center justify-between">
          <EasyQLogo markClassName="h-5 w-5" />
          <span className="flex items-center gap-2 text-caption text-slate">
            {isPolling && <RefreshCw className="h-3 w-3 animate-spin" />}
            {queueData?.name}
          </span>
        </header>

        <AnimatePresence mode="wait">
          {customer ? (
            // ------------------------------------------ Waiting / almost
            <motion.div
              key="waiting"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="mt-8 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h1 className="text-h2">
                  {isAlmost ? "Almost your turn" : "You're in the queue"}
                </h1>
                <StatusPill status={isAlmost ? "almost" : "waiting"} />
              </div>

              <TicketCard
                code={customer.displayNumber}
                meta={`${customer.name} · ${queueData?.name}`}
              />

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">Your place</p>
                  <p className="mt-1 text-h3">
                    {getOrdinalSuffix(position)}
                  </p>
                </div>
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">About</p>
                  <p className="mt-1 text-h3">
                    {getEstimatedWaitTime(position)}
                  </p>
                </div>
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">In line</p>
                  <p className="mt-1 text-h3">{waitingCount}</p>
                </div>
              </div>

              <div className="rounded-card bg-white p-5">
                <p className="text-label">
                  {aheadOfYou === 0
                    ? "You're next"
                    : `${aheadOfYou} ${
                        aheadOfYou === 1 ? "person" : "people"
                      } ahead of you`}
                </p>
                <QueueProgress
                  position={position}
                  total={waitingCount}
                  className="mt-3"
                />
              </div>

              <InfoBanner>
                {isAlmost
                  ? "Please head back to the counter now."
                  : "Wait wherever you like — this page updates every few seconds."}
              </InfoBanner>

              <div className="flex gap-3">
                <Button
                  variant="tertiary"
                  size="md44"
                  onClick={shareQueue}
                  className="flex-1"
                >
                  <Share2 className="h-4 w-4" />
                  Share
                </Button>
                <Button
                  variant="tertiary"
                  size="md44"
                  onClick={leaveQueue}
                  className="flex-1"
                >
                  Leave queue
                </Button>
              </div>
            </motion.div>
          ) : (
            // --------------------------------------------------- Join form
            <motion.div
              key="join"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="mt-8 space-y-4"
            >
              <h1 className="text-h2">Join the queue</h1>
              <p className="text-body text-slate">{queueData?.name}</p>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">In line now</p>
                  <p className="mt-1 text-h3">{waitingCount}</p>
                </div>
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">Typical wait</p>
                  <p className="mt-1 text-h3">
                    {getEstimatedWaitTime(waitingCount + 1)}
                  </p>
                </div>
              </div>

              <div className="rounded-card bg-white p-5">
                <Label htmlFor="customerName" className="text-label">
                  Your name
                </Label>
                <Input
                  id="customerName"
                  placeholder="e.g. Aarav Kapoor"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && joinQueue()}
                  className="mt-2 h-11 rounded-field border-mist bg-white"
                />
                <Button
                  variant="primary"
                  size="md44"
                  onClick={joinQueue}
                  disabled={isJoining || !customerName.trim()}
                  className="mt-4 w-full"
                >
                  {isJoining && <Loader2 className="h-4 w-4 animate-spin" />}
                  Get my ticket
                </Button>
                <p className="mt-3 text-caption text-slate">
                  No appointment needed. Leave whenever you like.
                </p>
              </div>

              {queueData && !queueData.isOpen && (
                <InfoBanner>This queue is currently closed.</InfoBanner>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
