interface SettingsTabProps {
  config: Record<string, boolean>;
  onToggle: (name: string, enabled: boolean) => void;
}

function SettingsTab({ config, onToggle }: SettingsTabProps) {
  const settings = [
    { key: 'hideFloorCard', message: 'hideFloorCard' },
    { key: 'hideLiveCard', message: 'hideLiveCard' },
    { key: 'hideRecommendedSwipe', message: 'hideRecommendedSwipe' },
    { key: 'enableHoverCard', message: 'enableHoverCard' },
  ] as const;

  const hoverCardEnabled = config.enableHoverCard ?? false;

  return (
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
      <li className='rule-item rule-item--nested'>
        <label className={hoverCardEnabled ? 'rule-label' : 'rule-label rule-label--disabled'}>
          <input
            type='checkbox'
            className='toggle'
            checked={config.showHoverUserLevel ?? false}
            disabled={!hoverCardEnabled}
            onChange={(event) => onToggle('showHoverUserLevel', event.target.checked)}
          />
          <span className='rule-name'>{browser.i18n.getMessage('showHoverUserLevel')}</span>
        </label>
      </li>
    </ul>
  );
}

export default SettingsTab;
