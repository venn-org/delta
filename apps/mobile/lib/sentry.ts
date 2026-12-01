import * as Sentry from "@sentry/react-native";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/**
 * Error reporting, matching the web's Sentry decisions: no Session Replay, no
 * default PII, and no IP address (sendDefaultPii: false also tells Sentry not
 * to infer one). Does nothing when EXPO_PUBLIC_SENTRY_DSN is unset, so local
 * and test builds report nothing.
 */
export function initSentry(): void {
  if (!dsn) return;
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    tracesSampleRate: __DEV__ ? 1.0 : 0.1,
    beforeSend(event) {
      if (event.user) delete event.user.ip_address;
      return event;
    },
  });
}

export const wrapRoot = Sentry.wrap;
