# Keep kotlinx.serialization models
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class digital.zeppelinlabs.hookedin.data.api.**$$serializer { *; }
-keepclassmembers class digital.zeppelinlabs.hookedin.data.api.** {
    *** Companion;
}
