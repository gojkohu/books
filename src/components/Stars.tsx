export default function Stars({ value, onChange }: { value: number | null; onChange?: (n: number) => void }) {
  return (
    <span className="stars">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" disabled={!onChange}
          className={(value ?? 0) >= n ? 'on' : ''} onClick={() => onChange?.(n)}>★</button>
      ))}
    </span>
  )
}
