import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { useMangoStore } from '@/stores/useMangoStore';
import { MANGO_COLORS } from '@/constants/theme';

export default function SignInScreen() {
  const router = useRouter();
  const signInUser = useMangoStore((s) => s.signInUser);
  const syncFromSupabase = useMangoStore((s) => s.syncFromSupabase);

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEmailAuth = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      Alert.alert('Valid Email Required', 'Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      Alert.alert(
        'Password Required',
        'Please enter a password of at least 8 characters.'
      );
      return;
    }

    setLoading(true);
    try {
      let userId: string | undefined;
      if (isSupabaseConfigured) {
        if (mode === 'signup') {
          const { data, error } = await supabase.auth.signUp({
            email: trimmedEmail,
            password,
          });
          if (error) throw error;
          userId = data.user?.id;
        } else {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });
          if (error) throw error;
          userId = data.user?.id;
        }
      }
      signInUser(trimmedEmail, userId);
      if (isSupabaseConfigured) {
        await syncFromSupabase();
      }
      router.replace('/(tabs)');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      Alert.alert('Authentication Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthProvider = async (provider: 'apple' | 'google') => {
    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: { redirectTo: 'mango://auth-callback' },
        });
        if (error) throw error;
        await syncFromSupabase();
      } else {
        Alert.alert(
          'Cloud Auth Configuration Needed',
          `To use Sign in with ${provider === 'apple' ? 'Apple' : 'Google'}, set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in your .env file.`
        );
        return;
      }
      router.replace('/(tabs)');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OAuth sign-in failed';
      Alert.alert('Sign-In Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.brandHeader}>
            <View style={styles.logoCircle}>
              <Image
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                source={require('../../assets/icon.png')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.brandName}>Mango</Text>
            <Text style={styles.tagline}>
              Point your camera at any receipt, bill, or bank statement. Never type expenses by hand.
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.modeTabs}>
              <Pressable
                style={[styles.modeTab, mode === 'signin' && styles.modeTabActive]}
                onPress={() => setMode('signin')}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    mode === 'signin' && styles.modeTabTextActive,
                  ]}
                >
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[styles.modeTab, mode === 'signup' && styles.modeTabActive]}
                onPress={() => setMode('signup')}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    mode === 'signup' && styles.modeTabTextActive,
                  ]}
                >
                  Create Account
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Email Address</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor={MANGO_COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Minimum 8 characters"
              placeholderTextColor={MANGO_COLORS.textMuted}
              style={styles.input}
            />

            <Pressable
              style={styles.primaryButton}
              disabled={loading}
              onPress={() => {
                void handleEmailAuth();
              }}
            >
              <Text style={styles.primaryButtonText}>
                {mode === 'signin' ? 'Sign In with Email' : 'Create Mango Account'}
              </Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              style={styles.oauthButtonApple}
              onPress={() => {
                void handleOAuthProvider('apple');
              }}
            >
              <Ionicons name="logo-apple" size={20} color="#FFFFFF" />
              <Text style={styles.oauthTextApple}>Continue with Apple</Text>
            </Pressable>

            <Pressable
              style={styles.oauthButtonGoogle}
              onPress={() => {
                void handleOAuthProvider('google');
              }}
            >
              <Ionicons name="logo-google" size={18} color={MANGO_COLORS.textPrimary} />
              <Text style={styles.oauthTextGoogle}>Continue with Google</Text>
            </Pressable>
          </View>

          <View style={styles.securityNote}>
            <Ionicons
              name="lock-closed-outline"
              size={16}
              color={MANGO_COLORS.incomeEmerald}
            />
            <Text style={styles.securityNoteText}>
              Mango never asks for your bank username or password. Statements you upload are encrypted in private storage with Row-Level Security.
            </Text>
          </View>

          <Pressable
            onPress={() => router.push('/legal/privacy')}
            style={styles.legalLink}
          >
            <Text style={styles.legalLinkText}>
              Privacy Policy & Terms of Service
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  flex: { flex: 1 },
  container: { padding: 24, justifyContent: 'center', flexGrow: 1 },
  brandHeader: { alignItems: 'center', marginBottom: 28 },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: '#047857',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 14,
  },
  logoImage: {
    width: 68,
    height: 68,
  },
  brandName: {
    fontSize: 32,
    fontWeight: '800',
    color: MANGO_COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    color: MANGO_COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  card: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9,
  },
  modeTabActive: { backgroundColor: MANGO_COLORS.bgElevated },
  modeTabText: { color: MANGO_COLORS.textSecondary, fontWeight: '600', fontSize: 14 },
  modeTabTextActive: { color: MANGO_COLORS.textPrimary },
  label: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: MANGO_COLORS.mangoAmber,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 16,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 10,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: MANGO_COLORS.borderSubtle },
  dividerText: { color: MANGO_COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  oauthButtonApple: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#000000',
    paddingVertical: 13,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  oauthTextApple: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  oauthButtonGoogle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: MANGO_COLORS.bgPrimary,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  oauthTextGoogle: { color: MANGO_COLORS.textPrimary, fontWeight: '700', fontSize: 15 },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 20,
    paddingHorizontal: 6,
  },
  securityNoteText: {
    flex: 1,
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  legalLink: { marginTop: 16, alignItems: 'center' },
  legalLinkText: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 13,
    fontWeight: '600',
  },
});
