import SyncSection from './SyncSection';

interface SettingsTabProps {
  config: Record<string, boolean>;
  onToggle: (name: string, enabled: boolean) => void;
  onSynced: () => Promise<void> | void;
}

function SettingsTab({ config, onToggle, onSynced }: SettingsTabProps) {
  const settings = [
    { key: 'hideFloorCard', message: 'hideFloorCard' },
    { key: 'hideLiveCard', message: 'hideLiveCard' },
    { key: 'hideRecommendedSwipe', message: 'hideRecommendedSwipe' },
  ] as const;

  return (
    <>
      <ul className='rule-list'>
        {settings.map(({ key, message }) => (
          <li key={key} className='rule-item'>
            <label className='rule-label'>
              <input
                type='checkbox'
                className='toggle'
                checked={config[key] ?? false}
                onChange={(event) => onToggle(key, event.target.checked)}
              />
              <span className='rule-name'>{browser.i18n.getMessage(message)}</span>
            </label>
          </li>
        ))}
      </ul>
      <SyncSection onSynced={onSynced} />
    </>
  );
}

export default SettingsTab;
