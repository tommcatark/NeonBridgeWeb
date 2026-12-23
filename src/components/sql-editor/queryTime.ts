const beijingTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

// 只换算带明确时区的时间戳。单独保留小数秒，避免 Date 丢失 PostgreSQL 的微秒。
export function formatBeijingTimestamp(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)(\.\d+)?(Z|[+-]\d{2}(?::?\d{2})?)$/i.exec(value)
  if (!match) return value
  const [, date, time, fraction = '', zone] = match
  const offset = zone.length === 3 ? zone + ':00' : zone
  const instant = Date.parse(date + 'T' + time + offset)
  return Number.isFinite(instant) ? beijingTime.format(instant) + fraction : value
}
