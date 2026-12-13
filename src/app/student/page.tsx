import { redirect } from "next/navigation";
import { getStudent } from "@/lib/auth/student";
import { StudentLogin } from "./StudentLogin";

export default async function StudentPage() {
  if (await getStudent()) redirect("/student/chat");
  return <StudentLogin />;
}
