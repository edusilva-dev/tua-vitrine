"use client";

import posthog from "posthog-js";
import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  type AnalyticsConsentState,
  readAnalyticsConsent,
  writeAnalyticsConsent,
} from "./consent";

type ReplayRequest = {
  name: string;
};

type SessionReplayClient = {
  sessionRecordingStarted: () => boolean;
  startSessionRecording: () => void;
  stopSessionRecording: () => void;
};

export const SESSION_REPLAY_BLOCK_CLASS = "ph-no-capture";

export function stripReplayUrl(value: string): string {
  const queryIndex = value.indexOf("?");
  const hashIndex = value.indexOf("#");
  const indexes = [queryIndex, hashIndex].filter((index) => index >= 0);

  if (indexes.length === 0) return value;

  return value.slice(0, Math.min(...indexes));
}

export function sanitizeReplayRequest<T extends ReplayRequest>(request: T): T {
  return { ...request, name: stripReplayUrl(request.name) };
}

export function maskReplayAttribute(name: string, value: string): string {
  if (name === "style") return value.replace(/url\([^)]*\)/gi, "url()");

  if (name === "action" || name === "formaction" || name === "href") {
    return stripReplayUrl(value);
  }

  if (
    name === "alt" ||
    name === "aria-label" ||
    name === "placeholder" ||
    name === "src" ||
    name === "srcset" ||
    name === "title" ||
    name === "value" ||
    name.startsWith("data-")
  ) {
    return "";
  }

  return value;
}

export function shouldRecordSessionReplay(
  pathname: string,
  consent: AnalyticsConsentState,
  enabled: boolean
): boolean {
  return (
    enabled &&
    consent === "accepted" &&
    pathname.startsWith("/admin") &&
    pathname !== "/admin/preview"
  );
}

export function syncSessionReplay(
  client: SessionReplayClient,
  pathname: string,
  consent: AnalyticsConsentState,
  enabled: boolean
): void {
  const shouldRecord = shouldRecordSessionReplay(pathname, consent, enabled);
  const recording = client.sessionRecordingStarted();

  if (shouldRecord && !recording) {
    client.startSessionRecording();

    return;
  }

  if (!shouldRecord && recording) client.stopSessionRecording();
}

type ConsentControllerOptions = {
  emitChange: (state: Exclude<AnalyticsConsentState, "unknown">) => void;
  storage: Pick<Storage, "getItem" | "setItem">;
};

export function createAnalyticsConsentController(options: ConsentControllerOptions) {
  return {
    restore(): AnalyticsConsentState {
      const state = readAnalyticsConsent(options.storage);

      return state;
    },
    accept(): void {
      writeAnalyticsConsent(options.storage, "accepted");
      options.emitChange("accepted");
    },
    reject(): void {
      writeAnalyticsConsent(options.storage, "rejected");
      options.emitChange("rejected");
    },
  };
}

const postHogToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const postHogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
const appEnvironment = process.env.NEXT_PUBLIC_APP_ENV;
const sessionReplayEnabled = appEnvironment === "development" || appEnvironment === "staging";
let initialized = false;

export function initializePostHog(): boolean {
  if (initialized) return true;

  if (!postHogToken || !postHogHost || !appEnvironment || process.env.NODE_ENV === "test") {
    return false;
  }

  posthog.init(postHogToken, {
    api_host: postHogHost,
    defaults: "2026-08-30",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    enable_recording_console_log: false,
    capture_performance: false,
    advanced_disable_flags: true,
    person_profiles: "never",
    cookieless_mode: "always",
    get_current_url: stripReplayUrl,
    session_recording: {
      blockClass: SESSION_REPLAY_BLOCK_CLASS,
      blockSelector: `.${SESSION_REPLAY_BLOCK_CLASS}, input[type="file"]`,
      captureCanvas: { recordCanvas: false },
      captureJsonLd: false,
      maskAllInputs: true,
      maskAttributeFn: maskReplayAttribute,
      maskCapturedNetworkRequestFn: sanitizeReplayRequest,
      maskTextSelector: "*",
      recordBody: false,
      recordCrossOriginIframes: false,
      recordHeaders: false,
      selectMaskingFn: () => "masked",
    },
  });
  initialized = true;

  return true;
}

function emitChange(state: Exclude<AnalyticsConsentState, "unknown">): void {
  window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_CHANGED_EVENT, { detail: state }));
}

function createBrowserController() {
  return createAnalyticsConsentController({
    storage: window.localStorage,
    emitChange,
  });
}

export function restoreAnalyticsConsent(): AnalyticsConsentState {
  return createBrowserController().restore();
}

export function reconcileSessionReplay(pathname: string, consent: AnalyticsConsentState): void {
  if (!initialized) return;

  syncSessionReplay(posthog, pathname, consent, sessionReplayEnabled);
}

export function acceptAnalyticsConsent(): void {
  createBrowserController().accept();
  reconcileSessionReplay(window.location.pathname, "accepted");
}

export function rejectAnalyticsConsent(): void {
  createBrowserController().reject();
  reconcileSessionReplay(window.location.pathname, "rejected");
}
