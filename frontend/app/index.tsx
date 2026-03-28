import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';

export default function AuthScreen() {
  const { user, loading, login, register, loginWithGoogle } = useAuth();
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('customer');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (!loading && user) {
      router.replace('/(tabs)' as any);
    }
  }, [user, loading]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#E76F51" />
      </View>
    );
  }

  if (user) return null;

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please fill in all fields');
      return;
    }
    if (!isLogin && !name.trim()) {
      setError('Name is required');
      return;
    }
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password, role);
      }
      router.replace('/(tabs)' as any);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      if (typeof detail === 'string') setError(detail);
      else if (Array.isArray(detail)) setError(detail.map((e: any) => e.msg || JSON.stringify(e)).join(' '));
      else setError(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      if (Platform.OS === 'web') {
        // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
        const redirectUrl = window.location.origin;
        window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
      } else {
        const redirectUrl = Linking.createURL('/');
        const result = await WebBrowser.openAuthSessionAsync(
          `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`,
          redirectUrl
        );
        if (result.type === 'success' && result.url) {
          const hashPart = result.url.split('#')[1] || '';
          const sessionId = new URLSearchParams(hashPart).get('session_id');
          if (sessionId) {
            await loginWithGoogle(sessionId);
            router.replace('/(tabs)' as any);
          }
        }
      }
    } catch {
      setError('Google sign-in failed. Please try again.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.iconWrap}>
              <Ionicons name="restaurant" size={40} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>Cart Compass</Text>
            <Text style={styles.subtitle}>Discover amazing street food near you</Text>
          </View>

          <View style={styles.toggle}>
            <TouchableOpacity
              testID="login-tab"
              style={[styles.toggleBtn, isLogin && styles.toggleActive]}
              onPress={() => { setIsLogin(true); setError(''); }}
            >
              <Text style={[styles.toggleText, isLogin && styles.toggleTextActive]}>Login</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="signup-tab"
              style={[styles.toggleBtn, !isLogin && styles.toggleActive]}
              onPress={() => { setIsLogin(false); setError(''); }}
            >
              <Text style={[styles.toggleText, !isLogin && styles.toggleTextActive]}>Sign Up</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.form}>
            {!isLogin && (
              <TextInput
                testID="name-input"
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor="#A8A29E"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            )}
            <TextInput
              testID="email-input"
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#A8A29E"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TextInput
              testID="password-input"
              style={styles.input}
              placeholder="Password"
              placeholderTextColor="#A8A29E"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            {!isLogin && (
              <View style={styles.roleSelector}>
                <Text style={styles.roleLabel}>I am a:</Text>
                <View style={styles.roleOptions}>
                  <TouchableOpacity
                    testID="role-customer"
                    style={[styles.roleBtn, role === 'customer' && styles.roleBtnActive]}
                    onPress={() => setRole('customer')}
                  >
                    <Ionicons name="person" size={16} color={role === 'customer' ? '#FFF' : '#57534E'} />
                    <Text style={[styles.roleBtnText, role === 'customer' && styles.roleBtnTextActive]}>Customer</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    testID="role-vendor"
                    style={[styles.roleBtn, role === 'vendor' && styles.roleBtnActive]}
                    onPress={() => setRole('vendor')}
                  >
                    <Ionicons name="storefront" size={16} color={role === 'vendor' ? '#FFF' : '#57534E'} />
                    <Text style={[styles.roleBtnText, role === 'vendor' && styles.roleBtnTextActive]}>Vendor</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity
              testID="submit-btn"
              style={styles.submitBtn}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>{isLogin ? 'Login' : 'Create Account'}</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity testID="google-login-btn" style={styles.googleBtn} onPress={handleGoogleLogin}>
            <Ionicons name="logo-google" size={20} color="#1C1917" />
            <Text style={styles.googleText}>Continue with Google</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAF9' },
  scroll: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 32 },
  iconWrap: { width: 72, height: 72, borderRadius: 20, backgroundColor: '#E76F51', alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: '#E76F51', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16, elevation: 8 },
  title: { fontSize: 32, fontWeight: '800', color: '#1C1917', letterSpacing: -1 },
  subtitle: { fontSize: 16, color: '#57534E', marginTop: 8 },
  toggle: { flexDirection: 'row', backgroundColor: '#F5F5F4', borderRadius: 12, padding: 4, marginBottom: 24 },
  toggleBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  toggleActive: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 2 },
  toggleText: { fontSize: 15, fontWeight: '600', color: '#A8A29E' },
  toggleTextActive: { color: '#1C1917' },
  form: { gap: 14 },
  input: { backgroundColor: '#F5F5F4', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#1C1917', borderWidth: 1.5, borderColor: 'transparent' },
  roleSelector: { marginTop: 4 },
  roleLabel: { fontSize: 14, fontWeight: '600', color: '#57534E', marginBottom: 8 },
  roleOptions: { flexDirection: 'row', gap: 12 },
  roleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, backgroundColor: '#F5F5F4', gap: 8 },
  roleBtnActive: { backgroundColor: '#E76F51' },
  roleBtnText: { fontSize: 14, fontWeight: '600', color: '#57534E' },
  roleBtnTextActive: { color: '#FFFFFF' },
  error: { color: '#EF4444', fontSize: 13, textAlign: 'center' },
  submitBtn: { backgroundColor: '#E76F51', borderRadius: 24, paddingVertical: 16, alignItems: 'center', marginTop: 8, shadowColor: '#E76F51', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  submitText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 24 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E7E5E4' },
  dividerText: { marginHorizontal: 16, color: '#A8A29E', fontSize: 14 },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderRadius: 24, paddingVertical: 14, borderWidth: 1.5, borderColor: '#E7E5E4', gap: 12 },
  googleText: { fontSize: 16, fontWeight: '600', color: '#1C1917' },
});
