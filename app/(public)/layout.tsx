import { TopNav } from "@/components/layout/TopNav";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <TopNav />
      {children}
    </div>
  );
}
