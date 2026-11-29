import { useEffect, useState } from 'react';

import type { S3SyncConfig, SyncStatus } from '../../types';
import { getS3OriginPattern } from '../../utils/s3-client';

interface SyncSectionProps {
  onSynced: () => Promise<void> | void;
}

const INITIAL_CONFIG: S3SyncConfig = {
  enabled: false,
  endpoint: '',
  region: 'auto',
  bucket: '',
  objectKey: 'bilibili-blocker/sync.json',
  accessKeyId: '',
  secretAccessKey: '',
  intervalMinutes: 15,
};

function SyncSection({ onSynced }: SyncSectionProps) {
  const [syncConfig, setSyncConfig] = useState<S3SyncConfig>(INITIAL_CONFIG);
  const [status, setStatus] = useState<SyncStatus>({
    state: 'idle',
    lastSyncedAt: null,
    lastError: null,
  });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<'save' | 'test' | 'sync' | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [loadedConfig, loadedStatus] = await Promise.all([
          browser.runtime.sendMessage({ type: 'GET_SYNC_CONFIG' }),
          browser.runtime.sendMessage({ type: 'GET_SYNC_STATUS' }),
        ]);
        if (loadedConfig) setSyncConfig(loadedConfig as S3SyncConfig);
        if (loadedStatus) setStatus(loadedStatus as SyncStatus);
      } catch (err) {
        console.error('Failed to load sync settings:', err);
      }
    })();
  }, []);

  async function ensureEndpointPermission(endpoint: string): Promise<boolean> {
    const originPattern = getS3OriginPattern(endpoint);
    const hasPermission = await browser.permissions.contains({ origins: [originPattern] });
    if (hasPermission) return true;
    return browser.permissions.request({ origins: [originPattern] });
  }

  async function handleSave() {
    setFeedback(null);
    setBusy('save');
    try {
      if (syncConfig.enabled || syncConfig.endpoint.trim()) {
        const granted = await ensureEndpointPermission(syncConfig.endpoint);
        if (!granted) {
          setFeedback({ type: 'error', text: browser.i18n.getMessage('syncPermissionDenied') });
          return;
        }
      }
      const saved = (await browser.runtime.sendMessage({
        type: 'SET_SYNC_CONFIG',
        config: syncConfig,
      })) as S3SyncConfig;
      setSyncConfig(saved);
      setFeedback({ type: 'ok', text: browser.i18n.getMessage('syncSaved') });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleTest() {
    setFeedback(null);
    setBusy('test');
    try {
      const granted = await ensureEndpointPermission(syncConfig.endpoint);
      if (!granted) {
        setFeedback({ type: 'error', text: browser.i18n.getMessage('syncPermissionDenied') });
        return;
      }
      await browser.runtime.sendMessage({
        type: 'TEST_SYNC_CONNECTION',
        config: syncConfig,
      });
      setFeedback({ type: 'ok', text: browser.i18n.getMessage('syncTestSuccess') });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleSyncNow() {
    setFeedback(null);
    setBusy('sync');
    try {
      const granted = await ensureEndpointPermission(syncConfig.endpoint);
      if (!granted) {
        setFeedback({ type: 'error', text: browser.i18n.getMessage('syncPermissionDenied') });
        return;
      }
      const nextConfig: S3SyncConfig = { ...syncConfig, enabled: true };
      const saved = (await browser.runtime.sendMessage({
        type: 'SET_SYNC_CONFIG',
        config: nextConfig,
      })) as S3SyncConfig;
      setSyncConfig(saved);

      const nextStatus = (await browser.runtime.sendMessage({ type: 'SYNC_NOW' })) as SyncStatus;
      setStatus(nextStatus);
      if (nextStatus.state === 'error' && nextStatus.lastError) {
        setFeedback({ type: 'error', text: nextStatus.lastError });
      } else {
        setFeedback({ type: 'ok', text: browser.i18n.getMessage('syncSuccess') });
        await onSynced();
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className='sync-section'>
      <h2 className='sync-title'>{browser.i18n.getMessage('syncSectionTitle')}</h2>

      <label className='rule-label sync-enable-row'>
        <input
          type='checkbox'
          className='toggle'
          checked={syncConfig.enabled}
          onChange={(event) =>
            setSyncConfig((prev) => ({ ...prev, enabled: event.target.checked }))
          }
        />
        <span className='rule-name'>{browser.i18n.getMessage('syncEnable')}</span>
      </label>

      <div className='sync-form'>
        <label className='sync-field'>
          <span>{browser.i18n.getMessage('syncEndpoint')}</span>
          <input
            type='url'
            value={syncConfig.endpoint}
            placeholder='https://<account>.r2.cloudflarestorage.com'
            onChange={(event) =>
              setSyncConfig((prev) => ({ ...prev, endpoint: event.target.value }))
            }
          />
        </label>

        <div className='sync-row'>
          <label className='sync-field'>
            <span>{browser.i18n.getMessage('syncRegion')}</span>
            <input
              type='text'
              value={syncConfig.region}
              placeholder='auto'
              onChange={(event) =>
                setSyncConfig((prev) => ({ ...prev, region: event.target.value }))
              }
            />
          </label>

          <label className='sync-field'>
            <span>{browser.i18n.getMessage('syncBucket')}</span>
            <input
              type='text'
              value={syncConfig.bucket}
              placeholder='my-bucket'
              onChange={(event) =>
                setSyncConfig((prev) => ({ ...prev, bucket: event.target.value }))
              }
            />
          </label>
        </div>

        <div className='sync-row'>
          <label className='sync-field'>
            <span>{browser.i18n.getMessage('syncObjectKey')}</span>
            <input
              type='text'
              value={syncConfig.objectKey}
              placeholder='bilibili-blocker/sync.json'
              onChange={(event) =>
                setSyncConfig((prev) => ({ ...prev, objectKey: event.target.value }))
              }
            />
          </label>

          <label className='sync-field sync-field--narrow'>
            <span>{browser.i18n.getMessage('syncInterval')}</span>
            <input
              type='number'
              min={1}
              max={1440}
              value={syncConfig.intervalMinutes}
              onChange={(event) =>
                setSyncConfig((prev) => ({
                  ...prev,
                  intervalMinutes: Math.max(1, Number(event.target.value) || 15),
                }))
              }
            />
          </label>
        </div>

        <label className='sync-field'>
          <span>{browser.i18n.getMessage('syncAccessKeyId')}</span>
          <input
            type='text'
            autoComplete='off'
            value={syncConfig.accessKeyId}
            onChange={(event) =>
              setSyncConfig((prev) => ({ ...prev, accessKeyId: event.target.value }))
            }
          />
        </label>

        <label className='sync-field'>
          <span>{browser.i18n.getMessage('syncSecretAccessKey')}</span>
          <input
            type='password'
            autoComplete='off'
            value={syncConfig.secretAccessKey}
            onChange={(event) =>
              setSyncConfig((prev) => ({ ...prev, secretAccessKey: event.target.value }))
            }
          />
        </label>

        <div className='sync-actions'>
          <button
            type='button'
            className='sync-btn sync-btn--secondary'
            disabled={busy !== null}
            onClick={handleSave}
          >
            {browser.i18n.getMessage('syncSave')}
          </button>
          <button
            type='button'
            className='sync-btn sync-btn--secondary'
            disabled={busy !== null}
            onClick={handleTest}
          >
            {browser.i18n.getMessage('syncTest')}
          </button>
          <button
            type='button'
            className='sync-btn sync-btn--primary'
            disabled={busy !== null}
            onClick={handleSyncNow}
          >
            {busy === 'sync'
              ? browser.i18n.getMessage('syncSyncing')
              : browser.i18n.getMessage('syncNow')}
          </button>
        </div>

        {status.lastSyncedAt !== null && (
          <p className='sync-meta'>
            {browser.i18n.getMessage('syncLastSynced')}{' '}
            {new Date(status.lastSyncedAt).toLocaleString()}
          </p>
        )}

        {feedback ? (
          <p className={feedback.type === 'error' ? 'sync-msg sync-msg--error' : 'sync-msg'}>
            {feedback.text}
          </p>
        ) : (
          status.lastError && <p className='sync-msg sync-msg--error'>{status.lastError}</p>
        )}
      </div>
    </section>
  );
}

export default SyncSection;
