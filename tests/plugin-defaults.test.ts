import { describe, it, expect } from 'vitest';
import { GridHelperPlugin } from '../../trikomi/packages/core/src/engine/plugins/GridHelperPlugin';
import { MeasurementPlugin } from '../../trikomi/packages/core/src/engine/plugins/MeasurementPlugin';
import { ProgressiveShadowPlugin } from '../../trikomi/packages/core/src/engine/plugins/ProgressiveShadowPlugin';
import { BloomPlugin } from '../../trikomi/packages/core/src/engine/plugins/BloomPlugin';
import { SSRPlugin } from '../../trikomi/packages/core/src/engine/plugins/SSRPlugin';
import { SSGIPlugin } from '../../trikomi/packages/core/src/engine/plugins/SSGIPlugin';
import { DOFPlugin } from '../../trikomi/packages/core/src/engine/plugins/DOFPlugin';
import { CinematicPlugin } from '../../trikomi/packages/core/src/engine/plugins/CinematicPlugin';

describe('Plugin Runtime Defaults', () => {
  it('verifies GridHelperPlugin and MeasurementPlugin default to disabled/hidden', () => {
    const grid = new GridHelperPlugin();
    const measure = new MeasurementPlugin();

    expect(grid.visible).toBe(false);
    expect(measure.enabled).toBe(false);
  });

  it('verifies effect plugins default to disabled', () => {
    expect(new ProgressiveShadowPlugin().enabled).toBe(false);
    expect(new BloomPlugin().enabled).toBe(false);
    expect(new SSRPlugin().enabled).toBe(false);
    expect(new SSGIPlugin().enabled).toBe(false);
    expect(new DOFPlugin().enabled).toBe(false);
    expect(new CinematicPlugin().enabled).toBe(false);
  });
});
