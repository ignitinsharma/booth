import { CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  body: string;
  mine: boolean;
  sender?: string;
  time: string;
  firstInGroup: boolean;
  animate: boolean;
  status?: "sending" | "queued" | "failed";
  onRetry?: () => void;
};

export function MessageBubble({ body, mine, sender, time, firstInGroup, animate, status, onRetry }: Props) {
  return (
    <li className={cn("flex max-w-[80%] flex-col px-2 lg:max-w-[65%]", mine ? "self-end items-end" : "self-start items-start", firstInGroup ? "mt-3" : "mt-0.5", animate && "chat-message-new")}>
      {sender && <span className="mb-1 px-1 text-xs font-medium text-text-subtle">{sender}</span>}
      <div
        className={cn(
          "relative min-w-0 max-w-full rounded-[12px] px-3 py-2 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.10),0_2px_6px_rgba(0,0,0,0.08)]",
          mine ? "chat-bubble-sent bg-primary text-text-inverse" : "chat-bubble-received border border-chat-received-border bg-chat-received text-chat-received-text",
          firstInGroup && "chat-bubble-tail",
          firstInGroup && (mine ? "rounded-tr-none" : "rounded-tl-none"),
          status === "failed" && "opacity-70"
        )}
      >
        <p className="break-words whitespace-pre-wrap">{body}</p>
        <div className={cn("mt-1 flex items-center justify-end gap-1 text-[11px] leading-none", mine ? "text-text-inverse/75" : "text-text-subtlest")}>
          {status === "failed" ? (
            <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-focus">Not sent · Retry</button>
          ) : <time>{status === "queued" ? "Waiting for signal" : status === "sending" ? "Sending…" : time}</time>}
          {mine && !status && <CheckCheck size={12} strokeWidth={1.75} aria-label="Sent" />}
        </div>
      </div>
    </li>
  );
}
