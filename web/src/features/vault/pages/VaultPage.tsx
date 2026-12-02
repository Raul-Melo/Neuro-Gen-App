import { useState, useEffect, useCallback } from 'react'
import { Lock, Eye, EyeOff, Plus, Key, Globe, FileText, Shield, Search, Trash2, Copy, Check, X, AlertTriangle, CreditCard } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Card, Badge, Input, Spinner } from '@/shared/components/ui'
import { vaultService, type VaultEntry, type VaultEntryType } from '../services/vault.service'
import { encryptPayload, decryptPayload, deriveVerifier } from '../lib/crypto'
import { useUIStore } from '@/shared/stores/ui.store'
import { cn } from '@/shared/lib/cn'
import type { AxiosError } from 'axios'

const entryTypeConfig: Record<VaultEntryType, { icon: React.ElementType; label: string; color: string }> = {
  LOGIN_CREDENTIAL: { icon: Globe,     label: 'Credencial',       color: '#d97706' },
  SECURE_NOTE:      { icon: FileText,  label: 'Nota segura',      color: '#06b6d4' },
  CREDIT_CARD:      { icon: CreditCard, label: 'Cartão',          color: '#8b5cf6' },
  API_KEY:          { icon: Key,       label: 'Chave de API',     color: '#10b981' },
  CUSTOM:           { icon: Shield,    label: 'Outro',            color: '#94a3b8' },
}

function isSessionExpired(err: unknown): boolean {
  // Vault entry endpoints return 403 for expired/invalid session (not 401)
  return (err as AxiosError)?.response?.status === 403
}

// ── Decrypt & display detail ─────────────────────────────────────────────────

