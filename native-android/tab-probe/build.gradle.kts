plugins { id("com.android.application") }

android {
    namespace = "kr.briefly.qa"
    compileSdk = 36

    defaultConfig {
        applicationId = "kr.briefly.qa.note9motion"
        minSdk = 26
        targetSdk = 29
        versionCode = 1
        versionName = "1"
    }

    // Match the original sideloaded Note9 probe. This module is never a Play Store app.
    lint { disable += "ExpiredTargetSdkVersion" }
}
