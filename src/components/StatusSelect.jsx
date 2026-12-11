export default function StatusSelect({ value, options, onChange, disabled }) {
  return (
    <select
      className="input input-compact"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  )
}
