export default function PageHeader({ eyebrow, title, subtitle, rightSlot }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <p className="mb-0.5 text-[13px] font-semibold text-primary-600">{eyebrow}</p>}
        <h1 className="text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary">{title}</h1>
        {subtitle && (
          <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>
        )}
      </div>
      {rightSlot && <div className="flex shrink-0 items-center gap-2">{rightSlot}</div>}
    </div>
  )
}
