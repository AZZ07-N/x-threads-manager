import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  return (
    <div className="flex min-h-screen">
      <Sidebar handle={session.user.handle} />
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
