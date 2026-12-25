plugins {
  alias(libs.plugins.android.application)
}

android {
  namespace = "cn.silvite.yunyi"
  compileSdk = 36

  defaultConfig {
    applicationId = "cn.silvite.yunyi"
    minSdk = 24
    targetSdk = 36
    versionCode = 1
    versionName = "1.0.0"
  }

  signingConfigs {
    val keystorePath = System.getenv("YUNYI_KEYSTORE_PATH")
    val keystorePass = System.getenv("YUNYI_KEYSTORE_PASS")
    val keyAliasValue = System.getenv("YUNYI_KEY_ALIAS")
    val keyPassValue = System.getenv("YUNYI_KEY_PASS")
    if (
      !keystorePath.isNullOrBlank() &&
      !keystorePass.isNullOrBlank() &&
      !keyAliasValue.isNullOrBlank() &&
      !keyPassValue.isNullOrBlank()
    ) {
      create("release") {
        storeFile = file(keystorePath)
        storePassword = keystorePass
        keyAlias = keyAliasValue
        keyPassword = keyPassValue
      }
    }
  }

  buildTypes {
    release {
      isMinifyEnabled = false
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
      signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }

  buildFeatures {
    aidl = false
    buildConfig = false
    shaders = false
  }

  packaging {
    resources {
      excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
  }
}

kotlin {
  jvmToolchain(17)
}

dependencies {
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.activity.ktx)
  testImplementation(libs.junit)
}
