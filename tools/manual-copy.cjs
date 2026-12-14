const copy = require('./web-copy.json');
const policies = require('./privacy-content.json');
const overrides = require('./manual-copy-overrides.json');
const build21 = require('./manual-build21-labels.json');
const { restoreParagraphs } = require('./backup-copy.cjs');

// Apply the reviewed web wording after resolving the app catalogue. Both the
// interactive manifest and the page's no-JavaScript text use these chapters.
function applyManualCopy(code, chapters) {
  const features = new Map(chapters.flatMap(chapter => chapter.features.map(feature => [feature.id, feature])));
  const current = copy[code];
  const zip = policies[code].zipBackup;
  const labels = build21[code];
  const { backup, restore } = labels.buttons;
  const mediaActions = `${backup} / ${restore}`;
  if (!overrides[code]?.['backup-share']?.body) {
    throw Error(`Missing current ZIP guide copy: ${code}`);
  }
  const reviewed = {
    ...overrides[code],
    'workplace-gps-address': { ...overrides[code]['workplace-gps-address'], body: current.address },
    'camera-address': { body: current.cameraAddress },
    'settlement-claim': { body: [current.claims, labels.currentClaimLabel].filter(Boolean).join(' ') },
    'backup-device': { title: `SD · ${mediaActions}` },
    'backup-external': { title: `USB (OTG) · ${mediaActions}` },
    restore: { notice: restoreParagraphs(code, zip).join('\n\n') },
    privacy: { body: current.guideWithdrawal },
  };
  for (const [id, fields] of Object.entries(reviewed)) {
    const feature = features.get(id);
    if (!feature) throw Error(`Review the manual copy for ${code}/${id}`);
    Object.assign(feature, fields);
  }
  return chapters;
}

module.exports = { applyManualCopy };
