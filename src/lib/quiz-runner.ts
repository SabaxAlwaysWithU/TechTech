// クイズの出題(1問ずつ出して、選んだら正誤と解説を見せる)。クイズのページと復習のページで使う。
// 見た目は global.css の .quiz のクラス。
import type { QuizQuestion } from './content';

export interface QuizItem extends QuizQuestion {
  lessonId: string;
  key: string; // lib/quizkey.ts の印
  source?: { label: string; href: string }; // 復習のとき: どのレッスンの問題か(記事へのリンク)
}

/** 復習ページが読み込む問題の1つ(pages/review/questions.json.ts が作る) */
export interface ReviewQuestion {
  lessonId: string;
  key: string;
  fieldId: string;
  fieldTitle: string;
  label: string; // 「SQL(データベース) · 2. SELECTの基本」
  href: string; // 記事
  question: string;
  options: string[];
  explanation: string;
}

export interface RoundResult {
  correct: number;
  total: number;
  wrong: QuizItem[];
}

export interface RoundOptions {
  note?: string; // 「n / m 問目」のうしろに付ける文字(例: (やり直し))
  onAnswer?: (item: QuizItem, correct: boolean) => void;
  onFinish: (result: RoundResult) => void;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** items を1問ずつ root に出す。最後の問題のあとで onFinish を呼ぶ */
export function runRound(root: HTMLElement, items: QuizItem[], opts: RoundOptions) {
  let pos = 0;
  let correctCount = 0;
  const wrong: QuizItem[] = [];

  function showQuestion() {
    const q = items[pos];
    const correctText = q.options[0];
    const options = shuffle(q.options);
    root.innerHTML = '';
    const prog = document.createElement('p');
    prog.className = 'muted progress';
    prog.textContent = `${pos + 1} / ${items.length} 問目${opts.note ?? ''}`;
    root.append(prog);
    if (q.source) {
      const src = document.createElement('p');
      src.className = 'muted source';
      src.textContent = q.source.label;
      root.append(src);
    }
    const h = document.createElement('h2');
    h.textContent = q.question;
    const list = document.createElement('div');
    list.className = 'options';
    const fb = document.createElement('div');
    fb.className = 'feedback';
    fb.hidden = true;
    root.append(h, list, fb);

    let answered = false;
    for (const opt of options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'option';
      b.textContent = opt;
      b.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        const ok = opt === correctText;
        if (ok) correctCount++; else wrong.push(q);
        opts.onAnswer?.(q, ok);
        for (const other of list.querySelectorAll<HTMLButtonElement>('.option')) {
          other.disabled = true;
          if (other.textContent === correctText) other.classList.add('correct');
          else if (other === b) other.classList.add('wrong');
        }
        fb.hidden = false;
        const result = document.createElement('p');
        result.className = 'result ' + (ok ? 'is-correct' : 'is-wrong');
        result.textContent = ok ? '正解' : '不正解';
        const explanation = document.createElement('p');
        explanation.className = 'explanation';
        explanation.textContent = q.explanation;
        fb.append(result, explanation);
        if (q.source) {
          const again = document.createElement('p');
          again.className = 'reread';
          const a = document.createElement('a');
          a.href = q.source.href;
          a.target = '_blank'; // 復習の途中で記事を見ても、出題が消えないように
          a.rel = 'noopener';
          a.textContent = '記事を読み直す(新しいタブ)';
          again.append(a);
          fb.append(again);
        }
        const next = document.createElement('button');
        next.type = 'button';
        next.className = 'btn';
        next.textContent = pos + 1 < items.length ? '次の問題へ' : '結果を見る';
        next.addEventListener('click', () => {
          pos++;
          if (pos < items.length) showQuestion();
          else opts.onFinish({ correct: correctCount, total: items.length, wrong });
        });
        fb.appendChild(next);
        next.focus();
      });
      list.appendChild(b);
    }
  }

  showQuestion();
}
