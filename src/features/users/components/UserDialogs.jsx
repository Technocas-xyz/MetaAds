import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X, Copy, Check, KeyRound } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../../components/ui/Button'

function Shell({ open, onOpenChange, title, description, icon: Icon, children }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-card border border-border-default bg-white shadow-xl outline-none">
          <div className="flex items-start gap-3 border-b border-border-default px-6 py-4">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50">
                <Icon size={20} className="text-primary-600" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-base font-bold text-text-primary">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-0.5 text-[13px] text-text-secondary">{description}</Dialog.Description>}
            </div>
            <Dialog.Close aria-label="Close" className="rounded-md p-1 text-text-tertiary hover:bg-slate-100 hover:text-text-primary">
              <X size={18} aria-hidden="true" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Shows a one-time temporary password (after invite or reset). */
export function PasswordDialog({ result, reset = false, onClose }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await window.navigator.clipboard.writeText(result.temporary_password)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Copy failed. Select the password and copy it manually.')
    }
  }
  return (
    <Shell
      open={!!result}
      onOpenChange={(v) => { if (!v) { setCopied(false); onClose() } }}
      icon={KeyRound}
      title={reset ? 'Password reset' : 'User created'}
      description={result ? `${result.user.name} · ${result.user.email}` : ''}
    >
      {result && (
        <div className="space-y-4 px-6 py-5">
          <p className="text-sm text-text-secondary">
            Give them this temporary password so they can sign in. It won&apos;t be shown again.
          </p>
          <div className="flex items-center gap-2 rounded-lg border border-border-default bg-slate-50 px-3 py-2.5">
            <code className="flex-1 select-all font-mono text-base tracking-wide text-text-primary">{result.temporary_password}</code>
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-primary-600 hover:bg-primary-50"
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="flex justify-end">
            <Dialog.Close asChild><Button>Done</Button></Dialog.Close>
          </div>
        </div>
      )}
    </Shell>
  )
}
