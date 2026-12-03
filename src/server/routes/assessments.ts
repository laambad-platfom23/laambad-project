/**
 * Quizzes, questions, attempts, assignments and submissions.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, noContent } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as quizzes from "@/server/services/quizzes";
import * as quizTaking from "@/server/services/quiz-taking";
import * as assignments from "@/server/services/assignments";
import * as instructor from "@/server/services/instructor";
import * as aiStudy from "@/server/services/ai-study";
import { type RouteContext, readJson, pageParams } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, v1, url, meta } = ctx;
  // A6: staff get every assignment of the course, students the ones in the curriculum + their status
  if (v1.match(/^courses\/[^/]+\/assignments$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await assignments.listForCourse(user, v1.split("/")[1]));
  }
  if (v1.match(/^courses\/[^/]+\/assignments$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<Parameters<typeof assignments.createForCourse>[2]>(req);
    return json(await assignments.createForCourse(user, v1.split("/")[1], body), 201);
  }
  if (v1.match(/^courses\/[^/]+\/quizzes$/) && method === "GET") {
    const user = await requireAuth(req);
    const courseId = v1.split("/")[1];
    // staff of the course: full list (drafts too); students: published quizzes with their status
    const takeView = url.searchParams.get("view") === "take";
    if (!takeView && (await quizTaking.canManageCourse(user, courseId))) return json(await quizzes.listByCourse(courseId));
    return json({ data: await quizTaking.courseQuizzes(user, courseId) });
  }

  // assignments
  if (v1 === "my/assignments" && method === "GET") {
    const user = await requireAuth(req);
    return json(await assignments.myAssignments(user));
  }
  if (v1 === "staff/assignments" && method === "GET") {
    const user = await requireAuth(req);
    return json(await assignments.staffAssignments(user));
  }
  if (v1.match(/^assignments\/[^/]+\/submissions\/me$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await assignments.mySubmission(user, v1.split("/")[1]));
  }
  if (v1.match(/^assignments\/[^/]+\/submissions$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ body?: string; files?: unknown; file_url?: string }>(req);
    await auth.requireVerifiedEmail(user);
    return json(await assignments.submit(user, v1.split("/")[1], body ?? {}), 201);
  }
  if (v1.match(/^assignments\/[^/]+\/submissions$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await assignments.listSubmissions(user, v1.split("/")[1]));
  }
  if (v1.match(/^assignments\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await assignments.getAssignment(user, v1.split("/")[1]));
  }
  if (v1.match(/^assignments\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    const body = await readJson<Parameters<typeof assignments.updateAssignment>[2]>(req);
    return json(await assignments.updateAssignment(user, v1.split("/")[1], body));
  }
  if (v1.match(/^assignments\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    await assignments.deleteAssignment(user, v1.split("/")[1]);
    return noContent();
  }
  if (v1.match(/^submissions\/[^/]+\/grade$/) && method === "PATCH") {
    const user = await requireAuth(req);
    const body = await readJson<{ grade?: unknown; feedback?: unknown }>(req);
    return json(await assignments.gradeSubmission(user, v1.split("/")[1], body ?? {}));
  }

  // ── A40: AI for staff — is it on; draft quiz questions for the quiz editor (not saved) ──
  if (v1 === "ai/status" && method === "GET") {
    await requireAuth(req);
    return json(aiStudy.status());
  }
  if (v1 === "staff/ai/quiz-questions" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<Parameters<typeof aiStudy.quizQuestions>[1]>(req);
    return json(await aiStudy.quizQuestions(user, body ?? {}));
  }

  // quizzes
  if (v1 === "quizzes" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<Parameters<typeof quizzes.saveQuiz>[2]>(req);
    return json(await quizzes.saveQuiz(user, null, body), 201);
  }
  // A6: Course Builder saves a quiz with all its questions at once
  if (v1.match(/^quizzes\/[^/]+$/) && method === "PUT") {
    const user = await requireAuth(req);
    const body = await readJson<Parameters<typeof quizzes.saveQuiz>[2]>(req);
    return json(await quizzes.saveQuiz(user, v1.split("/")[1], body));
  }
  if (v1.match(/^quizzes\/[^/]+\/questions$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{
      type: string;
      text: string;
      explanation?: string;
      points?: number;
      sort_order?: number;
      options_json?: unknown;
      correct_answer?: string;
    }>(req);
    return json(await quizzes.addQuestion(user, v1.split("/")[1], body), 201);
  }
  if (v1.match(/^quizzes\/[^/]+\/attempts$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await quizTaking.startAttempt(user, v1.split("/")[1], meta), 201);
  }
  if (v1.match(/^quizzes\/[^/]+\/attempts$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await quizzes.listAttempts(user, v1.split("/")[1]));
  }
  if (v1.match(/^quizzes\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    const quizId = v1.split("/")[1];
    // the answer key only for the course staff; students get the quiz without answers
    const takeView = url.searchParams.get("view") === "take";
    if (!takeView && (await quizTaking.canManageQuiz(user, quizId))) return json(await quizzes.staffQuiz(user, quizId));
    return json(await quizTaking.quizForTaking(user, quizId));
  }
  if (v1.match(/^quizzes\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    return json(await quizzes.updateQuiz(user, v1.split("/")[1], body as never));
  }
  if (v1.match(/^quizzes\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    await quizzes.deleteQuiz(user, v1.split("/")[1]);
    return noContent();
  }
  if (v1.match(/^questions\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    return json(await quizzes.updateQuestion(user, v1.split("/")[1], body as never));
  }
  if (v1.match(/^questions\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    await quizzes.deleteQuestion(user, v1.split("/")[1]);
    return noContent();
  }
  if (v1.match(/^attempts\/[^/]+\/submit$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ answers: { question_id: string; keys?: string[]; answer?: string }[] }>(req);
    return json(await quizTaking.submitAttempt(user, v1.split("/")[1], body?.answers || []));
  }
  if (v1.match(/^attempts\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await quizTaking.attemptResult(user, v1.split("/")[1]));
  }
  if (v1 === "staff/quiz-attempts" && method === "GET") {
    const user = await requireAuth(req);
    const { page, pageSize } = pageParams(url);
    return json(
      await instructor.staffQuizAttempts(user, {
        course: url.searchParams.get("course"),
        quiz: url.searchParams.get("quiz"),
        result: url.searchParams.get("result"),
        q: url.searchParams.get("q"),
        page,
        pageSize: url.searchParams.get("page_size") ? pageSize : 12,
      })
    );
  }
  return undefined;
}
