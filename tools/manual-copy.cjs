const copy = require('./web-copy.json');
const policies = require('./privacy-content.json');
const overrides = require('./manual-copy-overrides.json');
const build21 = require('./manual-build21-labels.json');
const play23 = require('./play23-copy.json');
const play24 = require('./play24-legal-copy.json');
const play24Notices = require('./play24-notice-copy.json');
const supportCopy = require('./support-version-copy.json');
const { restoreParagraphs } = require('./backup-copy.cjs');

// Apply the reviewed web wording after resolving the app catalogue. Both the
// interactive manifest and the page's no-JavaScript text use these chapters.
function applyManualCopy(code, chapters) {
  const features = new Map(chapters.flatMap(chapter => chapter.features.map(feature => [feature.id, feature])));
  const current = copy[code];
  const zip = policies[code].zipBackup;
  const labels = build21[code];
  const release = play23[code];
  const { cameraGps } = play24.locales[code];
  const { backup, restore } = labels.buttons;
  const mediaActions = `${backup} / ${restore}`;
  const zipActions = labels.zipActions.replace(/\{(\w+)\}/gu, (_, key) => labels.buttons[key]);
  const reviewed = {
    ...overrides[code],
    support: { body: supportCopy[code].manualCopy },
    'workplace-gps-address': { ...overrides[code]['workplace-gps-address'], body: current.address },
    'camera-address': { body: current.cameraAddress },
    'settlement-claim': { ...overrides[code]['settlement-claim'], body: current.claims },
    'backup-device': { title: `SD · ${mediaActions}` },
    'backup-external': { title: `USB (OTG) · ${mediaActions}` },
    'backup-share': {
      title: `ZIP · ${mediaActions}`,
      body: [
        `${release.guideBuild.replace('23', '24')}\n${release.zipActions}`,
        zip.device, zip.share, release.splitRestore, release.zipContents, release.zipLocation,
        zipActions, current.splitBackup,
      ].join('\n\n'),
    },
    restore: { notice: restoreParagraphs(code, zip).join('\n\n') },
    privacy: { body: [play24Notices[code].diagnosticsDisabled, `${release.legacyDiagnostics} ${current.guideWithdrawal}`].join('\n\n') },
  };
  for (const [id, fields] of Object.entries(reviewed)) {
    const feature = features.get(id);
    if (!feature) throw Error(`Review the manual copy for ${code}/${id}`);
    Object.assign(feature, fields);
  }
  const camera = features.get('camera-gps-record');
  if (!camera) throw Error(`Review the manual GPS copy for ${code}`);
  const cameraParagraphs = camera.body.split('\n\n')
    .filter(paragraph => paragraph !== release.cameraGps && paragraph !== cameraGps && paragraph !== release.photoSharing);
  cameraParagraphs.splice(2, 0, cameraGps);
  camera.body = [...cameraParagraphs, release.photoSharing].join('\n\n');
  return chapters;
}

module.exports = { applyManualCopy };
