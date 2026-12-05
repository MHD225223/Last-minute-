import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/instrument-serif/400.css";
import "./globals.css";
import "./themes.css";
import { AppNavigation } from "@/components/workspace/navigation";
import { CopilotPanel } from "@/components/copilot/panel";
import { ThemeSwitcher } from "@/components/workspace/theme-switcher";

export const metadata: Metadata = {
  title: { default: "Degree Path Copilot | Student workspace", template: "%s | Degree Path Copilot" },
  description: "Plan your degree, find equivalent CUNY courses, and compare classes around your commitments.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <AppNavigation />
        <div className="workspace-content">{children}</div>
        <CopilotPanel />
        <ThemeSwitcher />
      </body>
    </html>
  );
}
