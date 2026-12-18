"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Icon } from "@/components/ui/Icon";

export function SignOutButton() {
  const router = useRouter();
  const { signOut } = useAuth();
  return (
    <button
      type="button"
      onClick={async () => {
        await signOut();
        router.replace("/");
        router.refresh();
      }}
      className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 font-medium text-error hover:bg-error/8"
    >
      <Icon name="logout" /> Sign out
    </button>
  );
}
