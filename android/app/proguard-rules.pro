# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Preserve Capacitor core & plugins
-keep public class com.getcapacitor.** { *; }
-keep public class * extends com.getcapacitor.Plugin { *; }
-keep public class * extends com.getcapacitor.Bridge { *; }
-keep public class * extends com.getcapacitor.BridgeActivity { *; }

# Keep JavaScript interface members
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve Push Notifications plugin
-keep class com.capacitorjs.plugins.pushnotifications.** { *; }

# Preserve Firebase classes
-keep class com.google.firebase.** { *; }
-dontwarn com.google.firebase.**

# Preserve reflection calls for Cordova plugins if any
-keep public class org.apache.cordova.** { *; }

# Line numbers in stacktraces for production debugging
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
