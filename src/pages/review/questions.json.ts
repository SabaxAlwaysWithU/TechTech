// 復習ページが読み込む、全部のクイズの問題(ビルドのときに1つの JSON にする)。
// 問題は全部で約500問あるので、ページに埋め込まず、復習ページを開いたときだけ読み込む。
import type { APIRoute } from 'astro';
import { getFields, getLessons } from '../../lib/content';
import { quizKey } from '../../lib/quizkey';
import type { ReviewQuestion } from '../../lib/quiz-runner';


export const GET: APIRoute = async () => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const fields = getFields(); // トップページと同じ分野の並び
  const lessons = await getLessons();
  const out: ReviewQuestion[] = [];
  for (const f of fields) {
    for (const l of lessons.filter((x) => x.field === f.id)) {
      for (const q of l.quiz) {
        out.push({
          lessonId: l.id,
          key: quizKey(q.question),
          fieldId: f.id,
          fieldTitle: f.title,
          label: `${f.title} · ${l.number}. ${l.title}`,
          href: `${base}/${l.field}/${l.slug}/`,
          question: q.question,
          options: q.options,
          explanation: q.explanation,
        });
      }
    }
  }
  return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json; charset=utf-8' } });
};
