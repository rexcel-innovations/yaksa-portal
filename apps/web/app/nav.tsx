"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  items: string[][];
  ha: boolean;
  current: string;
};

export function Nav({ items, ha, current }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1121px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  return (
    <nav
      aria-label={ha ? "Babban menu" : "Main"}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        aria-label={ha ? "Jerin shafuka" : "Menu"}
        aria-controls="primary-links"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? "×" : "☰"}
      </button>
      <div id="primary-links" className={open ? "links open" : "links"}>
        {items.map(([name, url]) => (
          <a key={url} aria-current={url === current ? "page" : undefined}
             href={url} onClick={() => setOpen(false)}>
            {name}
          </a>
        ))}
      </div>
    </nav>
  );
}
