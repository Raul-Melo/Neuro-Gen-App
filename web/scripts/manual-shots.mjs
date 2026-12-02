// Captura de telas reais do Neuro-Gen para o Manual do Usuário.
// Dirige o frontend real e alimenta os endpoints /api/v1/* com dados de amostra.
import { chromium, devices } from 'playwright'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(__dirname, '../../docs/assets/manual')
const BASE = 'http://localhost:3000'

const now = new Date()
const iso = (d) => d.toISOString()
const atHour = (dayOffset, h, m = 0) => {
  const d = new Date(now)
  d.setDate(d.getDate() + dayOffset)
  d.setHours(h, m, 0, 0)
  return d
}
const ymd = (dayOffset = 0) => {
  const d = new Date(now)
  d.setDate(d.getDate() + dayOffset)
  return d.toISOString().slice(0, 10)
}

const USER = {
  id: 'u-titular-001', email: 'ana.souza@email.com', role: 'TITULAR',
  status: 'ACTIVE', emailVerified: true, totpEnabled: false,
  cpf: '123.456.789-09', birthDate: '1996-04-12', name: 'Ana Souza',
}

const TASKS = [
  { id: 't1', title: 'Preparar relatório da terapia', description: 'Reunir anotações do mês', status: 'IN_PROGRESS', priority: 'HIGH', dueDate: ymd(0), completionPercentage: 40,
    subtasks: [{ id: 's1', title: 'Revisar check-ins', done: true }, { id: 's2', title: 'Exportar CSV', done: false }], reminders: [{ id: 'r1', minutesBefore: 30, persistent: false }] },
  { id: 't2', title: 'Comprar medicação', status: 'PENDING', priority: 'URGENT', dueDate: ymd(0), subtasks: [], reminders: [] },
  { id: 't3', title: 'Organizar mesa de estudos', status: 'PENDING', priority: 'MEDIUM', dueDate: ymd(2), subtasks: [], reminders: [] },
  { id: 't4', title: 'Ler capítulo 4', status: 'DONE', priority: 'LOW', dueDate: ymd(-1), completionPercentage: 100, subtasks: [], reminders: [] },
]

const EVENTS = [
  { id: 'e1', title: 'Consulta com neurologista', description: 'Clínica Bem-Estar', type: 'APPOINTMENT', startAt: iso(atHour(0, 14)), endAt: iso(atHour(0, 15)), sharedWithSupport: true, reminders: [{ id: 'er1', minutesBefore: 60, persistent: true }] },
  { id: 'e2', title: 'Pausa para caminhada', type: 'ROUTINE', startAt: iso(atHour(0, 17)), endAt: iso(atHour(0, 17, 30)), reminders: [] },
  { id: 'e3', title: 'Jantar com a família', type: 'PERSONAL', startAt: iso(atHour(1, 20)), endAt: iso(atHour(1, 21, 30)), reminders: [] },
]

const CHECKINS = Array.from({ length: 12 }).map((_, i) => ({
  id: `c${i}`, moodScore: 3 + ((i % 3) === 0 ? 1 : 0), energyLevel: 3 + ((i % 2) === 0 ? 1 : -1),
  moodLevel: 'NEUTRAL', checkInDate: ymd(-i), checkInTime: '09:15:00',
  notes: i === 0 ? 'Dia produtivo, consegui focar bem.' : null,
}))

const TREND = {
  dataPoints: CHECKINS, averageMood: 3.6, averageEnergy: 3.4, periodDays: 30, trend: 'IMPROVING',
  disclaimer: 'Este registro é apenas para autoconhecimento. Não substitui acompanhamento profissional de saúde mental.',
}

const JOURNAL = [
  { id: 'j1', content: 'Hoje tentei a técnica de dividir a tarefa em partes menores e funcionou.', entryDate: ymd(0), createdAt: iso(now), updatedAt: iso(now) },
]

const FOCUS_METRICS = { from: ymd(-30), to: ymd(0), completedSessions: 18, effectiveFocusMinutes: 540, averageSessionMinutes: 30 }
const FOCUS_HISTORY = Array.from({ length: 5 }).map((_, i) => ({
  id: `f${i}`, userId: USER.id, plannedMinutes: 25, breakMinutes: 5, status: 'COMPLETED',
  startedAt: iso(atHour(-i, 10)), endedAt: iso(atHour(-i, 10, 25)), effectiveSeconds: 1500, pauses: [],
}))

const LINKS = [
  { id: 'l1', titularId: USER.id, apoioId: 'apoio-1', status: 'ACTIVE', permissions: ['AGENDA', 'TASKS', 'EMOTIONAL_CHECKIN'], createdAt: iso(atHour(-10, 9)) },
  { id: 'l2', titularId: USER.id, apoioId: null, status: 'PENDING', permissions: [], createdAt: iso(atHour(-1, 9)) },
]

