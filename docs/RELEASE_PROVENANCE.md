# Release provenance — verified 2026-10-12

## Current production / Store references

| Platform | Approved/historical source | Exact source/provenance | Workflow/archive |
|---|---|---|---|
| Web | current main | `f91d13113f02ea0f13e506f64090d3f35c295f69` | Maintainer squash-merged PR #243; successful existing Pages validation/deploy run **38232212806**, Pages deployment **38232212310**; neither deployment was initiated by this synchronization |
| iOS | 2.5.0 / 25001 | Actual signed archive's App.app/public; independent verified snapshot `b62085749c41c21b9ca346a8439e80d065a3fd10` | `App 10-5-26, 4.09 am.xcarchive`; Products/Applications/App.app/public; 388 per-file hashes |
| Android | 2.5.0 / versionCode 25002 | `a177cdc7d995894868cf84bbe00c2dfa05ad6e25`, payload `android-release-25002/www` | Successful published build run **37388172102** |
| Development before normalization | develop | `82544939da06f580351002dca5114b6bd8d0471e` | Checkpoint tag preserves every existing unique commit; normal main merge only |

Initial cleanup validated runtime candidate: `15b961e34d05307a03af33ae655228355213c153`, CI run **38217685825**. Final inventory commits are documentation-only and their exact head is recorded in the integration PR/delivery.

The initial cleanup completed at develop `491c7b3625092d8322020fc696d222a2e256a2b8`, while main was `67d829de0d8d4846e309a99bcd98c4c005b3b030`. Subsequently the maintainer merged PR #243 into main at `f91d13113f02ea0f13e506f64090d3f35c295f69`. The follow-up normal main→develop merge is `2be63e8ef0ab5b4ef265ad4ce3a8c038c4fcd7a1`; a second tree-identical ancestry merge preserves the original squash-merged PR tip `00baef33aa408ffb7631c4f2774ef8fe7967c0d7` at synchronized runtime candidate `4926ff6af0e89045e6fe8a060d189626b4d4e3bb`. No develop commits were dropped and both PR #243 files are byte-identical to main.

Current fetched release source is main `f91d13113f02ea0f13e506f64090d3f35c295f69`. The follow-up did not change main or deploy. Current develop's exact final documentation SHA and its CI are recorded in Draft PR #242 and delivery, avoiding a self-referential hash. [Follow-up evidence](repository/MAIN_DEVELOP_SYNC_20261012.json) records the exact main/develop runtime capture, merge parents, original PR tip, file hashes, verified branch deletion and seven remote branches (including an unrelated concurrent branch, left untouched). Historical cleanup inventories remain immutable dated evidence.

### Authoritative iOS distinction

