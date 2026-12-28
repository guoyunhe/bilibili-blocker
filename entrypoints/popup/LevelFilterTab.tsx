import { getLevelIconPath, normalizeMinUserLevel } from '../../utils/level';

const levels = [0, 1, 2, 3, 4, 5, 6];

interface LevelFilterTabProps {
  config: Record<string, boolean | number>;
  onMinUserLevelChange: (minUserLevel: number) => void;
}

function LevelFilterTab({ config, onMinUserLevelChange }: LevelFilterTabProps) {
  const minUserLevel = normalizeMinUserLevel(config.minUserLevel);
  const valueLabel =
    minUserLevel === 0
      ? browser.i18n.getMessage('minUserLevelOff')
      : browser.i18n.getMessage('minUserLevelOption', [String(minUserLevel)]);

  return (
    <div className='level-filter'>
      <div className='level-filter-header'>
        <span className='rule-name'>{browser.i18n.getMessage('minUserLevelSetting')}</span>
        <span className='level-filter-value'>{valueLabel}</span>
      </div>
      <input
        aria-label={browser.i18n.getMessage('minUserLevelSetting')}
        className='level-slider'
        max={6}
        min={0}
        onChange={(event) => onMinUserLevelChange(Number(event.target.value))}
        step={1}
        type='range'
        value={minUserLevel}
      />
      <div className='level-slider-ticks'>
        {levels.map((level) => {
          const active = level >= minUserLevel;
          return (
            <button
              key={level}
              aria-label={`Lv${level}`}
              aria-pressed={active}
              className={active ? 'level-slider-tick active' : 'level-slider-tick'}
              onClick={() => onMinUserLevelChange(level)}
              type='button'
            >
              <img
                alt={`Lv${level}`}
                height={14}
                src={browser.runtime.getURL(getLevelIconPath(level))}
                width={26}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default LevelFilterTab;
