import type { RuleSource } from '../../types';

interface RulesTabProps {
  sources: RuleSource[];
  config: Record<string, boolean | number>;
  refreshing: boolean;
  onToggle: (name: string, enabled: boolean) => void;
  onRefresh: () => void;
}

function RulesTab({ sources, config, refreshing, onToggle, onRefresh }: RulesTabProps) {
  return (
    <>
      <div className='rule-actions'>
        <button className='refresh-btn' onClick={onRefresh} disabled={refreshing}>
          {refreshing ? browser.i18n.getMessage('refreshing') : browser.i18n.getMessage('refresh')}
        </button>
      </div>
      <ul className='rule-list'>
        {sources
          .toSorted((a, b) => a.name.localeCompare(b.name))
          .map((source) => {
            const configured = config[source.name];
            const enabled = typeof configured === 'boolean' ? configured : source.recommended;
            return (
              <li key={source.name} className='rule-item'>
                <label className='rule-label'>
                  <input
                    type='checkbox'
                    className='toggle'
                    checked={enabled}
                    onChange={(event) => onToggle(source.name, event.target.checked)}
                  />
                  <span className='rule-name' title={source.description}>
                    {source.displayName}
                  </span>
                  <span className='rule-count'>{source.count}</span>
                </label>
              </li>
            );
          })}
      </ul>
    </>
  );
}

export default RulesTab;
