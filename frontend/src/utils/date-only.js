export function todayInVietnam() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export function dateForInput(value) {
  if (!value) return ''

  const text =
    value instanceof Date
      ? Number.isNaN(value.getTime())
        ? ''
        : value.toISOString().slice(0, 10)
      : typeof value === 'string'
        ? value.slice(0, 10)
        : ''

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return ''

  const date = new Date(`${text}T00:00:00.000Z`)

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text ? text : ''
}

export function formatDateOnly(value) {
  const text = dateForInput(value)

  if (!text) return 'Chưa cập nhật'

  const [year, month, day] = text.split('-')

  return `${day}/${month}/${year}`
}
