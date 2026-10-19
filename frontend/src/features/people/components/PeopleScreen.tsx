"use client";
import { UsersScreen } from "@/features/admin";
import { useMe } from "@/features/auth";
import { PeopleListScreen } from "./PeopleListScreen";

/** One route for everyone: an admin manages all accounts, a leader manages the field people in scope. */
export function PeopleScreen() {
  const { me } = useMe();
  if (!me) return null;
  return me.role === "admin" ? <UsersScreen /> : <PeopleListScreen />;
}
