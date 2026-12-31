import { notFound, redirect } from "next/navigation";
import { query, queryOne } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { hasTestAccess } from "@/lib/access";
import { submitTest } from "@/app/actions";
import { backTo } from "@/lib/back";
import { groupBySection } from "@/lib/sections";
import { ensurePassages, withPassages } from "@/lib/passages";
import TestForm from "@/components/TestForm";

export default async function TakeTest({ params, searchParams }) {
  const { id } = await params;
  const { from } = await searchParams;
  const user = await requireRole("customer");
  const test = await queryOne("SELECT * FROM tests WHERE id = ? AND is_published = 1", [Number(id)]);
  if (!test) notFound();
  if (!(await hasTestAccess(user.id, test.id))) redirect("/customer/packages");
  await ensurePassages();
  const questions = await withPassages(groupBySection(await query(
    "SELECT id, text, option_a, option_b, option_c, option_d, marks, video_id, has_image, image_url, section, passage_id FROM questions WHERE test_id = ? ORDER BY id",
    [test.id]
  ), test.section_order));
  if (questions.length === 0) notFound();

  return <TestForm action={submitTest} testId={test.id} title={test.title} candidate={user.name} seconds={test.duration_seconds} questions={questions} backHref={backTo(from)} />;
}
