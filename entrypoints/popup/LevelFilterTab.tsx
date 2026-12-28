import { normalizeMinUserLevel } from '../../utils/level';

interface LevelFilterTabProps {
  config: Record<string, boolean | number>;
  onMinUserLevelChange: (minUserLevel: number) => void;
}

function LevelFilterTab({ config, onMinUserLevelChange }: LevelFilterTabProps) {
  const minUserLevel = normalizeMinUserLevel(config.minUserLevel);

  return (
    <ul className='rule-list'>
      <li className='rule-item'>
        <label className='rule-label'>
          <span className='rule-name'>{browser.i18n.getMessage('minUserLevelSetting')}</span>
          <select
            className='level-select'
            value={minUserLevel}
            onChange={(event) => onMinUserLevelChange(Number(event.target.value))}
          >
            <option value={0}>{browser.i18n.getMessage('minUserLevelOff')}</option>
            {[1, 2, 3, 4, 5, 6].map((level) => (
              <option key={level} value={level}>
                {browser.i18n.getMessage('minUserLevelOption', [String(level)])}
              </option>
            ))}
          </select>
        </label>
      </li>
    </ul>
  );
}

export default LevelFilterTab;
