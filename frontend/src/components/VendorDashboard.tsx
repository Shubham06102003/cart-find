import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, TextInput, ScrollView,
  Platform, Linking, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import * as Location from 'expo-location';
import AIFeedbackModal from './AIFeedbackModal';

export default function VendorDashboard() {
  const { user } = useAuth();
  const [vendor, setVendor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [address, setAddress] = useState('');
  const [editingAddress, setEditingAddress] = useState(false);
  const [showAIFeedback, setShowAIFeedback] = useState(false);
  const [promoting, setPromoting] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const res = await api.get('/api/vendors/my-profile');
      setVendor(res.data);
      setAddress(res.data.address || '');
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  // Check for payment return
  useEffect(() => {
    if (Platform.OS === 'web') {
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get('session_id');
      const status = params.get('payment_status');
      if (sessionId && status === 'success') {
        pollPaymentStatus(sessionId);
        window.history.replaceState(null, '', window.location.pathname);
      }
    }
  }, []);

  const pollPaymentStatus = async (sessionId: string, attempts = 0) => {
    if (attempts >= 5) return;
    try {
      const res = await api.get(`/api/payments/status/${sessionId}`);
      if (res.data.payment_status === 'paid') {
        loadProfile();
        return;
      }
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), 2000);
    } catch {}
  };

  const toggleActive = async () => {
    try {
      const res = await api.post('/api/vendors/toggle-active');
      setVendor((prev: any) => prev ? { ...prev, is_active: res.data.is_active } : prev);
    } catch {}
  };

  const updateLocation = async () => {
    setUpdating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setUpdating(false); return; }
      const loc = await Location.getCurrentPositionAsync({});
      let addr = '';
      try {
        const results = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        if (results[0]) {
          const r = results[0];
          addr = [r.name, r.street, r.city, r.region, r.postalCode].filter(Boolean).join(', ');
        }
      } catch {}
      await api.post('/api/vendors/update-location', {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        address: addr,
      });
      setAddress(addr);
      await loadProfile();
    } catch {} finally { setUpdating(false); }
  };

  const saveAddress = async () => {
    try {
      await api.put('/api/vendors/update-address', { address });
      setEditingAddress(false);
    } catch {}
  };

  const handlePromote = async () => {
    setPromoting(true);
    try {
      const origin = Platform.OS === 'web' ? window.location.origin : '';
      const res = await api.post('/api/payments/promote', { origin_url: origin });
      if (res.data.checkout_url) {
        if (Platform.OS === 'web') {
          window.location.href = res.data.checkout_url;
        } else {
          Linking.openURL(res.data.checkout_url);
        }
      }
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Payment service unavailable';
      Alert.alert('Error', typeof msg === 'string' ? msg : 'Something went wrong');
    } finally { setPromoting(false); }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#E76F51" /></View>;
  if (!vendor) return (
    <View style={styles.center}>
      <Ionicons name="storefront-outline" size={48} color="#A8A29E" />
      <Text style={styles.emptyTitle}>No Vendor Profile</Text>
      <Text style={styles.emptyText}>Create one from the Profile tab</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.greeting}>Vendor Dashboard</Text>
          <Text style={styles.subGreeting}>{vendor.name}</Text>
          {vendor.is_promoted && (
            <View style={styles.promotedBadge}>
              <Ionicons name="trophy" size={14} color="#92400E" />
              <Text style={styles.promotedText}>Promoted</Text>
            </View>
          )}
        </View>

        {/* Status */}
        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, { backgroundColor: vendor.is_active ? '#D1FAE5' : '#FEE2E2' }]}>
            <View style={[styles.statusDot, { backgroundColor: vendor.is_active ? '#10B981' : '#EF4444' }]} />
            <Text style={[styles.statusText, { color: vendor.is_active ? '#065F46' : '#991B1B' }]}>
              {vendor.is_active ? 'Active' : 'Inactive'}
            </Text>
          </View>
          <TouchableOpacity testID="toggle-active-btn" style={styles.toggleBtn} onPress={toggleActive}>
            <Ionicons name={vendor.is_active ? 'eye-off' : 'eye'} size={18} color="#E76F51" />
            <Text style={styles.toggleText}>{vendor.is_active ? 'Go Offline' : 'Go Live'}</Text>
          </TouchableOpacity>
        </View>

        {/* Location Update */}
        <TouchableOpacity testID="update-location-btn" style={styles.locationBtn} onPress={updateLocation} disabled={updating}>
          {updating ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="location" size={20} color="#FFF" />}
          <Text style={styles.locationBtnText}>{updating ? 'Updating...' : 'Update Live Location'}</Text>
        </TouchableOpacity>

        {/* Address Display/Edit */}
        <View style={styles.addressSection}>
          <View style={styles.addressHeader}>
            <Ionicons name="navigate-outline" size={18} color="#57534E" />
            <Text style={styles.addressLabel}>Address</Text>
            <TouchableOpacity testID="edit-address-btn" onPress={() => setEditingAddress(!editingAddress)}>
              <Ionicons name={editingAddress ? 'checkmark' : 'pencil'} size={18} color="#2A9D8F" />
            </TouchableOpacity>
          </View>
          {editingAddress ? (
            <View>
              <TextInput
                testID="address-input"
                style={styles.addressInput}
                value={address}
                onChangeText={setAddress}
                placeholder="Enter your address..."
                placeholderTextColor="#A8A29E"
                multiline
              />
              <TouchableOpacity testID="save-address-btn" style={styles.saveAddrBtn} onPress={saveAddress}>
                <Text style={styles.saveAddrText}>Save Address</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.addressText}>{address || 'Tap "Update Live Location" to set address'}</Text>
          )}
          {vendor.latitude !== 0 && (
            <Text style={styles.coordsText}>
              GPS: {vendor.latitude.toFixed(4)}, {vendor.longitude.toFixed(4)}
            </Text>
          )}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="eye-outline" size={24} color="#E76F51" />
            <Text style={styles.statNum}>{vendor.total_views || 0}</Text>
            <Text style={styles.statLabel}>Views</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="star-outline" size={24} color="#F59E0B" />
            <Text style={styles.statNum}>{(vendor.rating || 0).toFixed(1)}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="chatbubble-outline" size={24} color="#2A9D8F" />
            <Text style={styles.statNum}>{vendor.total_reviews || 0}</Text>
            <Text style={styles.statLabel}>Reviews</Text>
          </View>
        </View>

        {/* AI Feedback */}
        <TouchableOpacity testID="ai-feedback-btn" style={styles.aiBtn} onPress={() => setShowAIFeedback(true)}>
          <Ionicons name="analytics" size={22} color="#FFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.aiBtnTitle}>AI Growth Report</Text>
            <Text style={styles.aiBtnSub}>Get AI-powered insights to grow your business</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#FFF" />
        </TouchableOpacity>

        {/* Promote */}
        {!vendor.is_promoted && (
          <TouchableOpacity testID="promote-btn" style={styles.promoteBtn} onPress={handlePromote} disabled={promoting}>
            <Ionicons name="trophy" size={22} color="#92400E" />
            <View style={{ flex: 1 }}>
              <Text style={styles.promoteBtnTitle}>Promote Your Cart</Text>
              <Text style={styles.promoteBtnSub}>Get featured at top of search results</Text>
            </View>
            <View style={styles.priceBadge}>
              <Text style={styles.priceText}>{promoting ? '...' : '\u20B9499/mo'}</Text>
            </View>
          </TouchableOpacity>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
      <AIFeedbackModal visible={showAIFeedback} onClose={() => setShowAIFeedback(false)} vendorId={vendor?.vendor_id || ''} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAF9' },
  header: { marginBottom: 16 },
  greeting: { fontSize: 28, fontWeight: '800', color: '#1C1917' },
  subGreeting: { fontSize: 16, color: '#57534E', marginTop: 4 },
  promotedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FEF3C7', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginTop: 6 },
  promotedText: { fontSize: 12, fontWeight: '700', color: '#92400E' },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 13, fontWeight: '700' },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#E76F51' },
  toggleText: { fontSize: 13, fontWeight: '600', color: '#E76F51' },
  locationBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2A9D8F', borderRadius: 16, paddingVertical: 16, marginBottom: 12 },
  locationBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  addressSection: { backgroundColor: '#FFF', borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#F5F5F4' },
  addressHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  addressLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: '#1C1917' },
  addressText: { fontSize: 14, color: '#57534E', lineHeight: 20 },
  addressInput: { backgroundColor: '#F5F5F4', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1C1917', minHeight: 50, textAlignVertical: 'top' },
  saveAddrBtn: { backgroundColor: '#2A9D8F', borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 8 },
  saveAddrText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  coordsText: { fontSize: 12, color: '#A8A29E', marginTop: 6 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: '#FFF', borderRadius: 14, padding: 14, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: '#F5F5F4' },
  statNum: { fontSize: 22, fontWeight: '800', color: '#1C1917' },
  statLabel: { fontSize: 11, color: '#A8A29E', fontWeight: '600' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1C1917', marginTop: 12 },
  emptyText: { fontSize: 14, color: '#A8A29E', marginTop: 4 },
  aiBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#E76F51', borderRadius: 16, padding: 16, marginBottom: 12 },
  aiBtnTitle: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  aiBtnSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  promoteBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FEF3C7', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1.5, borderColor: '#F59E0B' },
  promoteBtnTitle: { fontSize: 16, fontWeight: '700', color: '#92400E' },
  promoteBtnSub: { fontSize: 12, color: '#A16207', marginTop: 2 },
  priceBadge: { backgroundColor: '#F59E0B', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  priceText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
});
