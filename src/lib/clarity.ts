import Clarity from "@microsoft/clarity";

type ClarityTags = Record<string, string | string[]>;

export function trackEvent(
  event: string,
  tags: ClarityTags = {}
): void {
  if (
    typeof window === "undefined" ||
    !process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID
  ) {
    return;
  }

  try {
    Object.entries(tags).forEach(([key, value]) => {
      Clarity.setTag(key, value);
    });

    Clarity.event(event);
  } catch {
    // La analítica no debe interrumpir la tienda.
  }
}