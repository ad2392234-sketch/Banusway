import { redirect } from "next/navigation";
import { getStudent } from "@/lib/auth/student";
import { Chat } from "./Chat";

export default async function ChatPage() {
  if (!(await getStudent())) redirect("/student");
  return <Chat />;
}
