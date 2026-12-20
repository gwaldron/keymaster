// @vitest-environment jsdom
import { useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Update } from './Update'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
function Settings() {
  const [busy, setBusy] = useState(false)
  return <Update installing={busy} setInstalling={setBusy} />
}
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('reads only the local version until asked and installs only the confirmed tag', async () => {
  const api = vi
    .mocked(invoke)
    .mockResolvedValueOnce('0.1.0')
    .mockResolvedValueOnce('v0.1.1')
    .mockResolvedValueOnce('v0.1.1')
  render(<Settings />)
  await screen.findByText('Keymaster v0.1.0')
  expect(api.mock.calls).toEqual([['app_version']])
  fireEvent.click(screen.getByText('Update to latest'))
  const install = await screen.findByText('Install and restart')
  expect(api).toHaveBeenLastCalledWith('update', { install: null })
  fireEvent.click(install)
  await screen.findByText('Restarting Keymaster…')
  expect(api).toHaveBeenLastCalledWith('update', { install: 'v0.1.1' })
})
it('allows retry after an offline check and handles no update', async () => {
  vi.mocked(invoke)
    .mockResolvedValueOnce('0.1.1')
    .mockRejectedValueOnce('Offline')
    .mockResolvedValueOnce(null)
  render(<Settings />)
  await screen.findByText('Keymaster v0.1.1')
  fireEvent.click(screen.getByText('Update to latest'))
  await screen.findByText('Offline')
  fireEvent.click(screen.getByText('Update to latest'))
  await screen.findByText('You’re up to date.')
})
