import base from '/home/claude/fresh/prototype-2.5d/playwright.config.js';
export default { ...base, testDir: '/home/claude/fresh/prototype-2.5d/tests', webServer: undefined, workers: 3,
  use: { ...base.use, launchOptions: { ...(base.use?.launchOptions ?? {}), executablePath: '/usr/bin/google-chrome' } } };
