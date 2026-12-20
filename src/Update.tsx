import { invoke } from '@tauri-apps/api/core'
import { Download, LoaderCircle } from 'lucide-react'
import { useState, useEffect } from 'react'

type Props = { installing: boolean; setInstalling: (busy: boolean) => void }

export function Update({ installing, setInstalling }: Props) {
  const [version, setVersion] = useState('')
  const [available, setAvailable] = useState<string>()
  const [checking, setChecking] = useState(false)
  const [status, setStatus] = useState('Checks GitHub only when you ask. No sign-in required.')
  useEffect(() => {
    invoke<string>('app_version')
      .then(setVersion)
      .catch(() => setStatus('Unable to read this build’s version.'))
  }, [])
  const busy = checking || installing
  async function update() {
    if (busy) return
    setInstalling(!!available)
    setChecking(!available)
    setStatus(available ? 'Downloading and verifying ' + available + '…' : 'Checking GitHub…')
    try {
      const tag = await invoke<string | null>('update', { install: available ?? null })
      if (tag && available) {
        setStatus('Restarting Keymaster…')
        return
      }
      setAvailable(tag ?? undefined)
      setStatus(tag ? tag + ' is available. Installing will restart the app.' : 'You’re up to date.')
    } catch (error) {
      setAvailable(undefined)
      setStatus(String(error))
    }
    setChecking(false)
    setInstalling(false)
  }
  return (
    <section className="updates">
      <div>
        <b>Keymaster {version && 'v' + version}</b>
        <small role="status">{status}</small>
      </div>
      <button
        className={available ? 'primary' : 'outlined'}
        onClick={update}
        disabled={busy || !version}
      >
        {busy ? <LoaderCircle /> : <Download />}
        {installing
          ? 'Installing…'
          : checking
            ? 'Checking…'
            : available
              ? 'Install and restart'
              : 'Update to latest'}
      </button>
    </section>
  )
}
