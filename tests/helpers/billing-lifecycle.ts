import type { BillingLifecycleAnalytics } from "@/modules/observability/server/billing-lifecycle";

type CapturedCall = {
  event: "subscription_started" | "subscription_cancelled";
  distinctId: string;
  input: Record<string, unknown>;
};

export function createBillingLifecycleRecorder() {
  const calls: CapturedCall[] = [];
  const analytics: BillingLifecycleAnalytics = {
    async subscriptionStarted(identity, input) {
      calls.push({ event: "subscription_started", distinctId: identity.distinctId, input });
    },
    async subscriptionCancelled(identity, input) {
      calls.push({ event: "subscription_cancelled", distinctId: identity.distinctId, input });
    },
  };

  return { analytics, calls };
}
