import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { SellerShell } from "@/components/seller-shell";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  return <SellerShell>{children}</SellerShell>;
}
