"use client";

import { useEffect, useState } from "react";

type Theme = "system" | "light" | "dark";

function apply(t: Theme) {
  const el = document.documentElement;
  if (t === "system") delete el.dataset.theme;
  else el.dataset.theme = t;
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    const saved = (localStorage.getItem("cofre-theme") as Theme) || "system";
    setTheme(saved);
  }, []);

  function pick(t: Theme) {
    setTheme(t);
    try {
      localStorage.setItem("cofre-theme", t);
    } catch {
      /* ignore */
    }
    apply(t);
  }

  const opts: { id: Theme; label: string }[] = [
    { id: "system", label: "Auto" },
    { id: "light", label: "Claro" },
    { id: "dark", label: "Escuro" },
  ];

  return (
    <div className="theme-toggle" role="group" aria-label="Tema">
      {opts.map((o) => (
        <button
          key={o.id}
          className={theme === o.id ? "on" : ""}
          onClick={() => pick(o.id)}
          aria-pressed={theme === o.id}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