const NOTIFICATIONS = [
  { id: 'n1', reminderId: 'r1', channelType: 'IN_APP', title: 'Lembrete: Consulta com neurologista às 14h', status: 'SENT', sentAt: iso(atHour(0, 13)), confirmedAt: null, confirmedOrigin: null },
  { id: 'n2', reminderId: 'r2', channelType: 'PUSH', title: 'Hora da medicação', status: 'DELIVERED', sentAt: iso(atHour(-1, 8)), confirmedAt: null, confirmedOrigin: null },
  { id: 'n3', reminderId: 'r3', channelType: 'EMAIL', title: 'Tarefa concluída: Ler capítulo 4', status: 'CONFIRMED', sentAt: iso(atHour(-1, 20)), confirmedAt: iso(atHour(-1, 21)), confirmedOrigin: 'APP' },
]

const CHANNELS = [
  { channelType: 'IN_APP', endpoint: 'app', silenceStart: '22:00', silenceEnd: '07:00' },
  { channelType: 'EMAIL', endpoint: 'ana.souza@email.com', silenceStart: null, silenceEnd: null },
]

function json(route, body, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
}

async function mockApi(route) {
  const url = new URL(route.request().url())
  const p = url.pathname.replace(/^.*\/api\/v1/, '')
  const m = route.request().method()
  try {
    if (p === '/users/me') return json(route, USER)
    if (p === '/tasks') return json(route, TASKS)
    if (p === '/events') return json(route, EVENTS)
    if (p === '/emotional/checkins') return json(route, CHECKINS)
    if (p === '/emotional/trend') return json(route, TREND)
    if (p === '/emotional/journal') return json(route, JOURNAL)
    if (p === '/focus/sessions/current') return route.fulfill({ status: 204, body: '' })
    if (p === '/focus/metrics') return json(route, FOCUS_METRICS)
    if (p === '/focus/sessions') return json(route, FOCUS_HISTORY)
    if (p === '/links') return json(route, LINKS)
    if (p === '/notifications') return json(route, NOTIFICATIONS)
    if (p === '/notifications/channels') return json(route, CHANNELS)
    if (m === 'GET') return json(route, [])
    return json(route, {})
  } catch {
    return json(route, {})
  }
}

const seed = {
  state: { user: USER, isAuthenticated: true, hasCompletedOnboarding: true },
  version: 0,
}

async function shoot(page, route, name, { fullPage = false } = {}) {
  await page.goto(BASE + route, { waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(1200)
  await page.screenshot({ path: path.join(OUT, name), fullPage })
  console.log('✓', name)
}

const run = async () => {
  const browser = await chromium.launch()

  // ---- Páginas autenticadas ----
  for (const [tag, vp] of [['web', { width: 1360, height: 900 }], ['mobile', devices['iPhone 13'].viewport]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 })
    await ctx.addInitScript((s) => {
      localStorage.setItem('ng-auth', s.store)
      localStorage.setItem('ng_access_token', 'mock-access-token')
      localStorage.setItem('ng_refresh_token', 'mock-refresh-token')
    }, { store: JSON.stringify(seed) })
    await ctx.route('**/api/v1/**', mockApi)
    const page = await ctx.newPage()

    await shoot(page, '/dashboard', `${tag}-dashboard.png`)
    await shoot(page, '/agenda', `${tag}-agenda.png`)
    await shoot(page, '/focus', `${tag}-focus.png`)
    await shoot(page, '/emotional', `${tag}-emotional.png`)
    await shoot(page, '/vault', `${tag}-vault.png`)
    await shoot(page, '/links', `${tag}-links.png`)
    await shoot(page, '/notifications', `${tag}-notifications.png`)
    await shoot(page, '/settings', `${tag}-settings.png`)
    await ctx.close()
  }

  // ---- Páginas públicas (sem sessão) ----
  const pub = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 })
  await pub.route('**/api/v1/**', mockApi)
  const pp = await pub.newPage()
  await shoot(pp, '/login', 'web-login.png')
  await shoot(pp, '/register', 'web-register.png')
  await shoot(pp, '/forgot-password', 'web-forgot-password.png')
  await pub.close()

  // ---- Onboarding (autenticado, sem onboarding completo) ----
  const onb = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 })
  await onb.addInitScript((s) => {
    localStorage.setItem('ng-auth', s)
    localStorage.setItem('ng_access_token', 'mock-access-token')
  }, JSON.stringify({ state: { user: USER, isAuthenticated: true, hasCompletedOnboarding: false }, version: 0 }))
  await onb.route('**/api/v1/**', mockApi)
  const op = await onb.newPage()
  await shoot(op, '/onboarding', 'web-onboarding.png')
  await onb.close()

  await browser.close()
  console.log('Concluído.')
}

run().catch((e) => { console.error(e); process.exit(1) })
