import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Platform, Modal,
  TextInput, ScrollView, Linking, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import api from '../../src/utils/api';
import VendorCard from '../../src/components/VendorCard';
import * as Location from 'expo-location';

let WebView: any = null;
if (Platform.OS !== 'web') {
  WebView = require('react-native-webview').default;
}

// ========== AI FEEDBACK MODAL ==========
function AIFeedbackModal({ visible, onClose, vendorId }: { visible: boolean; onClose: () => void; vendorId: string }) {
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    setFeedback('');
    try {
      const res = await api.post(`/api/vendors/${vendorId}/ai-feedback`);
      setFeedback(res.data.feedback);
    } catch (err: any) {
      const detail = err?.response?.data?.detail || 'Failed to generate feedback. Please try again.';
      setFeedback(typeof detail === 'string' ? detail : 'Something went wrong. Please try again.');
    }
    finally { setLoading(false); }
  };

  useEffect(() => { if (visible && vendorId) generate(); }, [visible, vendorId]);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={aim.overlay}>
        <View style={aim.content}>
          <View style={aim.header}>
            <View style={aim.headerLeft}>
              <Ionicons name="analytics" size={24} color="#E76F51" />
              <Text style={aim.title}>AI Growth Report</Text>
            </View>
            <TouchableOpacity testID="close-ai-feedback" onPress={onClose}>
              <Ionicons name="close" size={24} color="#57534E" />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {loading ? (
              <View style={aim.loadWrap}>
                <ActivityIndicator size="large" color="#E76F51" />
                <Text style={aim.loadText}>Analyzing your business...</Text>
              </View>
            ) : (
              <Text style={aim.feedbackText}>{feedback}</Text>
            )}
          </ScrollView>
          {!loading && (
            <TouchableOpacity testID="regenerate-ai-feedback" style={aim.regenBtn} onPress={generate}>
              <Ionicons name="refresh" size={18} color="#FFF" />
              <Text style={aim.regenText}>Regenerate Report</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}
const aim = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  content: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 20, fontWeight: '700', color: '#1C1917' },
  loadWrap: { alignItems: 'center', paddingVertical: 40 },
  loadText: { fontSize: 14, color: '#57534E', marginTop: 12 },
  feedbackText: { fontSize: 14, color: '#1C1917', lineHeight: 22 },
  regenBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2A9D8F', borderRadius: 14, paddingVertical: 14, marginTop: 12 },
  regenText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
});

