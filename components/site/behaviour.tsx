"use client";

import { useEffect } from "react";

import { track } from "@/lib/track";

// Compte la visite et les clics, fait entrer les éléments à leur tour, et
// marque dans la liste le projet que l'on regarde.
export function Behaviour() {
  useEffect(() => {
    track("view");
    // La fin d'une visite se lit au moment où la page est quittée ; revenir sur
    // un onglet resté ouvert plus d'une demi-heure en commence une nouvelle.
    let hiddenAt = 0;
    function onVisibility() {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        track("leave");
      } else if (hiddenAt && Date.now() - hiddenAt > 30 * 60 * 1000) track("view");
    }
    document.addEventListener("visibilitychange", onVisibility);
    function onClick(event: MouseEvent) {
      const link = (event.target as Element).closest<HTMLElement>("[data-track]");
      if (link) track(link.dataset.track ?? "", link.dataset.target);
    }
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("click", onClick);
    };
  }, []);

  // Une section compte après une seconde et demie sous les yeux, un projet
  // après trois : défiler devant n'est pas lire.
  useEffect(() => {
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const read = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          clearTimeout(timers.get(target));
          if (!isIntersecting) continue;
          const { section, look } = (target as HTMLElement).dataset;
          timers.set(target, setTimeout(() => {
            track(section ? "section" : "look", section ?? look);
            read.unobserve(target);
          }, section ? 1500 : 3000));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("[data-section], [data-look]").forEach((el) => read.observe(el));
    return () => {
      read.disconnect();
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("in");
          seen.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    document.querySelectorAll(".rise").forEach((el) => seen.observe(el));

    const names = document.querySelectorAll<HTMLElement>("[data-name]");
    const current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          names.forEach((n) => n.toggleAttribute("data-on", n.dataset.name === entry.target.id));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("[data-project]").forEach((el) => current.observe(el));
    return () => {
      seen.disconnect();
      current.disconnect();
    };
  }, []);

  return null;
}
