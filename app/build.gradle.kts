plugins {
    alias(libs.plugins.android.application)
}

val webAppUrl = providers.gradleProperty("WEB_APP_URL")
    .orElse("https://ais-pre-khd7wthhdgxyx7gfjrxexc-217966542512.asia-east1.run.app")
    .get()

android {
    namespace = "com.aevora.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.aevora.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"

        buildConfigField("String", "WEB_APP_URL", "\"$webAppUrl\"")
    }

    val ciDebugKeystore = rootProject.file("debug.keystore")
    signingConfigs {
        getByName("debug") {
            if (ciDebugKeystore.exists()) {
                storeFile = ciDebugKeystore
                storePassword = "android"
                keyAlias = "androiddebugkey"
                keyPassword = "android"
            }
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debug")
        }
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation(libs.androidx.core)
    implementation(libs.androidx.activity)
    implementation(libs.androidx.webkit)
}
