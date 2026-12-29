import type { AnswerHub as Hub } from "@/lib/answer-hubs";

export default function AnswerHub({ hub }: { hub: Hub }) {
  return (
    <section>
      {hub.summary.map((line) => <p key={line} className="guide-lead">{line}</p>)}
      {hub.questions.map(({ q, a }) => (
        <section key={q}><h2>{q}</h2><p>{a}</p></section>
      ))}
      <table>
        <thead><tr>{hub.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{hub.table.rows.map((row) => <tr key={row.join("|")}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <section>
        {hub.faq.map(([q, a]) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}
      </section>
    </section>
  );
}
