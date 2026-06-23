import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert, Platform,
  TextInput, Modal, ScrollView, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import api from '../../src/utils/api';

export default function ProfileScreen() {
  const { user, logout, isVendorMode, toggleVendorMode, refreshUser } = useAuth();
  const router = useRouter();
  const [showVendorForm, setShowVendorForm] = useState(false);
  const [vendorName, setVendorName] = useState('');
  const [vendorDesc, setVendorDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const handleLogout = async () => {
    // On web, clear localStorage before calling logout to ensure token is gone
    if (Platform.OS === 'web') {
      try { localStorage.clear(); } catch {}
    }
    await logout();
    // Navigate to auth screen - use window.location on web for reliable navigation
    if (Platform.OS === 'web') {
      window.location.href = '/auth';
    } else {
      router.replace('/auth' as any);
    }
  };

  const createVendorProfile = async () => {
    if (!vendorName.trim()) return;
    setCreating(true);
    try {
      await api.post('/api/vendors', { name: vendorName.trim(), description: vendorDesc.trim() });
      await refreshUser();
      setShowVendorForm(false);
      toggleVendorMode();
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to create profile';
      Alert.alert('Error', typeof msg === 'string' ? msg : 'Something went wrong');
    } finally { setCreating(false); }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title}>Profile</Text>

      <View style={styles.userCard}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={32} color="#E76F51" />
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{user?.name || 'User'}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <View style={[styles.roleBadge, { backgroundColor: user?.role === 'vendor' ? '#E0F2F1' : '#FDECE8' }]}>
            <Text style={[styles.roleText, { color: user?.role === 'vendor' ? '#2A9D8F' : '#E76F51' }]}>
              {user?.role === 'vendor' ? 'Vendor' : 'Customer'}
            </Text>
          </View>
        </View>
      </View>

      {user?.role === 'vendor' && (
        <TouchableOpacity testID="vendor-mode-toggle" style={styles.menuItem} onPress={() => {
          toggleVendorMode();
          // Navigate to Home tab after mode switch so user sees the new view
          setTimeout(() => router.replace('/(tabs)' as any), 100);
        }}>
          <View style={styles.menuItemLeft}>
            <View style={[styles.menuIcon, { backgroundColor: '#E0F2F1' }]}>
              <Ionicons name="swap-horizontal" size={20} color="#2A9D8F" />
            </View>
            <Text style={styles.menuItemText}>
              {isVendorMode ? 'Switch to Customer Mode' : 'Switch to Vendor Mode'}
            </Text>
          </View>
          <View style={[styles.modeBadge, { backgroundColor: isVendorMode ? '#D1FAE5' : '#FDECE8' }]}>
            <Text style={[styles.modeText, { color: isVendorMode ? '#065F46' : '#E76F51' }]}>
              {isVendorMode ? 'Vendor' : 'Customer'}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {user?.role === 'customer' && (
        <TouchableOpacity testID="become-vendor-btn" style={styles.menuItem} onPress={() => setShowVendorForm(true)}>
          <View style={styles.menuItemLeft}>
            <View style={[styles.menuIcon, { backgroundColor: '#FDECE8' }]}>
              <Ionicons name="storefront" size={20} color="#E76F51" />
            </View>
            <Text style={styles.menuItemText}>Become a Vendor</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#A8A29E" />
        </TouchableOpacity>
      )}

      <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color="#EF4444" />
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>

      {/* Vendor Profile Creation Modal */}
      <Modal visible={showVendorForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Vendor Profile</Text>
              <TouchableOpacity testID="close-vendor-form" onPress={() => setShowVendorForm(false)}>
                <Ionicons name="close" size={24} color="#57534E" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={styles.fieldLabel}>Cart / Business Name</Text>
              <TextInput
                testID="vendor-name-input"
                style={styles.input}
                placeholder="e.g., Sharma Ji Momos"
                value={vendorName}
                onChangeText={setVendorName}
                placeholderTextColor="#A8A29E"
              />
              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                testID="vendor-desc-input"
                style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
                placeholder="Tell customers about your food..."
                value={vendorDesc}
                onChangeText={setVendorDesc}
                multiline
                placeholderTextColor="#A8A29E"
              />
              <TouchableOpacity testID="create-vendor-btn" style={styles.createBtn} onPress={createVendorProfile} disabled={creating}>
                <Text style={styles.createBtnText}>{creating ? 'Creating...' : 'Create Profile'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9', padding: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1917', marginBottom: 20 },
  userCard: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#F5F5F4', marginBottom: 24, alignItems: 'center' },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FDECE8', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  userInfo: { flex: 1 },
  userName: { fontSize: 18, fontWeight: '700', color: '#1C1917' },
  userEmail: { fontSize: 14, color: '#57534E', marginTop: 2 },
  roleBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginTop: 6 },
  roleText: { fontSize: 12, fontWeight: '700' },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#F5F5F4', marginBottom: 12 },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  menuItemText: { fontSize: 15, fontWeight: '600', color: '#1C1917' },
  modeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  modeText: { fontSize: 12, fontWeight: '700' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#FEE2E2', borderRadius: 14, paddingVertical: 16, marginTop: 24 },
  logoutText: { fontSize: 16, fontWeight: '700', color: '#EF4444' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '70%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1C1917' },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: '#57534E', marginBottom: 6 },
  input: { backgroundColor: '#F5F5F4', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#1C1917', marginBottom: 16 },
  createBtn: { backgroundColor: '#E76F51', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  createBtnText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
});
