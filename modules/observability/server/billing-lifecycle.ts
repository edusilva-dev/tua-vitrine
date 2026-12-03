import "server-only";

import type { SubscriptionCancelledInput, SubscriptionStartedInput } from "../contracts/events";
import { getServerAnalytics } from "./analytics";

type AnalyticsIdentity = { distinctId: string };

export type BillingLifecycleAnalytics = {
  subscriptionStarted(identity: AnalyticsIdentity, input: SubscriptionStartedInput): Promise<void>;
  subscriptionCancelled(
    identity: AnalyticsIdentity,
    input: SubscriptionCancelledInput
  ): Promise<void>;
};

export type BillingLifecycleOptions = {
  analytics?: BillingLifecycleAnalytics;
};

export function billingLifecycleAnalytics(options?: BillingLifecycleOptions) {
  return options?.analytics ?? getServerAnalytics();
}
