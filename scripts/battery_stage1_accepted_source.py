"""Stage 1 narrow UI delta: exact prior checkpoint for historical gates."""
from pathlib import Path
from functools import lru_cache
import subprocess
BASE='0cb8fc2b507c2e3764c002d84b81d95c5271448c'
RUNTIME='js/nh7-registration-canonical-v353.js'
READER='js/nh7-book-reader-v283.js'
DATE_FIXTURES={'scripts/verify-batch1-browser.cjs','scripts/verify-batch2-browser.cjs','scripts/fixtures/wave6-user.cjs','scripts/verify-batch3b-browser.cjs','scripts/verify-performance-wave1-browser.cjs','scripts/verify-local-first-wave2-browser.cjs','scripts/verify-sermon-note-direction.cjs','scripts/verify-user-writing-direction.cjs','scripts/verify-profile-search-inbox-qa.cjs','scripts/fixtures/wave3-admin.cjs'}
SCHOOL_UI={'js/nh7-school-cycles-v580.js','js/nh7-school-path-v351.js','js/nh7-security-core-v340.js','scripts/verify-school-secure-retry-v580.cjs'}
EXISTING=DATE_FIXTURES|SCHOOL_UI|{RUNTIME,READER,'scripts/verify-wave66-postgres.cjs','docs/RELEASE_ROADMAP_2026_2027_FA.md','scripts/batch4_accepted_source.py','scripts/verify-batch4-safety.py'}
RETRY_REVIEW='supabase/review/school-progression-v580/retry-policy.sql'
LIBRARY_ACL='supabase/review/wave6_6-live-security/library-readonly-acl.sql'
SERMON_REVIEW={'supabase/review/sermon-public-v581/catalog-contract.sql','supabase/review/sermon-public-v581/guest-sign.mjs','supabase/review/sermon-public-v581/index.ts'}
NEW={'scripts/battery_stage1_accepted_source.py','scripts/verify-battery-stage1.cjs','scripts/verify-battery-stage1.py','scripts/verify-battery-reader.cjs','scripts/build-school-retry-policy.py','scripts/verify-school-retry-policy.cjs',RETRY_REVIEW,LIBRARY_ACL,'scripts/verify-school-assessment-restart.cjs','scripts/fixtures/school-legacy-live-v581.json','scripts/verify-public-sermon-review.cjs'}|SERMON_REVIEW
@lru_cache(maxsize=None)
def before_battery(p):return subprocess.check_output(['git','show',BASE+':'+p])
def prior_battery_bytes(p):return before_battery(p) if p in EXISTING else Path(p).read_bytes()
def battery_paths():return EXISTING|NEW
