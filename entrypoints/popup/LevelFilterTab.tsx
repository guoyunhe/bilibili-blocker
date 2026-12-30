import {
  FOLLOWER_SLIDER_MAX,
  FOLLOWER_SLIDER_MIN,
  FOLLOWER_SLIDER_STEP,
  FOLLOWER_THRESHOLDS,
  followerFromSliderValue,
  formatFollowerCount,
  normalizeMinUserFollower,
  sliderValueFromFollower,
} from '../../utils/follower';
import { getLevelIconPath, normalizeMinUserLevel } from '../../utils/level';
import { normalizeMinUserRating } from '../../utils/rating';

const levels = [0, 1, 2, 3, 4, 5, 6];
const ratingTicks = [0, 1, 2, 3, 4, 5];
const followerTicks = FOLLOWER_THRESHOLDS;

interface LevelFilterTabProps {
  config: Record<string, boolean | number>;
  onMinUserLevelChange: (minUserLevel: number) => void;
  onMinUserRatingChange: (minUserRating: number) => void;
  onMinUserFollowerChange: (minUserFollower: number) => void;
}

function LevelFilterTab({
  config,
  onMinUserLevelChange,
  onMinUserRatingChange,
  onMinUserFollowerChange,
}: LevelFilterTabProps) {
  const minUserLevel = normalizeMinUserLevel(config.minUserLevel);
  const levelValueLabel =
    minUserLevel === 0
      ? browser.i18n.getMessage('minUserLevelOff')
      : browser.i18n.getMessage('minUserLevelOption', [String(minUserLevel)]);
  const minUserRating = normalizeMinUserRating(config.minUserRating);
  const ratingValueLabel =
    minUserRating === 0
      ? browser.i18n.getMessage('minUserRatingOff')
      : browser.i18n.getMessage('minUserRatingOption', [minUserRating.toFixed(1)]);
  const minUserFollower = normalizeMinUserFollower(config.minUserFollower);
  const followerSliderValue = sliderValueFromFollower(minUserFollower);
  const followerValueLabel =
    minUserFollower === 0
      ? browser.i18n.getMessage('minUserFollowerOff')
      : browser.i18n.getMessage('minUserFollowerOption', [formatFollowerCount(minUserFollower)]);

  return (
    <div className='level-filter'>
      <section className='filter-section'>
        <div className='level-filter-header'>
          <span className='rule-name'>{browser.i18n.getMessage('minUserLevelSetting')}</span>
          <span className='level-filter-value'>{levelValueLabel}</span>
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
        <p className='filter-note'>{browser.i18n.getMessage('minUserLevelNote')}</p>
      </section>

      <section className='filter-section'>
        <div className='level-filter-header'>
          <span className='rule-name'>{browser.i18n.getMessage('minUserRatingSetting')}</span>
          <span className='level-filter-value'>{ratingValueLabel}</span>
        </div>
        <input
          aria-label={browser.i18n.getMessage('minUserRatingSetting')}
          className='level-slider'
          max={5}
          min={0}
          onChange={(event) => onMinUserRatingChange(Number(event.target.value))}
          step={0.1}
          type='range'
          value={minUserRating}
        />
        <div className='level-slider-ticks'>
          {ratingTicks.map((rating) => {
            const active = rating >= minUserRating;
            return (
              <button
                key={rating}
                aria-label={`${rating} 星`}
                aria-pressed={active}
                className={active ? 'rating-slider-tick active' : 'rating-slider-tick'}
                onClick={() => onMinUserRatingChange(rating)}
                type='button'
              >
                {rating}
              </button>
            );
          })}
        </div>
        <p className='filter-note'>{browser.i18n.getMessage('minUserRatingNote')}</p>
      </section>

      <section className='filter-section'>
        <div className='level-filter-header'>
          <span className='rule-name'>{browser.i18n.getMessage('minUserFollowerSetting')}</span>
          <span className='level-filter-value'>{followerValueLabel}</span>
        </div>
        <input
          aria-label={browser.i18n.getMessage('minUserFollowerSetting')}
          className='level-slider'
          max={FOLLOWER_SLIDER_MAX}
          min={FOLLOWER_SLIDER_MIN}
          onChange={(event) =>
            onMinUserFollowerChange(followerFromSliderValue(Number(event.target.value)))
          }
          step={FOLLOWER_SLIDER_STEP}
          type='range'
          value={followerSliderValue}
        />
        <div className='follower-slider-ticks'>
          {followerTicks.map((follower) => {
            const active = follower >= minUserFollower;
            const sliderPosition = sliderValueFromFollower(follower);
            const left = `${(sliderPosition / FOLLOWER_SLIDER_MAX) * 100}%`;
            const transform =
              sliderPosition === FOLLOWER_SLIDER_MIN
                ? 'none'
                : sliderPosition === FOLLOWER_SLIDER_MAX
                  ? 'translateX(-100%)'
                  : 'translateX(-50%)';
            return (
              <button
                key={follower}
                aria-label={formatFollowerCount(follower)}
                aria-pressed={active}
                className={active ? 'follower-slider-tick active' : 'follower-slider-tick'}
                onClick={() => onMinUserFollowerChange(follower)}
                style={{ left, transform }}
                type='button'
              >
                {formatFollowerCount(follower)}
              </button>
            );
          })}
        </div>
        <p className='filter-note'>{browser.i18n.getMessage('minUserFollowerNote')}</p>
      </section>
    </div>
  );
}

export default LevelFilterTab;
