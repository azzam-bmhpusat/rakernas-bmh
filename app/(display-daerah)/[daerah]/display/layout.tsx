import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Videotron Kehadiran Realtime",
  description: "Layar monitor kehadiran realtime peserta acara BMH Daerah",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function RegionalDisplayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
