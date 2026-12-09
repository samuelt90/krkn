"use client";

import { useEffect } from "react";

const VISITOR_KEY = "krkn-visitor-id";
const SESSION_KEY = "krkn-web-session";
const SESSION_TIMEOUT = 30 * 60 * 1000;

function getVisitorId() {
  let id = localStorage.getItem(VISITOR_KEY);

  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(VISITOR_KEY, id);
  }

  return id;
}

function getSource() {
  const params = new URLSearchParams(
    window.location.search
  );

  const utm = params.get("utm_source");
  const referrer = document.referrer;

  const value = (utm || referrer).toLowerCase();

  if (value.includes("tiktok")) return "tiktok";
  if (value.includes("instagram")) return "instagram";
  if (value.includes("facebook")) return "facebook";
  if (value.includes("whatsapp")) return "whatsapp";
  if (value.includes("google")) return "google";

  if (utm) return "other";
  if (referrer) return "referral";

  return "direct";
}

function getDevice() {
  const ua = navigator.userAgent;

  if (/iPad|Tablet/i.test(ua)) return "tablet";

  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) {
    return "tablet";
  }

  if (/Mobile|iPhone|Android/i.test(ua)) {
    return "mobile";
  }

  return "desktop";
}

function getSession() {
  const now = Date.now();
  const stored = sessionStorage.getItem(SESSION_KEY);

  const previous = stored ? JSON.parse(stored) : null;

  const session =
    previous && now - previous.lastSeen < SESSION_TIMEOUT
      ? previous
      : {
          id: crypto.randomUUID(),
          source: getSource(),
          landingPath: window.location.pathname,
        };

  session.lastSeen = now;

  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify(session)
  );

  return session;
}

type CommercialItem = {
  product_id: string;
  product_name: string;
  category: string;
  size: string;
  quantity: number;
  unit_price: number;
};

type ExhibaEventMap = {
  product_view: {
    product_id: string;
    product_name: string;
    category: string;
  };

  product_share: {
    product_id: string;
    product_name: string;
    category: string;
    method: "native" | "clipboard";
  };

  category_view: {
    category: string;
  };

  size_select: {
    product_id: string;
    size: string;
  };

  product_search: {
    query: string;
    results_count: number;
  };

  add_to_cart: CommercialItem;

  purchase_request: {
    items: CommercialItem[];
  };
};
let registration: {
  key: string;
  timestamp: number;
  promise: Promise<void>;
} | null = null;

async function ensureExhibaSession() {
  const visitorId = getVisitorId();
  const session = getSession();

  const key = `${visitorId}:${session.id}`;
  const now = Date.now();

  if (
    !registration ||
    registration.key !== key ||
    now - registration.timestamp >= 55000
  ) {
    const promise = fetch("/api/analytics/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        session_id: session.id,
        visitor_id: visitorId,
        source: session.source,
        device: getDevice(),
        landing_path: session.landingPath,
      }),
    }).then((response) => {
      if (!response.ok) {
        throw new Error(
          `Error registrando sesión: ${response.status}`
        );
      }
    });

    registration = {
      key,
      timestamp: now,
      promise,
    };

    void promise.catch(() => {
      if (registration?.promise === promise) {
        registration = null;
      }
    });
  }

  await registration.promise;

  return {
    session_id: session.id,
    visitor_id: visitorId,
  };
}

export async function trackExhibaEvent<
  T extends keyof ExhibaEventMap
>(
  eventName: T,
  eventData: ExhibaEventMap[T]
) {
  try {
    const identity = await ensureExhibaSession();

    const response = await fetch(
      "/api/analytics/events",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...identity,
          event_name: eventName,
          event_data: eventData,
        }),
        keepalive: true,
      }
    );

    if (!response.ok) {
      throw new Error(
        `Error registrando evento: ${response.status}`
      );
    }
  } catch (error) {
    console.warn("Exhiba:", eventName, error);
  }
}

export default function ExhibaAnalytics() {
  useEffect(() => {
    async function registerSession() {
      if (document.visibilityState !== "visible") {
        return;
      }

      try {
        await ensureExhibaSession();
      } catch (error) {
        console.warn("Exhiba: error de sesión", error);
      }
    }

    void registerSession();

    const interval = window.setInterval(
      registerSession,
      60000
    );

    document.addEventListener(
      "visibilitychange",
      registerSession
    );

    return () => {
      window.clearInterval(interval);

      document.removeEventListener(
        "visibilitychange",
        registerSession
      );
    };
  }, []);

  return null;
}