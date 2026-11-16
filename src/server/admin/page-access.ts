import { notFound, redirect } from "next/navigation";
import {
  getCurrentUser,
  isInitialPlatformAdminEmail,
  isPlatformAdmin,
} from "@/server/auth/authorization";

export async function requirePlatformAdminPageUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in");
  }
  if (!(await isPlatformAdmin(user.id))) {
    if (isInitialPlatformAdminEmail(user.email)) {
      redirect("/admin/setup");
    }
    notFound();
  }

  return user;
}
