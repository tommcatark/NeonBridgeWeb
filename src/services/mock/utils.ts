export function mockDelay(min = 220, max = 620) {
  const duration = Math.floor(Math.random() * (max - min + 1)) + min
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, duration)
  })
}

export function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}
