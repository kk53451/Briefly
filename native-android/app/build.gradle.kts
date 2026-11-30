plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "kr.briefly.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.briefly.preview"
        minSdk = 26
        targetSdk = 36
        versionCode = 7
        versionName = "0.2.5"
        resValue("string", "radio_feed_url", providers.gradleProperty("brieflyRadioFeedUrl").getOrElse(""))
        testInstrumentationRunner = providers.gradleProperty("brieflyTestRunner")
            .getOrElse("androidx.test.runner.AndroidJUnitRunner")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    // Existing Expo preview installations can be upgraded with their original preview key.
    val previewKey = rootProject.file("../client/android/app/debug.keystore")
    if (previewKey.isFile) signingConfigs.getByName("debug").storeFile = previewKey
    buildFeatures { compose = true }
    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
        create("preview") {
            initWith(getByName("release"))
            signingConfig = signingConfigs.getByName("debug")
            matchingFallbacks += "release"
        }
        create("benchmark") {
            initWith(getByName("preview"))
            applicationIdSuffix = ".benchmark"
        }
    }
}
kotlin { jvmToolchain(17) }

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.10.01"))
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.media3:media3-exoplayer:1.8.0")
    implementation("androidx.media3:media3-session:1.8.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation(platform("androidx.compose:compose-bom:2025.10.01"))
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    constraints {
        androidTestImplementation("androidx.test.espresso:espresso-core:3.7.0") {
            because("Compose input tests require the Android 36 InputManager fix")
        }
    }
}
