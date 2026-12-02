import { Bell, BellOff, CheckCheck, Smartphone, Mail, MessageSquare, Check } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Spinner } from '@/shared/components/ui'
import {
  notificationsService,
  type Notification,
  type ChannelType,
} from '../services/notifications.service'
import { useUIStore } from '@/shared/stores/ui.store'
import { cn } from '@/shared/lib/cn'

const channelConfig: Record<ChannelType, { icon: React.ElementType; color: string; label: string }> = {
  IN_APP: { icon: Bell,          color: '#6366f1', label: 'No app' },
  PUSH:   { icon: Smartphone,    color: '#a855f7', label: 'Push' },
  EMAIL:  { icon: Mail,          color: '#0891b2', label: 'E-mail' },
  SMS:    { icon: MessageSquare, color: '#f59e0b', label: 'SMS' },
}

const statusLabel: Record<Notification['status'], string> = {
  SENT:       'Enviada',
  DELIVERED:  'Entregue',
  CONFIRMED:  'Confirmada',
  SUPPRESSED: 'Silenciada',
  FAILED:     'Falhou',
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'agora'
  if (mins < 60) return `${mins} min atrás`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h atrás`
  return `${Math.floor(hrs / 24)}d atrás`
}

export function NotificationsPage() {
  const qc = useQueryClient()
  const addToast = useUIStore((s) => s.addToast)

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn:  () => notificationsService.getAll(),
    refetchInterval: 30_000,
  })

  const confirmMutation = useMutation({
    mutationFn: (id: string) => notificationsService.confirm(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const confirmAllMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => notificationsService.confirm(id)))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      addToast({ variant: 'success', message: 'Notificações confirmadas' })
    },
  })

  const notifications = data ?? []
  const pending = notifications.filter((n) => n.status !== 'CONFIRMED' && n.status !== 'SUPPRESSED')
  const unread = pending.length

  return (
    <div className="page-container space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="section-header text-xl flex items-center gap-2">
            <Bell size={18} className="text-brand-light" aria-hidden />
            Notificações
            {unread > 0 && (
              <span className="text-xs bg-danger text-white px-2 py-0.5 rounded-full font-medium">
                {unread}
              </span>
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">Lembretes e alertas dos últimos 30 dias</p>
        </div>

        {unread > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => confirmAllMutation.mutate(pending.map((n) => n.id))}
            loading={confirmAllMutation.isPending}
            aria-label="Confirmar todas as notificações"
            className="text-slate-500 flex-shrink-0"
          >
            <CheckCheck size={15} /> Confirmar todas
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : notifications.length === 0 ? (
        <div className="glass-card p-16 text-center text-slate-500">
          <BellOff size={28} className="mx-auto mb-3 opacity-30" aria-hidden />
          <p className="text-sm">Nenhuma notificação</p>
        </div>
      ) : (
        <ul className="space-y-2" role="list">
          {notifications.map((n) => {
            const cfg  = channelConfig[n.channelType] ?? channelConfig.IN_APP
            const Icon = cfg.icon
            const confirmed = n.status === 'CONFIRMED'
            return (
              <li key={n.id}>
                <button
                  className={cn(
                    'w-full text-left flex items-start gap-4 p-4 rounded-xl border transition-all duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    confirmed
                      ? 'border-glass-border bg-glass opacity-70'
                      : 'border-glass-border bg-glass-hover hover:brightness-105',
                  )}
                  onClick={() => !confirmed && confirmMutation.mutate(n.id)}
                  disabled={confirmed}
                  aria-label={confirmed ? n.title : `${n.title} — confirmar leitura`}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ background: `${cfg.color}18` }}
                  >
                    <Icon size={16} style={{ color: cfg.color }} aria-hidden />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('text-sm font-medium truncate', confirmed ? 'text-slate-500' : 'text-slate-200')}>
                        {n.title}
                      </p>
                      {confirmed ? (
                        <Check size={14} className="text-emerald-400 flex-shrink-0 mt-0.5" aria-label="Confirmada" />
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-brand flex-shrink-0 mt-1.5" aria-label="Não confirmada" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {cfg.label} · {statusLabel[n.status]}
                    </p>
                    <p className="text-[10px] text-slate-600 mt-1">{timeAgo(n.sentAt)}</p>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