// ========== VENDOR DASHBOARD ==========
function VendorDashboard() {
  const { user } = useAuth();
  const router = useRouter();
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

  if (loading) return <View style={ds.center}><ActivityIndicator size="large" color="#E76F51" /></View>;
  if (!vendor) return (
    <View style={ds.center}>
      <Ionicons name="storefront-outline" size={48} color="#A8A29E" />
      <Text style={ds.emptyTitle}>No Vendor Profile</Text>
      <Text style={ds.emptyText}>Create one from the Profile tab</Text>
    </View>
  );

  return (
    <SafeAreaView style={ds.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={ds.header}>
          <Text style={ds.greeting}>Vendor Dashboard</Text>
          <Text style={ds.subGreeting}>{vendor.name}</Text>
          {vendor.is_promoted && (
            <View style={ds.promotedBadge}>
              <Ionicons name="trophy" size={14} color="#92400E" />
              <Text style={ds.promotedText}>Promoted</Text>
            </View>
          )}
        </View>

        {/* Status */}
        <View style={ds.statusRow}>
          <View style={[ds.statusBadge, { backgroundColor: vendor.is_active ? '#D1FAE5' : '#FEE2E2' }]}>
            <View style={[ds.statusDot, { backgroundColor: vendor.is_active ? '#10B981' : '#EF4444' }]} />
            <Text style={[ds.statusText, { color: vendor.is_active ? '#065F46' : '#991B1B' }]}>
              {vendor.is_active ? 'Active' : 'Inactive'}
            </Text>
          </View>
          <TouchableOpacity testID="toggle-active-btn" style={ds.toggleBtn} onPress={toggleActive}>
            <Ionicons name={vendor.is_active ? 'eye-off' : 'eye'} size={18} color="#E76F51" />
            <Text style={ds.toggleText}>{vendor.is_active ? 'Go Offline' : 'Go Live'}</Text>
          </TouchableOpacity>
        </View>

        {/* Location Update */}
        <TouchableOpacity testID="update-location-btn" style={ds.locationBtn} onPress={updateLocation} disabled={updating}>
          {updating ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="location" size={20} color="#FFF" />}
          <Text style={ds.locationBtnText}>{updating ? 'Updating...' : 'Update Live Location'}</Text>
        </TouchableOpacity>

        {/* Address Display/Edit */}
        <View style={ds.addressSection}>
          <View style={ds.addressHeader}>
            <Ionicons name="navigate-outline" size={18} color="#57534E" />
            <Text style={ds.addressLabel}>Address</Text>
            <TouchableOpacity testID="edit-address-btn" onPress={() => setEditingAddress(!editingAddress)}>
              <Ionicons name={editingAddress ? 'checkmark' : 'pencil'} size={18} color="#2A9D8F" />
            </TouchableOpacity>
          </View>
          {editingAddress ? (
            <View>
              <TextInput
                testID="address-input"
                style={ds.addressInput}
                value={address}
                onChangeText={setAddress}
                placeholder="Enter your address..."
                placeholderTextColor="#A8A29E"
                multiline
              />
              <TouchableOpacity testID="save-address-btn" style={ds.saveAddrBtn} onPress={saveAddress}>
                <Text style={ds.saveAddrText}>Save Address</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={ds.addressText}>{address || 'Tap "Update Live Location" to set address'}</Text>
          )}
          {vendor.latitude !== 0 && (
            <Text style={ds.coordsText}>
              GPS: {vendor.latitude.toFixed(4)}, {vendor.longitude.toFixed(4)}
            </Text>
          )}
        </View>

        {/* Stats */}
        <View style={ds.statsRow}>
          <View style={ds.statCard}>
            <Ionicons name="eye-outline" size={24} color="#E76F51" />
            <Text style={ds.statNum}>{vendor.total_views || 0}</Text>
            <Text style={ds.statLabel}>Views</Text>
          </View>
          <View style={ds.statCard}>
            <Ionicons name="star-outline" size={24} color="#F59E0B" />
            <Text style={ds.statNum}>{(vendor.rating || 0).toFixed(1)}</Text>
            <Text style={ds.statLabel}>Rating</Text>
          </View>
          <View style={ds.statCard}>
            <Ionicons name="chatbubble-outline" size={24} color="#2A9D8F" />
            <Text style={ds.statNum}>{vendor.total_reviews || 0}</Text>
            <Text style={ds.statLabel}>Reviews</Text>
          </View>
        </View>

        {/* AI Feedback */}
        <TouchableOpacity testID="ai-feedback-btn" style={ds.aiBtn} onPress={() => setShowAIFeedback(true)}>
          <Ionicons name="analytics" size={22} color="#FFF" />
          <View style={{ flex: 1 }}>
            <Text style={ds.aiBtnTitle}>AI Growth Report</Text>
            <Text style={ds.aiBtnSub}>Get AI-powered insights to grow your business</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#FFF" />
        </TouchableOpacity>

        {/* Promote */}
        {!vendor.is_promoted && (
          <TouchableOpacity testID="promote-btn" style={ds.promoteBtn} onPress={handlePromote} disabled={promoting}>
            <Ionicons name="trophy" size={22} color="#92400E" />
            <View style={{ flex: 1 }}>
              <Text style={ds.promoteBtnTitle}>Promote Your Cart</Text>
              <Text style={ds.promoteBtnSub}>Get featured at top of search results</Text>
            </View>
            <View style={ds.priceBadge}>
              <Text style={ds.priceText}>{promoting ? '...' : '₹499/mo'}</Text>
            </View>
          </TouchableOpacity>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
      <AIFeedbackModal visible={showAIFeedback} onClose={() => setShowAIFeedback(false)} vendorId={vendor?.vendor_id || ''} />
    </SafeAreaView>
  );
}

const ds = StyleSheet.create({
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

// ========== MAP HTML GENERATOR ==========
function generateMapHtml(vendors: any[], userLat: number, userLng: number): string {
  const vendorJson = JSON.stringify(vendors.map(v => ({
    vendor_id: v.vendor_id, name: v.name, latitude: v.latitude,
    longitude: v.longitude, rating: v.rating, total_reviews: v.total_reviews,
    distance_km: v.distance_km, is_promoted: v.is_promoted,
  })));
  return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>*{margin:0;padding:0}body{overflow:hidden}#map{width:100vw;height:100vh}
.popup-name{font-weight:700;font-size:14px;color:#1C1917}
.popup-info{font-size:12px;color:#57534E;margin-top:2px}
.promoted{color:#F59E0B;font-weight:700;font-size:11px}</style>
</head><body><div id="map"></div><script>
var map=L.map('map',{zoomControl:false}).setView([${userLat},${userLng}],14);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'OSM'}).addTo(map);
L.circleMarker([${userLat},${userLng}],{radius:8,fillColor:'#4285F4',color:'#fff',weight:3,fillOpacity:1}).addTo(map).bindPopup('<b>You are here</b>');
var vendors=${vendorJson};
vendors.forEach(function(v){
var color=v.is_promoted?'#F59E0B':'#E76F51';
var icon=L.divIcon({className:'',html:'<div style="width:40px;height:40px;border-radius:50%;border:3px solid '+color+';background:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 2px 8px rgba(0,0,0,0.2)">\\uD83C\\uDF5C</div>',iconSize:[40,40],iconAnchor:[20,20]});
var m=L.marker([v.latitude,v.longitude],{icon:icon}).addTo(map);
m.bindPopup('<div class="popup-name">'+v.name+'</div>'+(v.is_promoted?'<div class="promoted">\\u2B50 Promoted</div>':'')+'<div class="popup-info">\\u2B50 '+(v.rating||0).toFixed(1)+' ('+( v.total_reviews||0)+' reviews)</div>'+(v.distance_km!==undefined?'<div class="popup-info">\\uD83D\\uDCCD '+v.distance_km+' km</div>':''));
m.on('click',function(){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'vendor_tap',vendor_id:v.vendor_id}));window.parent&&window.parent.postMessage(JSON.stringify({type:'vendor_tap',vendor_id:v.vendor_id}),'*')});
});
</script></body></html>`;
}

// ========== CUSTOMER HOME SCREEN ==========
export default function HomeScreen() {
  const { user, isVendorMode } = useAuth();
  const router = useRouter();
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userLat, setUserLat] = useState(28.6139);
  const [userLng, setUserLng] = useState(77.2090);
  const [userAddress, setUserAddress] = useState('');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [showMap, setShowMap] = useState(true);
  const [fullScreenMap, setFullScreenMap] = useState(false);

  const getUserLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setUserLat(loc.coords.latitude);
        setUserLng(loc.coords.longitude);
        try {
          const results = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
          if (results[0]) {
            const r = results[0];
            setUserAddress([r.name, r.street, r.city].filter(Boolean).join(', '));
          }
        } catch {}
      }
    } catch {}
  }, []);

  const loadVendors = useCallback(async () => {
    try {
      const res = await api.get(`/api/vendors/nearby?lat=${userLat}&lng=${userLng}&radius=50`);
      const sorted = res.data.sort((a: any, b: any) => {
        if (a.is_promoted && !b.is_promoted) return -1;
        if (!a.is_promoted && b.is_promoted) return 1;
        return 0;
      });
      setVendors(sorted);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, [userLat, userLng]);

  const loadFavorites = useCallback(async () => {
    try {
      const res = await api.get('/api/favorites');
      setFavorites(new Set(res.data.map((v: any) => v.vendor_id)));
    } catch {}
  }, []);

  useEffect(() => { getUserLocation(); }, [getUserLocation]);
  useEffect(() => { loadVendors(); loadFavorites(); }, [loadVendors, loadFavorites]);

  // Listen for iframe messages (map marker clicks on web)
  useEffect(() => {
    if (Platform.OS === 'web') {
      const handler = (event: any) => {
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (data?.type === 'vendor_tap') router.push(`/vendor-detail/${data.vendor_id}` as any);
        } catch {}
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }
  }, [router]);

  const toggleFavorite = async (vendorId: string) => {
    try {
      const res = await api.post(`/api/favorites/${vendorId}`);
      setFavorites(prev => {
        const next = new Set(prev);
        res.data.favorited ? next.add(vendorId) : next.delete(vendorId);
        return next;
      });
    } catch {}
  };

  const onRefresh = () => { setRefreshing(true); getUserLocation(); loadVendors(); loadFavorites(); };

  if (isVendorMode) return <VendorDashboard />;

  const mapHtml = generateMapHtml(vendors, userLat, userLng);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Hey, {user?.name?.split(' ')[0] || 'there'}!</Text>
          {userAddress ? (
            <View style={styles.addressRow}>
              <Ionicons name="location" size={14} color="#E76F51" />
              <Text style={styles.addressText} numberOfLines={1}>{userAddress}</Text>
            </View>
          ) : (
            <Text style={styles.subtext}>Find street food near you</Text>
          )}
        </View>
        <TouchableOpacity testID="toggle-view-btn" style={styles.viewToggle} onPress={() => setShowMap(!showMap)}>
          <Ionicons name={showMap ? 'list' : 'map'} size={22} color="#E76F51" />
        </TouchableOpacity>
      </View>

      {showMap && (
        <View style={styles.mapWrap}>
          {Platform.OS === 'web' ? (
            <iframe
              srcDoc={mapHtml}
              style={{ width: '100%', height: '100%', border: 'none', borderRadius: 16 } as any}
            />
          ) : WebView ? (
            <WebView source={{ html: mapHtml }} style={styles.map} scrollEnabled={false}
              onMessage={(event) => {
                try { const d = JSON.parse(event.nativeEvent.data); if (d.type === 'vendor_tap') router.push(`/vendor-detail/${d.vendor_id}` as any); } catch {}
              }}
            />
          ) : null}
          <TouchableOpacity testID="fullscreen-map-btn" style={styles.fullscreenBtn} onPress={() => setFullScreenMap(true)}>
            <Ionicons name="expand" size={18} color="#1C1917" />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.listSection}>
        <Text style={styles.sectionTitle}>Nearby ({vendors.length})</Text>
        {loading ? (
          <ActivityIndicator size="large" color="#E76F51" style={{ marginTop: 24 }} />
        ) : vendors.length === 0 ? (
          <View style={styles.emptyState}><Ionicons name="restaurant-outline" size={40} color="#A8A29E" /><Text style={styles.emptyText}>No vendors found nearby</Text></View>
        ) : (
          <FlatList data={vendors} keyExtractor={(item) => item.vendor_id}
            renderItem={({ item, index }) => <VendorCard vendor={item} index={index} onFavoriteToggle={toggleFavorite} isFavorited={favorites.has(item.vendor_id)} />}
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E76F51" />}
          />
        )}
      </View>

      {/* Full Screen Map Modal */}
      <Modal visible={fullScreenMap} animationType="slide">
        <View style={{ flex: 1 }}>
          <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }} edges={['top']}>
            <TouchableOpacity testID="close-fullscreen-map" style={styles.closeMapBtn} onPress={() => setFullScreenMap(false)}>
              <Ionicons name="close" size={24} color="#1C1917" />
            </TouchableOpacity>
          </SafeAreaView>
          {Platform.OS === 'web' ? (
            <iframe srcDoc={mapHtml} style={{ width: '100%', height: '100%', border: 'none' } as any} />
          ) : WebView ? (
            <WebView source={{ html: mapHtml }} style={{ flex: 1 }}
              onMessage={(event) => {
                try { const d = JSON.parse(event.nativeEvent.data); if (d.type === 'vendor_tap') { setFullScreenMap(false); router.push(`/vendor-detail/${d.vendor_id}` as any); } } catch {}
              }}
            />
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  greeting: { fontSize: 24, fontWeight: '800', color: '#1C1917' },
  subtext: { fontSize: 14, color: '#57534E', marginTop: 2 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  addressText: { fontSize: 13, color: '#57534E', flex: 1 },
  viewToggle: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FDECE8', alignItems: 'center', justifyContent: 'center' },
  mapWrap: { height: 240, marginHorizontal: 16, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#E7E5E4', position: 'relative' },
  map: { flex: 1 },
  fullscreenBtn: { position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  closeMapBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', margin: 12, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  listSection: { flex: 1, paddingHorizontal: 16, marginTop: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1C1917', marginBottom: 12 },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 15, color: '#A8A29E', marginTop: 8 },
});
