const copy = require('./web-copy.json');
const policies = require('./privacy-content.json');
const overrides = require('./manual-copy-overrides.json');
const build21 = require('./manual-build21-labels.json');

// Apply the reviewed web wording after resolving the app catalogue. Both the
// interactive manifest and the page's no-JavaScript text use these chapters.
function applyManualCopy(code, chapters) {
  const features = new Map(chapters.flatMap(chapter => chapter.features.map(feature => [feature.id, feature])));
  const current = copy[code];
  const zip = policies[code].zipBackup;
  const labels = build21[code];
  const reviewed = {
    ...overrides[code],
    'workplace-gps-address': { body: current.address },
    'camera-address': { body: current.cameraAddress },
    'settlement-claim': { body: [current.claims, labels.currentClaimLabel].filter(Boolean).join(' ') },
    'backup-share': { body: [labels.zipActions, zip.device, zip.share, current.splitBackup].join('\n\n') },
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
