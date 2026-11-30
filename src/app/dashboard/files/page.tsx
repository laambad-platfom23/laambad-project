import { redirect } from "next/navigation";

/** A20: course files are added in the Course Builder (lesson attachments); this page was removed. */
export default function CourseFilesPage() {
  redirect("/dashboard/courses");
}
