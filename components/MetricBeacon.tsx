"use client";

import { useEffect } from "react";
import { sendMetricOnce } from "@/lib/client/metrics";

/** One visit count per browser session per day. */
export function MetricBeacon() {
  useEffect(() => {
    sendMetricOnce("visit", `apex.metric.visit.${new Date().toISOString().slice(0, 10)}`);
  }, []);
  return null;
}
