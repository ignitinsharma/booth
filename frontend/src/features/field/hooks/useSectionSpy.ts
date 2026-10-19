"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** The sticky chrome a jumped-to section has to clear: top bar (56) + chip bar (44) + a little air. */
const STICKY = 104;
/** A jump to a section that is already on screen scrolls nowhere, so no scrollend ever arrives. */
const RELEASE_AFTER = 600;

/**
 * Which of `ids` (element ids, in page order) is in view, and jumping to one.
 * A jump keeps the highlight on the section it was sent to until the scrolling stops, so the spy
 * can't flash the sections it passes on the way.
 */
export function useSectionSpy(ids: string[]) {
  const key = ids.join(",");
  const [active, setActive] = useState("");
  const quiet = useRef(false); // true while a jump is scrolling
  const timer = useRef<number | undefined>(undefined);

  const release = useCallback(() => {
    quiet.current = false;
    window.clearTimeout(timer.current);
  }, []);

  const jump = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return; // not one of mine (or not rendered yet): nothing happens
    quiet.current = true;
    setActive(id);
    history.replaceState(null, "", `#${id}`); // same id as the sections and the links, so the URL stays honest
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    // capture: the scroll happens on an ancestor, and scrollend doesn't bubble
    document.addEventListener("scrollend", release, { capture: true, once: true });
    timer.current = window.setTimeout(release, RELEASE_AFTER);
  }, [release]);

  useEffect(() => {
    const list = key ? key.split(",") : [];
    const onScroll = () => {
      if (quiet.current) return;
      let current = list[0] ?? "";
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= STICKY) current = id;
      }
      // a short page can't push its last section up to the mark: at the bottom, the last one is the one you see.
      // (a page that fits on screen has no bottom to be at, so the first section stays the active one)
      const bottom = document.documentElement.scrollHeight - window.innerHeight;
      const atEnd = bottom > 8 && window.scrollY >= bottom - 4;
      setActive(atEnd && list.length ? list[list.length - 1] : current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [key]);

  // arriving from a booth card on Home (…/user/tasks#booth-14), or the back/forward buttons
  useEffect(() => {
    const list = key ? key.split(",") : [];
    const to = () => {
      const id = location.hash.slice(1);
      if (list.includes(id)) jump(id);
    };
    to();
    window.addEventListener("hashchange", to);
    return () => window.removeEventListener("hashchange", to);
  }, [key, jump]);

  return { active, jump };
}
