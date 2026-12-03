"use client";

import { useEffect } from "react";
import { analytics } from "../client/analytics";
import { ANALYTICS_CONSENT_CHANGED_EVENT } from "../client/consent";
import type { AnalyticsStoreGroupInput } from "../contracts/events";

export function AnalyticsIdentity({
  userId,
  store,
}: {
  userId: string;
  store: AnalyticsStoreGroupInput | null;
}) {
  const storeId = store?.storeId;
  const plan = store?.plan;
  const status = store?.status;
  const onboardingStep = store?.onboardingStep;

  useEffect(() => {
    function applyIdentity() {
      analytics.identify(userId);

      if (!storeId || !plan || !status || !onboardingStep) return;

      analytics.groupStore({ storeId, plan, status, onboardingStep });
    }

    applyIdentity();
    window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, applyIdentity);

    return () => window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, applyIdentity);
  }, [onboardingStep, plan, status, storeId, userId]);

  return null;
}
