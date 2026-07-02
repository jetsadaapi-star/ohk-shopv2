"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintPageButton() {
  return (
    <Button variant="admin" onClick={() => window.print()}>
      <Printer className="h-4 w-4" /> Print invoice
    </Button>
  );
}
