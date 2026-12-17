import { isUserRole } from "@/lib/domain/roles";
import type { AuthUser } from "@/lib/types";

export const PROFILE_SELECT = "id, email, full_name, phone, avatar_url, role, organization_name, loyalty_points, status";

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: string | null;
  organization_name: string | null;
  loyalty_points: number | null;
  status: string | null;
}

export function mapProfileRow(p: ProfileRow, fallbackEmail = ""): AuthUser {
  const status = p.status === "vip" || p.status === "insider" ? p.status : "member";
  return {
    id: p.id,
    email: p.email || fallbackEmail,
    fullName: p.full_name ?? "",
    phone: p.phone ?? "",
    avatarUrl: p.avatar_url ?? "",
    role: isUserRole(p.role) ? p.role : "attendee",
    organizationName: p.organization_name ?? "",
    loyaltyPoints: p.loyalty_points ?? 0,
    status,
  };
}