[Archive public ZIP](https://github.com/Omideno7/new-hope7-app/releases/download/untagged-df25c41694977d63b610/ios-2.5.0-25001-App.app-public.zip) SHA-256: **e5b6565049ef5025de48dc0d629501732880fa482f0990251b010f8fdc803b6b**. Full manifest: `docs/repository/IOS_25001_SHA256SUMS.txt`. Recover exact embedded Web bytes from annotated tag `store/ios-2.5.0-25001-archive-payload`; the tagged independent root snapshot was created only after verifying every Git blob round-trips to the archive bytes. It is not a native-project reconstruction or a claim to preserve signed executable/signing files not supplied here.

Lineage tag `store/ios-2.5.0-25001-git-lineage` points to `dba24de9b35316e5e0a72d83966954988ecd0046`. **It is not byte-identical to the shipped archive.** Candidate Git `82efc731c64f76c051528ae01189521bee0ee8b9` and run **37202333319** corroborate Test5 lineage only. Archived index/app differ from that HEAD. Current Test5 branch advanced to 374b9bfe…; do not substitute its newer Library edits for shipped bytes.

### Immutable recovery references

`store/android-2.5.0-25002`; `store/ios-2.5.0-25001-git-lineage`; `store/ios-2.5.0-25001-archive-payload`; `checkpoint/pre-branch-cleanup-2026-10-12`; `checkpoint/pre-branch-cleanup-develop-2026-10-12`; `checkpoint/pr240-2026-10-12`; `checkpoint/pr241-2026-10-12`; `checkpoint/pr106-2026-10-12`. Full exact SHA/annotation manifest in `docs/repository/TAG_PRESERVATION.json`.

## Future releases

Web/iOS/Android shared application assets must originate from the same exact approved main SHA. Native signing, plugin bridges/config and generated platform files may differ and must be recorded explicitly. Export Git bytes, not a dirty worktree. Use `scripts/record-build-metadata.py` to verify actual shared bytes against that Git SHA, detect missing active dependencies, and record Git SHA/version/build/timestamp/platform plus per-file hashes outside the payload. Attach it to build outputs. No secrets are recorded. Production mode requires fetched origin/main and never performs deployment or substitutes for approval.

Keep this ledger updated with every release: approved main/develop source, CI/build run, actual native wrapper/archive, metadata/artifact hash and device acceptance. The cleanup creates no new production release.

## Wave 8 integration QA capture — 2026-10-16 (not a release)

Fetched development start: `ffa2cc97a7c225d3d97a5ff4e57e620360440e04` (Wave8 specification on top of accepted runtime `6c41958b7027f4da51f9f96f755a52aaa4ba3cb5`). Main observed unchanged at `15af811f78a17a0881c13171311e7ade6bc390f4`. Pre-runtime audit: `4258d2e197e92827a52535e1ee0e959e9d8ac6bb`. The dated historical Store/release records above remain history, not proof that current develop is installed on devices.

For the exact final candidate use the successful **Validate Develop** run's `head_sha` and `wave8-evidence-<head_sha>` artifact: `provenance/build-metadata.json` verifies a clean Git QA-only export against every actual shared file, records version/build/tooling and rejects tampering/missing dependencies/Production-source substitution. `provenance/provenance-summary.json` and `watch-resource-sha256.json` record current wrapper inventory and derived public Watch resources. An exported source tree or generated JSON is not an installable native artifact. No current iOS/Android/macOS wrapper or native toolchain is supplied; no project reconstruction, signed build, install or physical PASS occurred.

The final delivery/CI identifies its own exact SHA without a self-referential committed hash. See `docs/qa/WAVE8_FINAL_REPORT.md`, the seven-target device matrix, physical/output and upgrade reports. All device model/OS/installed candidate SHA fields remain UNKNOWN until owner evidence exists. No release, deployment, signing or Store upload was performed. Future approved builds must preserve the exact owner wrapper and export the approved Git payload, never historical/dirty Web assets.

## Isolated Android QA checkpoint — 2027-01-02 (not a release)

- Source `ba111b89a39c549390406f0a37d41c10513ad305`, Validate Develop #216 run 53274337634, 42/42 successful; main remained `15af811f78a17a0881c13171311e7ade6bc390f4`. Selected exact 276 Git files plus three pinned PDF.js 6.5.438 distribution files; 279 files, 95,732,333 bytes. Exact runtime passed 567 synthetic browser route/width/language cases and actual daily reader source/worker checks. Original user PDFs not bundled or uploaded.
- Independently built private isolated Android debug layout APK, API36, ID `com.omideno7.newhope7.qa.offline`, 62,260,161 bytes, SHA-256 `e3c7d9277e077e3c6dcc49986552ab6260225edaed79eb330ca8f3975776a428`. Gradle 8.14.3, AGP 8.13.0, Temurin JDK 21.0.13.1+2, Capacitor core/Android/CLI 8.7.2, Filesystem 8.1.3, npm full and runtime audit reported zero known vulnerabilities at build. The prior 8.5.0 dependency was rejected because of [CVE-2026-103922](https://github.com/advisories/GHSA-rvm3-566m-v7fv). Actual Android SDK terms explicitly accepted for this QA setup, no signing/Store approval.
- All 279 shared file bytes in APK independently matched regenerated exact source manifest; only generated Cordova bridge stubs added. Merged APK lacks Internet and notification permissions, backup/cleartext disabled, no OneSignal or account provider setup, no production ID, debug v2 signature only. No physical installation, emulator, actual native UI acceptance or Store upload. The temporary build artifact is no longer retained after workspace reset; verified milestone above remains evidence, and exact source is preserved. Regenerate and verify a new artifact before delivery. A rebuilt debug signing key may differ; do not overwrite existing device data.
- Reproducible source selection and verifier now belong in `scripts/native-qa-public-files-v585.json`, `scripts/prepare-native-qa-payload.py`, `scripts/build-isolated-android-qa.py`. Real export requires exact fetched develop, approved pinned `pdfjs-dist@6.5.438` package, separate output, and verified SDK/API36/Gradle/JDK with SDK terms already accepted. The package builder deliberately has no internet permission and is not the final app. Original iOS wrapper/signing, full interactive staging, physical foldables and watches remain required; no release or production claim.
