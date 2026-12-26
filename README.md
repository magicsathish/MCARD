<p align="center">
  <img src="./mcard-preview-banner.png" alt="MCARD — Magic Digital Business Card" width="100%" />
</p>

<p align="center">
  <img src="./icon-192.png" alt="MCARD Icon" width="76" />
</p>

<h1 align="center">MCARD — v2.6.9</h1>
<p align="center"><strong>Magic Digital Business Card</strong><br>Universal .mcard Reader • Guaranteed Signed Android APK • Cross-Platform PWA</p>

## Live Links

- **Official Website (Live Reader + Downloads):** [https://magicsathish.github.io/MCARD/](https://magicsathish.github.io/MCARD/)
- **Standalone MCARD Reader App (Web / PWA):** [https://magicsathish.github.io/MCARD/reader.html](https://magicsathish.github.io/MCARD/reader.html)
- **Android APK Releases:** [Latest Release](https://github.com/magicsathish/MCARD/releases/latest)

## Key Updates in `v2.6.9`
- **Dynamic Running Light (Default ON):** Continuous metallic specular sweep glides across static cards automatically in both MCARD Reader and Studio-exported `.mcard` cards, with a 1-tap `✦ Light: ON/OFF` toggle.
- **Private Shield Build (`MCARD-Private`):** Full `v2.6.9` parity (`versionCode = 26090`), hardened with `Advanced-BLA v1.3.2.1` + `MAYA-TARPIT Runtime Shield v1.0.0` (publishes ONLY compiled APK + static Pages to public repo).

- **Build Stability Fix (`settings.gradle.kts`):** Added Google Maven Central mirror (`maven-central.storage-download.googleapis.com/maven2/`) before `mavenCentral()` to prevent `HTTP 429 Too Many Requests` failures on GitHub Actions.
- **Evergreen README Banner:** Updated `mcard-preview-banner.png` with a timeless version-free Gold & Platinum banner so version numbers only need to be updated here in text.
- **Universal `.mcard` Player (`reader.html`):** Plays embedded custom-HTML cards inside a sandboxed iframe and dynamically renders any structured JSON fields (`Save Contact (.vcf)`, offline QR, dynamic social grid, TV Shows sheet, and extra JSON fields).
- **Signed APK Guarantee (`app/build.gradle.kts`):** Uses `app/release.jks` + environment credentials when present, otherwise signs with `debug` fallback (`versionCode = 26090`, `versionName = "2.6.9"`).
- **Privacy-First Demo:** Zero personal contact info bundled; only neutral `sample-demo.mcard`.

## Creator

**Created by Sathish Kumar Palanisamy (Magic Sathish)**
