import api from '@/shared/lib/api'

// ── Tipos alinhados com o backend (EPIC-03) ──────────────────────────────────

export type ChannelType = 'IN_APP' | 'PUSH' | 'EMAIL' | 'SMS'

export type NotificationStatus =
  | 'SENT'
  | 'DELIVERED'
  | 'CONFIRMED'
  | 'SUPPRESSED'
  | 'FAILED'

/** Esquema NotificationResult — central in-app (últimos 30 dias). */
export interface Notification {
  id: string
  reminderId: string | null
  channelType: ChannelType
  title: string
  status: NotificationStatus
  sentAt: string | null
  confirmedAt: string | null
  confirmedOrigin: string | null
}

export interface NotificationChannel {
  channelType: ChannelType
  endpoint: string
  silenceStart?: string | null  // 'HH:mm'
  silenceEnd?: string | null    // 'HH:mm'
}

export interface UpsertChannelPayload {
  channelType: ChannelType
  endpoint: string
  silenceStart?: string | null
  silenceEnd?: string | null
}

export const notificationsService = {
  /** Central in-app: notificações dos últimos 30 dias, mais recentes primeiro (RF-03.7). */
  async getAll(): Promise<Notification[]> {
    const res = await api.get('/notifications')
    return Array.isArray(res.data) ? res.data : (res.data.content ?? [])
  },

  /** Confirma a leitura de uma notificação, opcionalmente informando a origem (RF-03.4). */
  async confirm(id: string, origin?: string): Promise<void> {
    await api.post(`/notifications/${id}/confirm`, origin ? { origin } : {})
  },

  /** Lista os canais configurados do usuário. */
  async getChannels(): Promise<NotificationChannel[]> {
    const res = await api.get('/notifications/channels')
    return Array.isArray(res.data) ? res.data : (res.data.content ?? [])
  },

  /** Cria/atualiza o canal do tipo informado + janela de silêncio (RF-03.8). */
  async upsertChannel(data: UpsertChannelPayload): Promise<NotificationChannel> {
    const res = await api.put('/notifications/channels', data)
    return res.data
  },
}
