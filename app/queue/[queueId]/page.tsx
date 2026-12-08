"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusPill } from "@/components/ui/status-pill";
import { TicketCard } from "@/components/ui/ticket-card";
import { InfoBanner, QueueProgress } from "@/components/ui/queue-progress";
import { EasyQLogo } from "@/components/easyq-logo";
import { useToast } from "@/hooks/use-toast";
import { Bell, Loader2, RefreshCw, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface QueueCustomer {
  id: string;
  name: string;
  position: number;
  joinedAt: string;
  status: "waiting" | "served";
}

interface QueueData {
  id: string;
  name: string;
  customers: QueueCustomer[];
  isActive: boolean;
  createdAt: string;
}

/** Presentational ticket label derived from the customer's real position. */
const ticketCode = (position: number) => `A-${String(position).padStart(2, "0")}`;

export default function QueueJoinPage() {
  const [customerName, setCustomerName] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [queueData, setQueueData] = useState<QueueData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPolling, setIsPolling] = useState(false);
  // Mirrors the localStorage record in React state so that joining or leaving
  // re-runs the polling effect — reading localStorage directly never did.
  const [customerId, setCustomerId] = useState<string | null>(null);
  const { toast } = useToast();

  const { queueId } = useParams<{ queueId: string }>();

  // Get customer data from localStorage
  const getStoredCustomer = useCallback(() => {
    const storedData = localStorage.getItem(`queue-${queueId}-customer`);
    if (storedData) {
      try {
        return JSON.parse(storedData) as QueueCustomer;
      } catch (error) {
        console.error("Error parsing stored customer data:", error);
        localStorage.removeItem(`queue-${queueId}-customer`);
      }
    }
    return null;
  }, [queueId]);

  // Store customer data in localStorage
  const storeCustomer = useCallback(
    (customer: QueueCustomer) => {
      localStorage.setItem(
        `queue-${queueId}-customer`,
        JSON.stringify(customer)
      );
    },
    [queueId]
  );

  // Remove customer data from localStorage
  const removeStoredCustomer = useCallback(() => {
    localStorage.removeItem(`queue-${queueId}-customer`);
  }, [queueId]);

  const getOrdinalSuffix = (num: number): string => {
    const j = num % 10;
    const k = num % 100;
    if (j === 1 && k !== 11) return `${num}st`;
    if (j === 2 && k !== 12) return `${num}nd`;
    if (j === 3 && k !== 13) return `${num}rd`;
    return `${num}th`;
  };

  // Fetch queue data from API
  const fetchQueueData = useCallback(async () => {
    try {
      setIsPolling(true);
      const response = await fetch(`/api/queue/${queueId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch queue data");
      }

      setQueueData(data.queue);

      // Check if stored customer is still in queue
      const storedCustomer = getStoredCustomer();
      if (storedCustomer) {
        const updatedCustomer = data.queue.customers.find(
          (c: QueueCustomer) => c.id === storedCustomer.id
        );

        if (updatedCustomer) {
          // Update stored customer data if position changed
          if (updatedCustomer.position !== storedCustomer.position) {
            storeCustomer(updatedCustomer);
            toast({
              title: "Position update",
              description: `You are now ${getOrdinalSuffix(
                updatedCustomer.position
              )} in line.`,
            });
          }
        } else {
          // Customer not found in queue (might have been served or removed)
          removeStoredCustomer();
          setCustomerId(null);
          toast({
            title: "Queue update",
            description: "You have been removed from the queue.",
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      console.error("Error fetching queue data:", error);
      toast({
        title: "Error",
        description: "Failed to update queue information.",
        variant: "destructive",
      });
    } finally {
      setIsPolling(false);
    }
  }, [queueId, getStoredCustomer, storeCustomer, removeStoredCustomer, toast]);

  // Initial load
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setIsLoading(true);
        setCustomerId(getStoredCustomer()?.id ?? null);
        await fetchQueueData();
      } finally {
        setIsLoading(false);
      }
    };

    loadInitialData();
  }, [fetchQueueData, getStoredCustomer]);

  // Polling for real-time updates, only while this visitor holds a ticket.
  useEffect(() => {
    if (!customerId) return;

    const interval = setInterval(fetchQueueData, 5000); // Poll every 5 seconds
    return () => clearInterval(interval);
  }, [customerId, fetchQueueData]);

  const joinQueue = async () => {
    if (!customerName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter your name to join the queue.",
        variant: "destructive",
      });
      return;
    }

    setIsJoining(true);

    try {
      const response = await fetch(`/api/queue/${queueId}/join`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: customerName.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to join queue");
      }

      // Store the customer data
      storeCustomer(data.customer);
      setCustomerId(data.customer.id);

      // Refresh queue data
      await fetchQueueData();

      toast({
        title: "You're in the queue",
        description: `You are ${getOrdinalSuffix(
          data.customer.position
        )} in line.`,
      });
    } catch (error) {
      console.error("Error joining queue:", error);
      toast({
        title: "Failed to join queue",
        description:
          error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsJoining(false);
    }
  };

  const leaveQueue = () => {
    removeStoredCustomer();
    setCustomerId(null);
    setCustomerName("");
    fetchQueueData();
    toast({
      title: "You left the queue",
      description: "You can join again at any time.",
    });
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

  // Prefer the server's copy so the position is always the live one, and fall
  // back to the stored record while the first fetch is in flight.
  const customer = customerId
    ? queueData?.customers.find((c) => c.id === customerId) ??
      getStoredCustomer()
    : null;

  const waiting = queueData?.customers.filter((c) => c.status === "waiting") ?? [];
  const position = customer?.position ?? 0;
  const aheadOfYou = Math.max(0, position - 1);
  const isYourTurn = Boolean(customer) && position <= 1;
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
            {ticketCode(customer.position)}
          </p>
          <p className="mt-4 text-body text-ink/70">
            {customer.name} · {queueData?.name}
          </p>
          <Button
            variant="secondaryPill"
            size="md44"
            onClick={leaveQueue}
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
                code={ticketCode(customer.position)}
                meta={`${customer.name} · ${queueData?.name}`}
              />

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">Your place</p>
                  <p className="mt-1 text-h3">
                    {getOrdinalSuffix(customer.position)}
                  </p>
                </div>
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">About</p>
                  <p className="mt-1 text-h3">
                    {getEstimatedWaitTime(customer.position)}
                  </p>
                </div>
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">In line</p>
                  <p className="mt-1 text-h3">{waiting.length}</p>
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
                  position={customer.position}
                  total={waiting.length}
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
                  <p className="mt-1 text-h3">{waiting.length}</p>
                </div>
                <div className="rounded-card bg-white p-4">
                  <p className="text-caption text-slate">Typical wait</p>
                  <p className="mt-1 text-h3">
                    {getEstimatedWaitTime(waiting.length + 1)}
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

              {!queueData?.isActive && (
                <InfoBanner>This queue is currently closed.</InfoBanner>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