function EntryDetail({
  entry,
  masterPassword,
  onClose,
}: {
  entry: VaultEntry
  masterPassword: string
  onClose: () => void
}) {
  const [copiedField, setCopiedField]       = useState<string | null>(null)
  const [fields, setFields]                 = useState<Record<string, string> | null>(null)
  const [decryptErr, setDecryptErr]         = useState('')
  const [loading, setLoading]               = useState(false)
  const [revealedFields, setRevealedFields] = useState<Set<string>>(new Set())
  const cfg = entryTypeConfig[entry.entryType] ?? entryTypeConfig.CUSTOM
  const Icon = cfg.icon

  const toggleReveal = (key: string) =>
    setRevealedFields((prev) => {
      const next = new Set(prev)
      if (next.has(key)) { next.delete(key) } else { next.add(key) }
      return next
    })

  // encryptedPayload already available from list response (per API contract)
  const decrypt = async () => {
    setLoading(true)
    setDecryptErr('')
    try {
      const plaintext = await decryptPayload(entry.encryptedPayload, masterPassword)
      setFields(JSON.parse(plaintext))
    } catch {
      setDecryptErr('Falha ao descriptografar — senha mestra incorreta?')
    } finally {
      setLoading(false)
    }
  }

  const copyField = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopiedField(key)
    setTimeout(() => setCopiedField(null), 2000)
  }

  const isPasswordField = (key: string) =>
    key.toLowerCase().includes('senha') || key.toLowerCase().includes('password')

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes: ${entry.label}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-sm glass-card p-6 animate-slide-up">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${cfg.color}15` }}>
              <Icon size={18} style={{ color: cfg.color }} aria-hidden />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-200">{entry.label}</p>
              <p className="text-xs text-slate-500">{cfg.label}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="text-slate-500 hover:text-slate-200 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        {fields ? (
          <div className="space-y-3">
            {Object.entries(fields).map(([key, value]) => {
              const isPw = isPasswordField(key)
              const revealed = revealedFields.has(key)
              return (
                <div key={key} className="flex items-center gap-2 p-3 rounded-xl bg-glass border border-glass-border">
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">{key}</p>
                    <p className="text-sm text-slate-200 font-mono truncate">
                      {isPw && !revealed ? '••••••••' : value}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {isPw && (
                      <button
                        onClick={() => toggleReveal(key)}
                        aria-label={revealed ? `Ocultar ${key}` : `Revelar ${key}`}
                        className="text-slate-500 hover:text-slate-200 transition-colors min-w-[36px] min-h-[44px] flex items-center justify-center"
                      >
                        {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    )}
                    <button
                      onClick={() => copyField(key, value)}
                      aria-label={`Copiar ${key}`}
                      className="text-slate-500 hover:text-slate-200 transition-colors min-w-[36px] min-h-[44px] flex items-center justify-center"
                    >
                      {copiedField === key
                        ? <Check size={14} className="text-emotional" />
                        : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="text-center space-y-3">
            {decryptErr ? (
              <p className="text-xs text-danger flex items-center justify-center gap-1">
                <AlertTriangle size={12} />{decryptErr}
              </p>
            ) : (
              <p className="text-xs text-slate-500">Clique para buscar e descriptografar localmente</p>
            )}
            <Button
              variant="primary"
              size="sm"
              loading={loading}
              onClick={decrypt}
              className="bg-vault hover:bg-vault-dark"
            >
              {!loading && <Eye size={14} />} Ver dados
            </Button>
          </div>
        )}

        <p className="text-[10px] text-slate-600 italic mt-4 text-center">
          Dados descriptografados apenas nesta sessão
        </p>
      </div>
    </div>
  )
}

// ── Create entry modal ───────────────────────────────────────────────────────

function CreateEntryModal({
  vaultSessionToken,
  masterPassword,
  onClose,
  onCreated,
  onSessionExpired,
}: {
  vaultSessionToken: string
  masterPassword: string
  onClose: () => void
  onCreated: () => void
  onSessionExpired: () => void
}) {
  const [label, setLabel]         = useState('')
  const [entryType, setEntryType] = useState<VaultEntryType>('LOGIN_CREDENTIAL')
  const [fields, setFields]       = useState([{ key: '', value: '' }])
  const [saving, setSaving]       = useState(false)
  const [err, setErr]             = useState('')
  const addToast = useUIStore((s) => s.addToast)

  const addField    = () => setFields((f) => [...f, { key: '', value: '' }])
  const removeField = (i: number) => setFields((f) => f.filter((_, idx) => idx !== i))
  const updateField = (i: number, k: 'key' | 'value', v: string) =>
    setFields((f) => f.map((x, idx) => idx === i ? { ...x, [k]: v } : x))

  const save = async () => {
    if (!label.trim()) { setErr('Informe o nome da entrada'); return }
    const filled = fields.filter((f) => f.key.trim())
    if (filled.length === 0) { setErr('Adicione pelo menos um campo'); return }
    setSaving(true); setErr('')
    try {
      const payload: Record<string, string> = {}
      filled.forEach((f) => { payload[f.key.trim()] = f.value })
      const encrypted = await encryptPayload(JSON.stringify(payload), masterPassword)
      await vaultService.createEntry(vaultSessionToken, {
        label: label.trim(),
        encryptedPayload: encrypted,
        entryType,
      })
      addToast({ variant: 'success', message: 'Entrada criada no cofre!' })
      onCreated()
      onClose()
    } catch (e) {
      if (isSessionExpired(e)) { onSessionExpired(); return }
      setErr('Erro ao criar entrada. Verifique sua sessão do cofre.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Nova entrada no cofre"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-sm glass-card p-6 animate-slide-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-slate-100 font-display">Nova entrada</h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="text-slate-500 hover:text-slate-200 min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label-muted block mb-1" htmlFor="entry-label">Nome da entrada *</label>
            <input
              id="entry-label"
              autoFocus
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex: Banco do Brasil, Gmail..."
              className="w-full h-10 rounded-xl bg-glass border border-glass-border px-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-vault/50 transition-all"
            />
          </div>

          <div>
            <label className="label-muted block mb-1" htmlFor="entry-type">Tipo</label>
            <select
              id="entry-type"
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as VaultEntryType)}
              className="w-full h-10 rounded-xl bg-glass border border-glass-border px-3 text-sm text-slate-200 focus:outline-none focus:border-vault/50 transition-all"
            >
              {Object.entries(entryTypeConfig).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label-muted">Campos *</label>
              <button
                onClick={addField}
                className="text-xs text-vault hover:text-vault-dark transition-colors flex items-center gap-1 min-h-[44px]"
              >
                <Plus size={12} /> Campo
              </button>
            </div>
            <div className="space-y-2">
              {fields.map((f, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    value={f.key}
                    onChange={(e) => updateField(i, 'key', e.target.value)}
                    placeholder="Campo (ex: Usuário)"
                    className="w-2/5 h-9 rounded-lg bg-glass border border-glass-border px-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-vault/50"
                  />
                  <input
                    value={f.value}
                    onChange={(e) => updateField(i, 'value', e.target.value)}
                    placeholder="Valor"
                    type={f.key.toLowerCase().includes('senha') || f.key.toLowerCase().includes('password') ? 'password' : 'text'}
                    className="flex-1 h-9 rounded-lg bg-glass border border-glass-border px-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-vault/50"
                  />
                  {fields.length > 1 && (
                    <button
                      onClick={() => removeField(i)}
                      aria-label="Remover campo"
                      className="text-slate-600 hover:text-danger transition-colors min-w-[36px] flex items-center justify-center"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {err && (
            <p className="text-xs text-danger flex items-center gap-1">
              <AlertTriangle size={12} />{err}
            </p>
          )}

          <div className="flex gap-2">
            <Button variant="ghost" fullWidth onClick={onClose}>Cancelar</Button>
            <Button variant="primary" fullWidth loading={saving} onClick={save} className="bg-vault hover:bg-vault-dark">
              Salvar
            </Button>
          </div>

          <p className="text-[10px] text-slate-600 italic text-center">
            Dados cifrados localmente com AES-256-GCM antes de enviar
          </p>
        </div>
      </div>
    </div>
  )
}

// ── Recover modal (esqueci a senha) ─────────────────────────────────────────

function VaultRecoverModal({
  onClose,
  onRecovered,
}: {
  onClose: () => void
  onRecovered: () => void
}) {
  const [recoveryKey, setRecoveryKey]           = useState('')
  const [newPassword, setNewPassword]           = useState('')
  const [confirmPassword, setConfirmPassword]   = useState('')
  const [showPw, setShowPw]                     = useState(false)
  const [saving, setSaving]                     = useState(false)
  const [err, setErr]                           = useState('')

  const recover = async () => {
    if (!recoveryKey.trim())          { setErr('Informe a chave de recuperação'); return }
    if (newPassword.length < 8)       { setErr('Nova senha precisa ter pelo menos 8 caracteres'); return }
    if (newPassword !== confirmPassword) { setErr('As senhas não coincidem'); return }
    setSaving(true); setErr('')
    try {
      // Gera novo salt e persiste para uso no próximo unlock
      const salt = crypto.getRandomValues(new Uint8Array(16))
      localStorage.setItem('ng_vault_salt', btoa(String.fromCharCode(...salt)))
      const newMasterPasswordHash = await deriveVerifier(newPassword, salt)
      await vaultService.recover({ recoveryKey: recoveryKey.trim(), newMasterPasswordHash })
      onRecovered()
    } catch (e: unknown) {
      const status = (e as AxiosError<{ message?: string }>)?.response?.status
      const msg    = (e as AxiosError<{ message?: string }>)?.response?.data?.message
      if (status === 403) {
        setErr('Chave de recuperação incorreta.')
      } else if (status === 422) {
        setErr('Cofre não configurado.')
      } else {
        setErr(msg ?? 'Erro ao redefinir senha. Tente novamente.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm glass-card p-6 animate-slide-up">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-vault-muted flex items-center justify-center">
            <Key size={18} className="text-vault" aria-hidden />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 font-display">Recuperar Cofre</h2>
            <p className="text-xs text-slate-500">Use a chave de recuperação para redefinir a senha</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label-muted block mb-1" htmlFor="recovery-key">Chave de recuperação</label>
            <input
              id="recovery-key"
              autoFocus
              value={recoveryKey}
              onChange={(e) => setRecoveryKey(e.target.value)}
              placeholder="AAAA-BBBB-CCCC-DDDD-EEEE-FFFF"
              className="w-full h-10 rounded-xl bg-glass border border-glass-border px-3 text-sm font-mono text-vault placeholder:text-slate-600 focus:outline-none focus:border-vault/50 transition-all"
            />
          </div>

          <Input
            label="Nova senha mestra"
            type={showPw ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            rightElement={
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Ocultar' : 'Mostrar'} className="text-slate-500 hover:text-slate-300 transition-colors">
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            }
          />
          <Input
            label="Confirmar nova senha"
            type={showPw ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && recover()}
            placeholder="Repita a senha"
          />

          <p className="text-xs text-amber-500/80 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
            ⚠️ Após a recuperação, as entradas existentes não poderão ser descriptografadas com a nova senha (zero-knowledge). Você precisará recriá-las.
          </p>

          {err && <p className="text-xs text-danger flex items-center gap-1"><AlertTriangle size={12} />{err}</p>}

          <div className="flex gap-2">
            <Button variant="ghost" fullWidth onClick={onClose}>Cancelar</Button>
            <Button variant="primary" fullWidth loading={saving} onClick={recover} className="bg-vault hover:bg-vault-dark">
              Redefinir senha
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Setup modal (primeira vez) ───────────────────────────────────────────────

function VaultSetupModal({
  onClose,
  onSetup,
}: {
  onClose: () => void
  onSetup: (recoveryKey: string) => void
}) {
  const [masterPassword, setMasterPassword] = useState('')
  const [confirm, setConfirm]               = useState('')
  const [showPw, setShowPw]                 = useState(false)
  const [saving, setSaving]                 = useState(false)
  const [err, setErr]                       = useState('')
  const addToast = useUIStore((s) => s.addToast)

  const strengthScore = (() => {
    let score = 0
    if (masterPassword.length >= 8)  score++
    if (masterPassword.length >= 12) score++
    if (/[A-Z]/.test(masterPassword)) score++
    if (/[0-9]/.test(masterPassword)) score++
    if (/[^A-Za-z0-9]/.test(masterPassword)) score++
    return score
  })()
  const strengthLabel = ['', 'Fraca', 'Razoável', 'Boa', 'Forte', 'Muito forte'][strengthScore]
  const strengthColor = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'][strengthScore]

  const setup = async () => {
    if (masterPassword.length < 8) { setErr('Senha mestra precisa ter pelo menos 8 caracteres'); return }
    if (masterPassword !== confirm)  { setErr('As senhas não coincidem'); return }
    setSaving(true); setErr('')
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16))
      localStorage.setItem('ng_vault_salt', btoa(String.fromCharCode(...salt)))
      const masterPasswordHash = await deriveVerifier(masterPassword, salt)
      const result = await vaultService.setup({ argon2Params: 'm=65536,t=3,p=4', masterPasswordHash })
      addToast({ variant: 'success', message: 'Cofre configurado!' })
      onSetup(result.recoveryKey)
    } catch (e: unknown) {
      const axErr = e as AxiosError<{ message?: string; code?: string }>
      const status  = axErr?.response?.status
      const message = axErr?.response?.data?.message
      if (status === 409) {
        setErr('Cofre já configurado. Use a opção de recuperação para redefinir a senha.')
      } else if (status === 400 && message) {
        setErr(message)
      } else if (status === 401 || status === 403) {
        setErr('Não autorizado. Faça login novamente.')
      } else if (message) {
        setErr(message)
      } else {
        setErr('Erro ao configurar cofre. Tente novamente.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm glass-card p-6 animate-slide-up">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-vault-muted flex items-center justify-center">
            <Shield size={18} className="text-vault" aria-hidden />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 font-display">Configurar Cofre</h2>
            <p className="text-xs text-slate-500">Primeira vez — crie sua senha mestra</p>
          </div>
        </div>

        <div className="space-y-4">
          <Input
            label="Senha mestra"
            type={showPw ? 'text' : 'password'}
            value={masterPassword}
            onChange={(e) => setMasterPassword(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            rightElement={
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Ocultar' : 'Mostrar'}
                className="text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            }
          />

          {masterPassword.length > 0 && (
            <div className="space-y-1">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-1 flex-1 rounded-full transition-all duration-300"
                    style={{ background: i <= strengthScore ? strengthColor : '#1e293b' }}
                  />
                ))}
              </div>
              {strengthLabel && (
                <p className="text-[10px]" style={{ color: strengthColor }}>{strengthLabel}</p>
              )}
            </div>
          )}

          <Input
            label="Confirmar senha mestra"
            type={showPw ? 'text' : 'password'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setup()}
            placeholder="Repita a senha"
          />

          <p className="text-xs text-amber-500/80 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
            ⚠️ Anote a chave de recuperação que será exibida. Sem ela, não é possível recuperar seus dados se esquecer a senha.
          </p>

          {err && <p className="text-xs text-danger">{err}</p>}

          <div className="flex gap-2">
            <Button variant="ghost" fullWidth onClick={onClose}>Cancelar</Button>
            <Button variant="primary" fullWidth loading={saving} onClick={setup} className="bg-vault hover:bg-vault-dark">
              Configurar
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Recovery key modal ───────────────────────────────────────────────────────

function RecoveryKeyModal({ recoveryKey, onClose }: { recoveryKey: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(recoveryKey)
    setCopied(true)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm glass-card p-6 animate-slide-up">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle size={18} className="text-amber-400" />
          <h2 className="font-semibold text-slate-100">Guarde sua chave de recuperação</h2>
        </div>
        <p className="text-xs text-slate-400 mb-3">
          Esta chave é exibida uma única vez. Sem ela, você não consegue recuperar os dados se esquecer a senha mestra.
        </p>
        <div className="bg-glass border border-vault/30 rounded-xl p-4 font-mono text-sm text-vault text-center tracking-widest mb-4 select-all">
          {recoveryKey}
        </div>
        {copied ? (
          <Button
            variant="primary"
            fullWidth
            onClick={onClose}
            className="bg-vault hover:bg-vault-dark"
          >
            <Check size={14} /> Copiado — Fechar
          </Button>
        ) : (
          <div className="space-y-2">
            <Button variant="primary" fullWidth onClick={copy} className="bg-vault hover:bg-vault-dark">
              <Copy size={14} /> Copiar chave
            </Button>
            <Button variant="ghost" fullWidth onClick={onClose} className="text-slate-500 text-xs">
              Já anotei, fechar
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main page ────────────────────────────────────────────────────────────────

export function VaultPage() {
  const [vaultSessionToken, setVaultSessionToken] = useState<string | null>(null)
  const [masterPassword, setMasterPassword]       = useState('')
  const [showPassword, setShowPassword]           = useState(false)
  const [unlocking, setUnlocking]                 = useState(false)
  const [error, setError]                         = useState('')
  const [search, setSearch]                       = useState('')
  const [selectedEntry, setSelectedEntry]         = useState<VaultEntry | null>(null)
  const [showCreate, setShowCreate]               = useState(false)
  const [showSetup, setShowSetup]                 = useState(false)
  const [showRecover, setShowRecover]             = useState(false)
  const [recoveryKey, setRecoveryKey]             = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete]         = useState<string | null>(null)
  const qc = useQueryClient()
  const addToast = useUIStore((s) => s.addToast)

  const unlocked = !!vaultSessionToken

  const handleSessionExpired = useCallback(() => {
    setVaultSessionToken(null)
    setMasterPassword('')
    setSelectedEntry(null)
    setShowCreate(false)
    qc.removeQueries({ queryKey: ['vault-entries'] })
    addToast({ variant: 'error', message: 'Sessão do cofre expirada. Desbloqueie novamente.' })
  }, [qc, addToast])

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['vault-entries'],
    queryFn:  () => vaultService.getEntries(vaultSessionToken!),
    enabled:  unlocked,
    retry: (failureCount, err) => {
      if (isSessionExpired(err)) return false
      return failureCount < 2
    },
  })

  // Auto-lock on session expiry detected via query error
  useEffect(() => {
    if (!unlocked) return
    // getEntries failure with 401/403 triggers session expiry
  }, [unlocked])

  const deleteMutation = useMutation({
    mutationFn: (id: string) => vaultService.deleteEntry(vaultSessionToken!, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vault-entries'] })
      addToast({ variant: 'success', message: 'Entrada excluída' })
      setConfirmDelete(null)
    },
    onError: (err) => {
      if (isSessionExpired(err)) { handleSessionExpired(); return }
      addToast({ variant: 'error', message: 'Erro ao excluir entrada' })
      setConfirmDelete(null)
    },
  })

  const handleUnlock = async () => {
    if (!masterPassword) { setError('Insira a senha mestra'); return }
    setUnlocking(true); setError('')
    try {
      const storedSalt = localStorage.getItem('ng_vault_salt')
      if (!storedSalt) {
        setError('Cofre não configurado neste dispositivo. Configure primeiro.')
        setShowSetup(true)
        return
      }
      const salt = Uint8Array.from(atob(storedSalt), (c) => c.charCodeAt(0))
      const masterPasswordHash = await deriveVerifier(masterPassword, salt)
      const result = await vaultService.open(masterPasswordHash)
      setVaultSessionToken(result.vaultSessionToken)
    } catch (e: unknown) {
      const status = (e as AxiosError)?.response?.status
      if (status === 422) {
        setError('Cofre não configurado. Configure primeiro.')
        setShowSetup(true)
      } else if (status === 401) {
        setError('Senha mestra incorreta.')
      } else {
        const msg = (e as AxiosError<{ message?: string }>)?.response?.data?.message
        setError(msg ?? 'Erro ao desbloquear cofre. Tente novamente.')
      }
    } finally {
      setUnlocking(false)
    }
  }

  const handleLock = async () => {
    if (vaultSessionToken) {
      try { await vaultService.lock(vaultSessionToken) } catch { /* já expirou */ }
    }
    setVaultSessionToken(null)
    setMasterPassword('')
    qc.removeQueries({ queryKey: ['vault-entries'] })
  }

  // ── Locked view ─────────────────────────────────────────────────────────────
  if (!unlocked) {
    return (
      <div className="page-container animate-fade-in">
        <div className="max-w-sm mx-auto">
          <Card className="p-8 text-center" accentColor="#d97706">
            <div className="w-16 h-16 rounded-2xl bg-vault-muted border border-vault/20 flex items-center justify-center mx-auto mb-5">
              <Lock size={28} className="text-vault" aria-hidden />
            </div>
            <h1 className="font-display font-semibold text-slate-100 text-xl mb-1">Cofre de Senhas</h1>
            <p className="text-sm text-slate-500 mb-6">
              Protegido por criptografia zero-knowledge. Apenas você tem acesso.
            </p>
            <div className="text-left space-y-4">
              <Input
                label="Senha mestra"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={masterPassword}
                onChange={(e) => setMasterPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
                error={error}
                leftIcon={<Key size={15} />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                }
                autoComplete="current-password"
              />
              <Button
                variant="primary"
                fullWidth
                size="lg"
                loading={unlocking}
                onClick={handleUnlock}
                className="bg-vault hover:bg-vault-dark"
              >
                <Lock size={16} /> Desbloquear
              </Button>
              <Button
                variant="ghost"
                fullWidth
                size="sm"
                onClick={() => setShowSetup(true)}
                className="text-slate-500 text-xs"
              >
                Configurar cofre pela primeira vez
              </Button>
              <Button
                variant="ghost"
                fullWidth
                size="sm"
                onClick={() => setShowRecover(true)}
                className="text-slate-600 text-xs"
              >
                Esqueci a senha mestra (usar chave de recuperação)
              </Button>
            </div>
            <p className="text-xs text-slate-600 mt-5 italic">
              Chave derivada localmente. Nunca enviada ao servidor.
            </p>
          </Card>

          <div className="flex items-center justify-center gap-2 mt-4">
            <Shield size={12} className="text-slate-600" aria-hidden />
            <p className="text-xs text-slate-600">AES-256-GCM · PBKDF2 · Zero-knowledge</p>
          </div>
        </div>

        {showSetup && (
          <VaultSetupModal
            onClose={() => setShowSetup(false)}
            onSetup={(key) => { setShowSetup(false); setRecoveryKey(key) }}
          />
        )}

        {showRecover && (
          <VaultRecoverModal
            onClose={() => setShowRecover(false)}
            onRecovered={() => { setShowRecover(false); addToast({ variant: 'success', message: 'Senha mestra redefinida. Faça o desbloqueio.' }) }}
          />
        )}

        {recoveryKey && (
          <RecoveryKeyModal
            recoveryKey={recoveryKey}
            onClose={() => setRecoveryKey(null)}
          />
        )}
      </div>
    )
  }

  // ── Unlocked view ───────────────────────────────────────────────────────────
  const filtered = entries.filter((e) =>
    !search || e.label.toLowerCase().includes(search.toLowerCase()),
  )

  const grouped: Record<string, VaultEntry[]> = {}
  filtered.forEach((e) => {
    const type = e.entryType ?? 'CUSTOM'
    if (!grouped[type]) grouped[type] = []
    grouped[type].push(e)
  })

  return (
    <div className="page-container space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="section-header text-xl">Cofre</h1>
            <Badge variant="vault" dot>Desbloqueado</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">{entries.length} {entries.length === 1 ? 'entrada' : 'entradas'}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLock}
            aria-label="Bloquear cofre"
            className="text-slate-500"
          >
            <Lock size={15} />
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus size={14} />}
            onClick={() => setShowCreate(true)}
            className="bg-vault hover:bg-vault-dark"
          >
            Nova entrada
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" aria-hidden />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar entradas..."
          aria-label="Buscar entradas do cofre"
          className="w-full h-10 pl-9 pr-4 rounded-xl bg-glass border border-glass-border text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-vault/50 transition-all"
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-12 text-center text-slate-500">
          <Key size={28} className="mx-auto mb-3 opacity-30" aria-hidden />
          <p className="text-sm">{search ? 'Nenhuma entrada encontrada' : 'Nenhuma senha salva'}</p>
          {!search && (
            <Button variant="ghost" size="sm" className="mt-3 text-vault" onClick={() => setShowCreate(true)}>
              <Plus size={12} /> Criar primeira entrada
            </Button>
          )}
        </div>
      ) : (
        Object.entries(grouped).map(([type, items]) => {
          const cfg = entryTypeConfig[type as VaultEntryType] ?? entryTypeConfig.CUSTOM
          const Icon = cfg.icon
          return (
            <div key={type}>
              <h2 className="label-muted mb-2 flex items-center gap-1.5">
                <Icon size={12} style={{ color: cfg.color }} aria-hidden />
                {cfg.label} ({items.length})
              </h2>
              <ul className="space-y-2" role="list">
                {items.map((entry) => (
                  <li key={entry.id}>
                    <div className="glass-card-hover p-4 flex items-center gap-4">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: `${cfg.color}15` }}
                      >
                        <Icon size={18} style={{ color: cfg.color }} aria-hidden />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-200">{entry.label}</p>
                        <p className="text-xs text-slate-500 truncate">{cfg.label}</p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedEntry(entry)}
                          aria-label={`Ver detalhes de ${entry.label}`}
                          className="text-slate-500 hover:text-slate-200 w-8 h-8 p-0"
                        >
                          <Eye size={14} />
                        </Button>

                        {confirmDelete === entry.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => deleteMutation.mutate(entry.id)}
                              aria-label="Confirmar exclusão"
                              className={cn(
                                'text-danger hover:text-red-400 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center',
                                deleteMutation.isPending && 'opacity-50 pointer-events-none',
                              )}
                            >
                              {deleteMutation.isPending ? <Spinner /> : <Check size={14} />}
                            </button>
                            <button
                              onClick={() => setConfirmDelete(null)}
                              aria-label="Cancelar exclusão"
                              className="text-slate-500 hover:text-slate-200 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDelete(entry.id)}
                            aria-label={`Excluir ${entry.label}`}
                            className="text-slate-700 hover:text-danger w-8 h-8 p-0"
                          >
                            <Trash2 size={14} />
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        })
      )}

      {/* Security footer */}
      <div className="flex items-center justify-center gap-2 pt-2">
        <Shield size={11} className="text-slate-700" aria-hidden />
        <p className="text-xs text-slate-700">AES-256-GCM · PBKDF2 · Zero-knowledge</p>
      </div>

      {selectedEntry && (
        <EntryDetail
          entry={selectedEntry}
          masterPassword={masterPassword}
          onClose={() => setSelectedEntry(null)}
        />
      )}

      {showCreate && (
        <CreateEntryModal
          vaultSessionToken={vaultSessionToken}
          masterPassword={masterPassword}
          onClose={() => setShowCreate(false)}
          onCreated={() => qc.invalidateQueries({ queryKey: ['vault-entries'] })}
          onSessionExpired={handleSessionExpired}
        />
      )}
    </div>
  )
}
