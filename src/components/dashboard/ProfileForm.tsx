"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { profileUpdateSchema } from "@/lib/domain/validation";
import { Field } from "@/components/auth/Field";
import { useToast } from "@/components/ui/Toast";
import { buttonClass } from "@/lib/ui";

export function ProfileForm({ initial }: { initial: { fullName: string; phone: string } }) {
  const router = useRouter();
  const toast = useToast();
  const { user, refreshProfile } = useAuth();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = profileUpdateSchema.safeParse(v);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const i of parsed.error.issues) next[i.path[0] as "fullName" | "phone"] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    const supabase = getSupabaseBrowser();
    if (!supabase || !user) return;
    setBusy(true);
    // Column grants only allow full_name/phone/avatar_url — role can't be changed here.
    const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName, phone: parsed.data.phone }).eq("id", user.id);
    setBusy(false);
    if (error) {
      toast.show("Couldn't save your details.", "error");
      return;
    }
    toast.show("Details saved", "success");
    await refreshProfile();
    router.refresh();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="Full name" autoComplete="name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} error={errors.fullName} />
      <Field label="Phone" type="tel" inputMode="tel" autoComplete="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} error={errors.phone} />
      <button type="submit" disabled={busy} className={buttonClass("secondary", "md", "w-full")}>
        {busy ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
