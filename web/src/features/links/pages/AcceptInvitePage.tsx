import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Users, UserPlus, LogIn, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react'
import type { AxiosError } from 'axios'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { Button, Spinner } from '@/shared/components/ui'
import { linksService } from '../services/links.service'
import { useAuthStore } from '@/shared/stores/auth.store'
import { useUIStore } from '@/shared/stores/ui.store'

const PENDING_INVITE_KEY = 'ng_pending_invite'

type Phase = 'checking' | 'confirm' | 'accepting' | 'accepted' | 'need-account' | 'wrong-role' | 'error'

export function AcceptInvitePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const addToast = useUIStore((s) => s.addToast)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)

  // Token vem da URL ou de um convite pendente guardado antes do login
  const token = params.get('token') ?? sessionStorage.getItem(PENDING_INVITE_KEY) ?? ''

  const [phase, setPhase] = useState<Phase>('checking')
  const [errorMsg, setErrorMsg] = useState('')

  // Persiste o token para sobreviver ao fluxo registrar → verificar → login
  useEffect(() => {
    if (token) sessionStorage.setItem(PENDING_INVITE_KEY, token)
  }, [token])

  const accept = useCallback(async () => {
    setPhase('accepting')
    try {
      await linksService.acceptInvite(token)
      sessionStorage.removeItem(PENDING_INVITE_KEY)
      setPhase('accepted')
      addToast({ variant: 'success', message: 'Vínculo aceito! Agora você acompanha o Titular.' })
      setTimeout(() => navigate('/agenda'), 1500)
    } catch (e) {
      const status = (e as AxiosError<{ message?: string }>)?.response?.status
      if (status === 404) {
        setErrorMsg('Convite inválido ou expirado. Peça um novo link ao Titular.')
      } else if (status === 409) {
        setErrorMsg('Este convite já foi utilizado ou o vínculo já existe.')
      } else {
        setErrorMsg((e as AxiosError<{ message?: string }>)?.response?.data?.message ?? 'Não foi possível aceitar o convite.')
      }
      setPhase('error')
    }
  }, [token, addToast, navigate])

  useEffect(() => {
    if (!token) { setPhase('error'); setErrorMsg('Link de convite sem token.'); return }
    if (!isAuthenticated) { setPhase('need-account'); return }
    if (user?.role !== 'APOIO') { setPhase('wrong-role'); return }
    setPhase('confirm')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.role, token])

  return (
    <AuthLayout title="Convite de vínculo" subtitle="Você foi convidado para acompanhar alguém no Neuro-Gen">
      <div className="space-y-5 text-center">
        <div className="w-14 h-14 rounded-2xl bg-link/15 border border-link/20 flex items-center justify-center mx-auto">
          <Users size={26} className="text-link" aria-hidden />
        </div>

        {phase === 'confirm' ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Você recebeu um convite para acompanhar um Titular no Neuro-Gen.
              Confirme para aceitar o vínculo.
            </p>
            <Button variant="primary" size="lg" fullWidth onClick={accept} className="bg-link hover:bg-link-dark">
              <UserPlus size={16} /> Aceitar convite
            </Button>
            <Button variant="ghost" size="lg" fullWidth onClick={() => navigate('/dashboard')}>
              Recusar
            </Button>
          </div>
        ) : phase === 'checking' || phase === 'accepting' ? (
          <div className="flex flex-col items-center gap-3 py-4">
            <Spinner />
            <p className="text-sm text-slate-500">
              {phase === 'accepting' ? 'Aceitando o convite…' : 'Verificando o convite…'}
            </p>
          </div>
        ) : phase === 'accepted' ? (
          <div className="flex flex-col items-center gap-3 py-4" role="status">
            <CheckCircle2 size={32} className="text-emerald-400" aria-hidden />
            <p className="text-sm text-slate-300">Vínculo aceito! Redirecionando…</p>
          </div>
        ) : phase === 'need-account' ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Para aceitar, crie uma conta de <strong className="text-slate-200">Apoio</strong> ou entre com uma conta existente.
              O convite será aplicado automaticamente após o acesso.
            </p>
            <div className="space-y-2">
              <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/register')} className="bg-link hover:bg-link-dark">
                <UserPlus size={16} /> Criar conta de Apoio
              </Button>
              <Button variant="ghost" size="lg" fullWidth onClick={() => navigate('/login')}>
                <LogIn size={16} /> Já tenho conta
              </Button>
            </div>
          </div>
        ) : phase === 'wrong-role' ? (
          <div className="space-y-4">
            <ShieldAlert size={28} className="text-amber-400 mx-auto" aria-hidden />
            <p className="text-sm text-slate-400">
              Você está conectado como <strong className="text-slate-200">Titular</strong>. Convites de vínculo só podem ser
              aceitos por uma conta de <strong className="text-slate-200">Apoio</strong>.
            </p>
            <Button variant="ghost" fullWidth onClick={() => navigate('/dashboard')}>Voltar ao início</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <AlertTriangle size={28} className="text-danger mx-auto" aria-hidden />
            <p className="text-sm text-danger">{errorMsg}</p>
            {isAuthenticated && user?.role === 'APOIO' && token && (
              <Button variant="primary" fullWidth onClick={accept} className="bg-link hover:bg-link-dark">
                Tentar novamente
              </Button>
            )}
            <Link to="/dashboard" className="block text-xs text-slate-500 hover:text-slate-300">Ir para o início</Link>
          </div>
        )}
      </div>
    </AuthLayout>
  )
}
