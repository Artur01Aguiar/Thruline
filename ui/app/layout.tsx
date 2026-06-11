import type { Metadata } from "next";
import "./globals.css";
import "./livebrain.css";

export const metadata: Metadata = {
  title: "cofre-do-claude · memória cross-surface",
  description:
    "O cérebro compartilhado entre Claude Chat, Cowork e Code. Sessões retomáveis por intenção.",
};

// Aplica o tema salvo ANTES do paint (evita flash). system = segue o SO.
const noFlash = `(function(){try{var t=localStorage.getItem('cofre-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlash }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
