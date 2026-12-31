plugins {
    id("com.android.application")
}

android {
    namespace = "com.hackerg.patprs.v3"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.hackerg.patprs.v3"
        minSdk = 24
        targetSdk = 35
        versionCode = 25
        versionName = "3.10.2"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("com.google.android.gms:play-services-auth:21.3.0")
}
