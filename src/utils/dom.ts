export const sleep = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms))

type WaitOptions = {
    timeoutMs?: number
    intervalMs?: number
}

export const waitFor = async <T>(
    fn: () => T | null | undefined,
    options: WaitOptions = {},
): Promise<T | null> => {
    const timeoutMs = options.timeoutMs ?? 8000
    const intervalMs = options.intervalMs ?? 200
    const start = Date.now()

    while (Date.now() - start < timeoutMs) {
        const value = fn()
        if (value) {
            return value
        }
        await sleep(intervalMs)
    }

    return null
}

export const cleanText = (value: string | null | undefined) =>
    value?.replace(/\s+/g, ' ').trim() ?? ''
