import type { Metadata } from "next";
import "../globals.css";
import "@/components/dashboard-shell.css";
import { AuthProvider } from "@/components/auth-provider";

export const metadata: Metadata = {
  title: "Sign in · Netnut Rotator",
  description: "Sign in to the Netnut Rotator account rotation console.",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
