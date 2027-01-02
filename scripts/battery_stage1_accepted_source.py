"""Stage 1 narrow UI delta: exact prior checkpoint for historical gates."""
from pathlib import Path
from functools import lru_cache
import subprocess
BASE='0cb8fc2b507c2e3764c002d84b81d95c5271448c'
RUNTIME='js/nh7-registration-canonical-v353.js'
READER='js/nh7-book-reader-v283.js'
DATE_FIXTURES={'scripts/verify-batch1-browser.cjs','scripts/verify-batch2-browser.cjs','scripts/fixtures/wave6-user.cjs','scripts/verify-batch3b-browser.cjs','scripts/verify-performance-wave1-browser.cjs','scripts/verify-local-first-wave2-browser.cjs','scripts/verify-sermon-note-direction.cjs','scripts/verify-user-writing-direction.cjs','scripts/verify-profile-search-inbox-qa.cjs','scripts/fixtures/wave3-admin.cjs'}
SCHOOL_UI={'js/nh7-school-cycles-v580.js','js/nh7-school-path-v351.js','js/nh7-security-core-v340.js','scripts/verify-school-secure-retry-v580.cjs'}
PUBLIC_UI={'js/app.js','js/nh7-access-bootstrap-v230.js','js/nh7-audio-classic-v484.js','js/nh7-global-search-direct-v562.js','js/nh7-protected-audio-gate-v316.js','js/nh7-sermon-social-v443.js','js/nh7-admin-sermon-integrity-v421.js','js/nh7-admin-storage-orphan-guard-v510.js','js/nh7-admin-connect-batch3b.js','js/nh7-admin-ui-stability-v439.js','sw-release-core-v403.js','js/nh7-notification-contract-wave4.js','js/nh7-notification-intents-wave4.js'}
EXAM_TEMPLATE_RETIREMENT={'admin-cover-test-v538.html', 'admin.html', 'data/school/foundation_exam_50_trilingual.json', 'js/nh7-offline-data-v329.js', 'js/nh7-offline-data-v422.js', 'sw-offline-v328.js', 'sw-offline-v329.js'}
NATIVE_STARTUP={'app-v239.html', 'js/nh7-auto-update-v335.js', 'docs/RELEASE_PROVENANCE.md', 'index.html'}
ADAPTIVE_UI={'js/nh7-adaptive-layout-v570.js','css/nh7-platform-wave7.css'}
ADAPTIVE_CHECK='scripts/verify-responsive-v570.mjs'
FOLD_UI={'js/nh7-platform-wave7.js','js/nh7-media-player-v500.js','js/nh7-audio-quick-bible-v454.js'}
EXISTING={ADAPTIVE_CHECK}|ADAPTIVE_UI|FOLD_UI|DATE_FIXTURES|SCHOOL_UI|PUBLIC_UI|EXAM_TEMPLATE_RETIREMENT|NATIVE_STARTUP|{RUNTIME,READER,'scripts/verify-wave66-postgres.cjs','docs/RELEASE_ROADMAP_2026_2027_FA.md','scripts/batch4_accepted_source.py','scripts/verify-batch4-safety.py','scripts/school_accepted_source_v580.py','scripts/verify-batch3b-safety.py','scripts/verify-wave8-safety.py'}
RETRY_REVIEW='supabase/review/school-progression-v580/retry-policy.sql'
LIBRARY_ACL='supabase/review/wave6_6-live-security/library-readonly-acl.sql'
SERMON_REVIEW={'supabase/review/sermon-public-v581/catalog-contract.sql','supabase/review/sermon-public-v581/guest-sign.mjs','supabase/review/sermon-public-v581/index.ts'}
MAGAZINE_REVIEW={'supabase/review/magazine-public-v582/catalog-contract.sql','supabase/review/magazine-public-v582/verify-asset.mjs','supabase/review/magazine-public-v582/verify-gateway.mjs','supabase/review/magazine-public-v582/verify-transport.mjs','supabase/review/magazine-public-v582/inspect-pdf.mjs'}
DAILY_REVIEW={'supabase/review/daily-calendar-v583/catalog-contract.sql', 'supabase/review/daily-calendar-v583/calendar.mjs'}
NEW={'native/review/android-fold/NH7FoldLayoutPlugin.java','scripts/verify-wide-audio-browser.cjs','scripts/verify-fold-segments-browser.cjs','scripts/battery_stage1_accepted_source.py','scripts/verify-battery-stage1.cjs','scripts/verify-battery-stage1.py','scripts/verify-battery-reader.cjs','scripts/build-school-retry-policy.py','scripts/verify-school-retry-policy.cjs',RETRY_REVIEW,LIBRARY_ACL,'scripts/verify-school-assessment-restart.cjs','scripts/fixtures/school-legacy-live-v581.json','scripts/verify-public-sermon-review.cjs','scripts/verify-public-sermon-browser.cjs','scripts/verify-public-sermon-admin-browser.cjs','scripts/verify-magazine-browser.cjs','scripts/verify-magazine-review.cjs','scripts/verify-magazine-admin-browser.cjs','scripts/verify-daily-calendar-review.cjs','js/nh7-daily-source-reader-v583.mjs','scripts/prepare-daily-pdf-vendor.py','scripts/verify-daily-reader-browser.cjs'}|{'scripts/verify-native-startup-browser.cjs', 'scripts/native-qa-public-files-v585.json', 'scripts/build-isolated-android-qa.py', 'scripts/prepare-native-qa-payload.py'}|SERMON_REVIEW|MAGAZINE_REVIEW|DAILY_REVIEW
@lru_cache(maxsize=None)
def before_battery(p):return subprocess.check_output(['git','show',BASE+':'+p])
def prior_battery_bytes(p):return before_battery(p) if p in EXISTING else Path(p).read_bytes()
def battery_paths():return EXISTING|NEW
