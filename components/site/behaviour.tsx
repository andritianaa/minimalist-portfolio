"use client";

import { useEffect } from "react";

import { track } from "@/lib/track";

// Compte la visite et les clics, fait entrer les éléments à leur tour, et
// marque dans la liste le projet que l'on regarde.
export function Behaviour() {
  useEffect(() => {
    track("view");
    function onClick(event: MouseEvent) {
      const link = (event.target as Element).closest<HTMLElement>("[data-track]");
      if (link) track(link.dataset.track ?? "", link.dataset.target);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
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
