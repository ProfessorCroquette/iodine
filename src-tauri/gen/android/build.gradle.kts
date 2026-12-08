buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle:9.5.2")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.2.10")
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

subprojects {
    afterEvaluate {
        if (name == "tauri-plugin-share") {
            val androidExtension = extensions.findByName("android")
                ?: throw GradleException("Android extension missing from tauri-plugin-share")
            val compileSdkSetter = androidExtension.javaClass.methods.firstOrNull {
                (it.name == "setCompileSdk" || it.name == "setCompileSdkVersion") &&
                    it.parameterCount == 1 &&
                    (it.parameterTypes[0] == Int::class.javaPrimitiveType ||
                        it.parameterTypes[0] == Int::class.javaObjectType)
            } ?: throw GradleException("Could not set tauri-plugin-share compile SDK")
            compileSdkSetter.invoke(androidExtension, 36)
        }
    }
}

tasks.register("clean").configure {
    delete("build")
}

