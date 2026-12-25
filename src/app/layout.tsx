import "~/styles/globals.css";

import { type Metadata, type Viewport } from "next";
import { Dela_Gothic_One, M_PLUS_Rounded_1c } from "next/font/google";

import { TRPCReactProvider } from "~/trpc/react";

export const metadata: Metadata = {
  title: "Mazeball Tour",
  description: "Turn the board and let the ball fall home.",
  icons: [{ rel: "icon", url: "/icon.svg" }],
};
export const viewport: Viewport = { themeColor: "#f2edde" };

const body = M_PLUS_Rounded_1c({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-body" });
const head = Dela_Gothic_One({ subsets: ["latin"], weight: "400", variable: "--font-head" });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${head.variable}`}>
      <body>
        <TRPCReactProvider>{children}</TRPCReactProvider>
      </body>
    </html>
  );
}
