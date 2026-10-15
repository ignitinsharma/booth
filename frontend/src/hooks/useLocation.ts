"use client";
import { useState } from "react";

type Status = "idle" | "locating" | "done" | "denied" | "unavailable";
export type Coords = { latitude: number; longitude: number; accuracy: number };

/** The phone's current location (browser geolocation), asked for only when the person taps. */
export function useLocation() {
  const [status, setStatus] = useState<Status>("idle");
  const [coords, setCoords] = useState<Coords | null>(null);
  return {
    status,
    coords,
    message: status === "denied" ? "Location not allowed. You can still send the report." : status === "unavailable" ? "Couldn't get your location. Try again outside." : "",
    request: () => {
      if (!navigator.geolocation) return setStatus("unavailable");
      setStatus("locating");
      navigator.geolocation.getCurrentPosition(
        (p) => {
          setCoords({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) });
          setStatus("done");
        },
        (e) => setStatus(e.code === e.PERMISSION_DENIED ? "denied" : "unavailable"),
        { enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000 }
      );
    },
    clear: () => {
      setCoords(null);
      setStatus("idle");
    },
  };
}
