import { Client } from '@notionhq/client'

export type NotionStatus = '🔲 To Do' | '⚡ In Progress' | '🚧 Blocked' | '✅ Done'
export type NotionPriority = '🔴 High' | '🟡 Medium' | '🟢 Low'

export interface Task {
  id: string
  name: string
  status: NotionStatus
  priority: NotionPriority | null
  category: string | null
  blocker: string | null
  timeSpentMinutes: number
}

const TIME_FIELD = 'Time Spent (min)'
const STATUS_FIELD = 'Status'
const PRIORITY_FIELD = 'Priority'
const CATEGORY_FIELD = 'Category'
const BLOCKER_FIELD = 'Blocker'

let client: Client | null = null

export function configureNotion(apiKey: string) {
  client = new Client({ auth: apiKey })
}

function requireClient(): Client {
  if (!client) throw new Error('Notion client not configured. Set API key first.')
  return client
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err: any) {
    const status = err?.status ?? err?.code
    if (status === 429 || status === 'rate_limited' || status >= 500) {
      await new Promise((r) => setTimeout(r, 500))
      return await fn()
    }
    throw err
  }
}

function readTitle(prop: any): string {
  if (!prop) return ''
  if (prop.type === 'title') return prop.title.map((t: any) => t.plain_text).join('')
  return ''
}

function readSelect(prop: any): string | null {
  if (!prop) return null
  if (prop.type === 'select') return prop.select?.name ?? null
  if (prop.type === 'status') return prop.status?.name ?? null
  return null
}

function readRichText(prop: any): string | null {
  if (!prop) return null
  if (prop.type === 'rich_text') {
    const text = prop.rich_text.map((t: any) => t.plain_text).join('').trim()
    return text.length > 0 ? text : null
  }
  return null
}

function readNumber(prop: any): number {
  if (!prop) return 0
  if (prop.type === 'number') return prop.number ?? 0
  return 0
}

function findTitleKey(properties: Record<string, any>): string | null {
  for (const [key, value] of Object.entries(properties)) {
    if ((value as any)?.type === 'title') return key
  }
  return null
}

function mapPage(page: any): Task {
  const props = page.properties ?? {}
  // Side-effect: opportunistically learn the Status property type on every
  // page we map, so the first updateStatus skips the extra retrieve.
  captureStatusPropertyType(props)
  const titleKey = findTitleKey(props) ?? 'Name'
  const status = (readSelect(props[STATUS_FIELD]) as NotionStatus) ?? '🔲 To Do'
  const priority = readSelect(props[PRIORITY_FIELD]) as NotionPriority | null

  return {
    id: page.id,
    name: readTitle(props[titleKey]) || '(Untitled)',
    status,
    priority,
    category: readSelect(props[CATEGORY_FIELD]),
    blocker: readRichText(props[BLOCKER_FIELD]),
    timeSpentMinutes: readNumber(props[TIME_FIELD]),
  }
}

export async function getTasks(databaseId: string): Promise<Task[]> {
  const c = requireClient()
  const results: any[] = []
  let cursor: string | undefined = undefined

  do {
    const response: any = await withRetry(() =>
      c.databases.query({
        database_id: databaseId,
        start_cursor: cursor,
        page_size: 100,
      }),
    )
    results.push(...response.results)
    cursor = response.has_more ? response.next_cursor : undefined
  } while (cursor)

  return results.map(mapPage)
}

// Detected once per process lifetime — the property type doesn't change at runtime.
let cachedStatusPropertyType: 'select' | 'status' | null = null

function captureStatusPropertyType(props: Record<string, any> | undefined) {
  if (cachedStatusPropertyType) return
  const prop = props?.[STATUS_FIELD]
  if (prop?.type === 'status' || prop?.type === 'select') {
    cachedStatusPropertyType = prop.type
  }
}

async function detectStatusPropertyType(pageId: string): Promise<'select' | 'status'> {
  if (cachedStatusPropertyType) return cachedStatusPropertyType
  const c = requireClient()
  const page: any = await withRetry(() => c.pages.retrieve({ page_id: pageId }))
  captureStatusPropertyType(page.properties)
  return cachedStatusPropertyType ?? 'select'
}

export function resetNotionCache() {
  cachedStatusPropertyType = null
}

export async function addTime(taskId: string, addMinutes: number): Promise<Task> {
  const c = requireClient()
  const page: any = await withRetry(() => c.pages.retrieve({ page_id: taskId }))
  const current = readNumber(page.properties?.[TIME_FIELD])
  const next = Math.round((current + addMinutes) * 100) / 100

  const updated: any = await withRetry(() =>
    c.pages.update({
      page_id: taskId,
      properties: {
        [TIME_FIELD]: { number: next },
      },
    }),
  )

  return mapPage(updated)
}

export async function updateStatus(taskId: string, status: NotionStatus): Promise<Task> {
  const c = requireClient()
  const propType = await detectStatusPropertyType(taskId)

  const properties =
    propType === 'status'
      ? { [STATUS_FIELD]: { status: { name: status } } }
      : { [STATUS_FIELD]: { select: { name: status } } }

  const updated: any = await withRetry(() =>
    c.pages.update({
      page_id: taskId,
      properties,
    }),
  )

  return mapPage(updated)
}

export async function testConnection(databaseId: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const c = requireClient()
    const response: any = await c.databases.query({
      database_id: databaseId,
      page_size: 1,
    })
    return { ok: true, count: response.results.length }
  } catch (err: any) {
    return { ok: false, error: err?.message ?? String(err) }
  }
}
