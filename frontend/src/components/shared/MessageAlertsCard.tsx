"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toastManager } from "@/components/ui/ToastProvider";
import { useMe } from "@/features/auth/hooks/useMe";
import { useAlertPreferences } from "@/features/messages/alert-preferences";
import { playChime, unlockChime } from "@/features/messages/alerts";

type Permission = NotificationPermission | "unsupported";

function currentPermission(): Permission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export function MessageAlertsCard() {
  const { me } = useMe();
  const { sound, notifications, toggleSound, toggleNotifications } = useAlertPreferences(me?.id);
  const [permission, setPermission] = useState<Permission>("default");

  useEffect(() => {
    const timer = window.setTimeout(() => setPermission(currentPermission()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!me) return null;

  const changeSound = () => {
    const enable = !sound;
    if (enable) {
      unlockChime();
      playChime();
    }
    toggleSound();
    if (enable) {
      toastManager.add({
        title: "Message sound on",
        description: "You'll hear a chime for new messages in this browser.",
        type: "success",
      });
    } else {
      toastManager.add({
        title: "Message sound off",
        description: "New message chimes are off in this browser.",
      });
    }
  };

  const changeNotifications = async () => {
    if (notifications) {
      toggleNotifications();
      toastManager.add({
        title: "System notifications off",
        description: "This browser will no longer show message notifications.",
      });
      return;
    }

    const state = currentPermission();
    setPermission(state);
    if (state === "unsupported") {
      toastManager.add({
        title: "Notifications not supported",
        description: "This browser cannot show system notifications. The chime still works.",
        type: "error",
      });
      return;
    }
    if (state === "denied") {
      toastManager.add({
        title: "Notifications blocked",
        description: "Allow notifications for this site in your browser settings, then try again.",
        type: "error",
      });
      return;
    }

    const result = state === "default" ? await Notification.requestPermission() : state;
    setPermission(result);
    if (result === "granted") {
      toggleNotifications();
      toastManager.add({
        title: "System notifications on",
        description: "You'll get a notification when BoothOps is in the background.",
        type: "success",
      });
    } else {
      toastManager.add({
        title: "Notifications not enabled",
        description: "Your browser did not grant notification permission.",
        type: "error",
      });
    }
  };

  const description = permission === "unsupported"
    ? "This browser cannot show system notifications. The sound still works."
    : permission === "denied"
      ? "System notifications are blocked in your browser settings. The sound still works."
      : "A chime plays for new messages while BoothOps is open. These settings are saved in this browser only. System notifications appear in a background tab where the browser supports them.";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Message alerts</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-xs text-text-subtle">{description}</p>

        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-neutral-subtle text-text-subtle">
              {sound ? <Volume2 size={16} strokeWidth={1.75} /> : <VolumeX size={16} strokeWidth={1.75} />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-text">Sound</p>
              <p className="text-xs text-text-subtlest">Play a chime for new messages.</p>
            </div>
          </div>
          <Button variant="outline" size="sm" aria-pressed={sound} onClick={changeSound}>
            {sound ? "On" : "Off"}
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-neutral-subtle text-text-subtle">
              {notifications ? <Bell size={16} strokeWidth={1.75} /> : <BellOff size={16} strokeWidth={1.75} />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-text">System notifications</p>
              <p className="text-xs text-text-subtlest">Show the sender when BoothOps is in the background.</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={notifications}
            disabled={permission === "unsupported"}
            onClick={() => { void changeNotifications(); }}
          >
            {notifications ? "On" : "Off"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
