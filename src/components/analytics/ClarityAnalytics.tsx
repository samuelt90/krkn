"use client";

import { useEffect } from "react";
import Clarity from "@microsoft/clarity";

let initialized = false;

export default function ClarityAnalytics() {
  useEffect(() => {
    const projectId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;

    if (!projectId || initialized) return;

    Clarity.init(projectId);
    initialized = true;
  }, []);

  return null;
}