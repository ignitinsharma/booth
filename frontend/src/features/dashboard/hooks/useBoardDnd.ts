"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import {
  KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent, type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { toastManager } from "@/components/ui/ToastProvider";
import type { BoardPage } from "../types";

export type MoveCommand<T> = { item: T; to: string; request: () => Promise<unknown>; successMessage?: string; errorTitle?: string };
export type BoardDndConfig<T> = {
  canDrag: (item: T, from: string) => boolean;
  canDrop: (item: T, from: string, to: string) => boolean;
  onDrop: (item: T, from: string, to: string) => Promise<MoveCommand<T> | null>;
  invalidDropMessage?: (item: T, from: string, to: string) => string;
  label: (item: T) => string;
};

type Pages<T> = InfiniteData<BoardPage<T>, string | null>;
type Active<T> = { item: T; from: string };

/** Shared optimistic transition for drag gestures and card action buttons. */
export async function moveBoardItem<T extends { id: number }>(queryClient: QueryClient, tab: string,
    item: T, from: string, command: MoveCommand<T>) {
  const to = command.to;
  const sourceKey = ["dashboard-board", tab, from];
  const destinationKey = ["dashboard-board", tab, to];
  await Promise.all([queryClient.cancelQueries({ queryKey: sourceKey, exact: true }),
    queryClient.cancelQueries({ queryKey: destinationKey, exact: true })]);
  const source = queryClient.getQueryData<Pages<T>>(sourceKey);
  const destination = queryClient.getQueryData<Pages<T>>(destinationKey);
  if (source) queryClient.setQueryData<Pages<T>>(sourceKey, {
    ...source, pages: source.pages.map((page, index) => ({ ...page,
      items: page.items.filter((row) => row.id !== item.id),
      counts: index === 0 && page.counts ? { ...page.counts, [from]: Math.max(0, (page.counts[from] ?? 0) - 1) } : page.counts,
    })),
  });
  if (destination) queryClient.setQueryData<Pages<T>>(destinationKey, {
    ...destination, pages: destination.pages.map((page, index) => ({ ...page,
      items: index === 0 ? [command.item, ...page.items.filter((row) => row.id !== item.id)] : page.items.filter((row) => row.id !== item.id),
      counts: index === 0 && page.counts ? { ...page.counts, [to]: (page.counts[to] ?? 0) + 1 } : page.counts,
    })),
  });
  try {
    await command.request();
    // Mark only the moved columns stale; refetching an infinite query here would reload every page.
    await Promise.all([queryClient.invalidateQueries({ queryKey: sourceKey, exact: true, refetchType: "none" }),
      queryClient.invalidateQueries({ queryKey: destinationKey, exact: true, refetchType: destination ? "none" : "active" }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
    if (command.successMessage) toastManager.add({ title: command.successMessage, type: "info" });
    return true;
  } catch (error) {
    queryClient.setQueryData(sourceKey, source);
    queryClient.setQueryData(destinationKey, destination);
    await Promise.all([queryClient.invalidateQueries({ queryKey: sourceKey, exact: true, refetchType: "none" }),
      queryClient.invalidateQueries({ queryKey: destinationKey, exact: true, refetchType: "none" }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
    toastManager.add({ title: command.errorTitle ?? "Couldn't move item", description: error instanceof Error ? error.message : "Please try again.", type: "error" });
    return false;
  }
}

// Pointer events also fire for touch. Let TouchSensor enforce its press delay on phones.
class NonTouchPointerSensor extends PointerSensor {
  static activators: typeof PointerSensor.activators = PointerSensor.activators.map((activator) => ({
    ...activator,
    handler: (event, options) => event.nativeEvent.pointerType === "touch" ? false : activator.handler(event, options),
  }));
}

/** Server ordering is authoritative: only cross-column moves are supported, never reordering within a column. */
export function useBoardDnd<T extends { id: number }>(tab: string, columns: string[], config: BoardDndConfig<T>) {
  const queryClient = useQueryClient();
  const [active, setActive] = useState<Active<T> | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const lastOver = useRef<string | null>(null);
  const suppressClickUntil = useRef(0);
  const keys = useMemo(() => columns, [columns]);

  const keyboardCoordinates = useCallback<KeyboardCoordinateGetter>((event, { currentCoordinates, context }) => {
    const step = event.code === "ArrowRight" || event.code === "ArrowDown" ? 1
      : event.code === "ArrowLeft" || event.code === "ArrowUp" ? -1 : 0;
    if (!step) return;
    const from = String(context.over?.id ?? context.active?.data.current?.column ?? "");
    const at = keys.indexOf(from);
    const next = keys[at + step];
    const current = context.droppableRects.get(from);
    const target = context.droppableRects.get(next);
    if (!current || !target) return currentCoordinates;
    return {
      x: currentCoordinates.x + target.left + target.width / 2 - current.left - current.width / 2,
      y: currentCoordinates.y + target.top + target.height / 2 - current.top - current.height / 2,
    };
  }, [keys]);
  const sensors = useSensors(
    useSensor(NonTouchPointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates,
      keyboardCodes: { start: ["Space"], end: ["Space"], cancel: ["Escape"] }, scrollBehavior: "auto" }),
  );

  const onDragStart = useCallback(({ active: dragged }: DragStartEvent) => {
    const data = dragged.data.current;
    if (data) setActive({ item: data.item as T, from: data.column as string });
  }, []);
  const onDragOver = useCallback(({ over: target }: DragOverEvent) => { lastOver.current = target ? String(target.id) : null; setOver(lastOver.current); }, []);
  const onDragCancel = useCallback(() => { setActive(null); setOver(null); lastOver.current = null; suppressClickUntil.current = Date.now() + 150; }, []);
  const onDragEnd = useCallback(async ({ active: dragged, over: target, activatorEvent }: DragEndEvent) => {
    // Keyboard collision can snap to the prior column on Space; retain the last announced destination.
    const destination = activatorEvent instanceof KeyboardEvent ? lastOver.current ?? target?.id : target?.id;
    lastOver.current = null;
    setActive(null);
    setOver(null);
    suppressClickUntil.current = Date.now() + 150;
    const data = dragged.data.current;
    if (!data || !destination) return;
    const item = data.item as T;
    const from = data.column as string;
    const to = String(destination);
    if (from === to) return;
    if (!config.canDrop(item, from, to)) {
      toastManager.add({ title: config.invalidDropMessage?.(item, from, to) ?? "This move isn't allowed", type: "info" });
      return;
    }
    const command = await config.onDrop(item, from, to);
    if (command) await moveBoardItem(queryClient, tab, item, from, command);
  }, [config, queryClient, tab]);

  return { sensors, active, over, suppressClickUntil, onDragStart, onDragOver, onDragCancel, onDragEnd };
}
