import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import api from '../../src/utils/api';
import VendorCard from '../../src/components/VendorCard';
import * as Location from 'expo-location';

// Conditionally import WebView for native only
let WebView: any = null;
if (Platform.OS !== 'web') {
  WebView = require('react-native-webview').default;
}

// ========== VENDOR DASHBOARD (shown when isVendorMode) ==========
function VendorDashboard() {
  const { user } = useAuth();
  const [vendor, setVendor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const res = await api.get('/api/vendors/my-profile');
      setVendor(res.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadProfile(); }, [loadProfile]);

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
      await api.post('/api/vendors/update-location', {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
      await loadProfile();
    } catch {} finally { setUpdating(false); }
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
      <View style={ds.header}>
        <Text style={ds.greeting}>Vendor Dashboard</Text>
        <Text style={ds.subGreeting}>{vendor.name}</Text>
      </View>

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

      <TouchableOpacity testID="update-location-btn" style={ds.locationBtn} onPress={updateLocation} disabled={updating}>
        {updating ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="location" size={20} color="#FFF" />}
        <Text style={ds.locationBtnText}>{updating ? 'Updating...' : 'Update Live Location'}</Text>
      </TouchableOpacity>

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

      {vendor.latitude !== 0 && (
        <View style={ds.locInfo}>
          <Ionicons name="navigate-outline" size={16} color="#57534E" />
          <Text style={ds.locText}>
            Location: {vendor.latitude.toFixed(4)}, {vendor.longitude.toFixed(4)}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const ds = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAF9' },
  header: { marginBottom: 20 },
  greeting: { fontSize: 28, fontWeight: '800', color: '#1C1917' },
  subGreeting: { fontSize: 16, color: '#57534E', marginTop: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 13, fontWeight: '700' },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#E76F51' },
  toggleText: { fontSize: 13, fontWeight: '600', color: '#E76F51' },
  locationBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2A9D8F', borderRadius: 16, paddingVertical: 16, marginBottom: 20 },
  locationBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#FFF', borderRadius: 16, padding: 16, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: '#F5F5F4' },
  statNum: { fontSize: 24, fontWeight: '800', color: '#1C1917' },
  statLabel: { fontSize: 12, color: '#A8A29E', fontWeight: '600' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1C1917', marginTop: 12 },
  emptyText: { fontSize: 14, color: '#A8A29E', marginTop: 4 },
  locInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F5F5F4', padding: 12, borderRadius: 12 },
  locText: { fontSize: 13, color: '#57534E' },
});

// ========== MAP HTML GENERATOR ==========
function generateMapHtml(vendors: any[], userLat: number, userLng: number): string {
  const vendorJson = JSON.stringify(vendors.map(v => ({
    vendor_id: v.vendor_id, name: v.name, latitude: v.latitude,
    longitude: v.longitude, rating: v.rating, total_reviews: v.total_reviews,
    distance_km: v.distance_km,
  })));
  return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>*{margin:0;padding:0}body{overflow:hidden}#map{width:100vw;height:100vh}
.popup-name{font-weight:700;font-size:14px;color:#1C1917}
.popup-info{font-size:12px;color:#57534E;margin-top:2px}</style>
</head><body><div id="map"></div><script>
var map=L.map('map',{zoomControl:false}).setView([${userLat},${userLng}],14);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'OpenStreetMap'}).addTo(map);
L.circleMarker([${userLat},${userLng}],{radius:8,fillColor:'#4285F4',color:'#fff',weight:3,fillOpacity:1}).addTo(map).bindPopup('<b>You are here</b>');
var vendors=${vendorJson};
vendors.forEach(function(v){
var icon=L.divIcon({className:'',html:'<div style="width:40px;height:40px;border-radius:50%;border:3px solid #E76F51;background:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 2px 8px rgba(0,0,0,0.2)">\\uD83C\\uDF5C</div>',iconSize:[40,40],iconAnchor:[20,20]});
var m=L.marker([v.latitude,v.longitude],{icon:icon}).addTo(map);
m.bindPopup('<div class="popup-name">'+v.name+'</div><div class="popup-info">\\u2B50 '+(v.rating||0).toFixed(1)+' ('+( v.total_reviews||0)+' reviews)</div>'+(v.distance_km!==undefined?'<div class="popup-info">\\uD83D\\uDCCD '+v.distance_km+' km away</div>':''));
m.on('click',function(){window.ReactNativeWebView.postMessage(JSON.stringify({type:'vendor_tap',vendor_id:v.vendor_id}))});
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
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [showMap, setShowMap] = useState(true);

  const getUserLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setUserLat(loc.coords.latitude);
        setUserLng(loc.coords.longitude);
      }
    } catch {}
  }, []);

  const loadVendors = useCallback(async () => {
    try {
      const res = await api.get(`/api/vendors/nearby?lat=${userLat}&lng=${userLng}&radius=50`);
      setVendors(res.data);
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

  const onRefresh = () => { setRefreshing(true); loadVendors(); };

  if (isVendorMode) return <VendorDashboard />;

  const mapHtml = generateMapHtml(vendors, userLat, userLng);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.greeting}>Hey, {user?.name?.split(' ')[0] || 'there'}!</Text>
          <Text style={styles.subtext}>Find street food near you</Text>
        </View>
        <TouchableOpacity testID="toggle-view-btn" style={styles.viewToggle} onPress={() => setShowMap(!showMap)}>
          <Ionicons name={showMap ? 'list' : 'map'} size={22} color="#E76F51" />
        </TouchableOpacity>
      </View>

      {showMap && (
        <View style={styles.mapWrap}>
          {Platform.OS === 'web' ? (
            <iframe
              testID="map-iframe"
              srcDoc={mapHtml}
              style={{ width: '100%', height: '100%', border: 'none', borderRadius: 16 } as any}
            />
          ) : WebView ? (
            <WebView
              testID="map-webview"
              source={{ html: mapHtml }}
              style={styles.map}
              scrollEnabled={false}
              onMessage={(event) => {
                try {
                  const data = JSON.parse(event.nativeEvent.data);
                  if (data.type === 'vendor_tap') router.push(`/vendor-detail/${data.vendor_id}` as any);
                } catch {}
              }}
            />
          ) : (
            <View style={[styles.map, { alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="map-outline" size={40} color="#A8A29E" />
              <Text style={{ color: '#A8A29E', marginTop: 8 }}>Map available on mobile</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.listSection}>
        <Text style={styles.sectionTitle}>
          {showMap ? 'Nearby' : 'All Vendors'} ({vendors.length})
        </Text>
        {loading ? (
          <ActivityIndicator size="large" color="#E76F51" style={{ marginTop: 24 }} />
        ) : vendors.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="restaurant-outline" size={40} color="#A8A29E" />
            <Text style={styles.emptyText}>No vendors found nearby</Text>
          </View>
        ) : (
          <FlatList
            data={vendors}
            keyExtractor={(item) => item.vendor_id}
            renderItem={({ item, index }) => (
              <VendorCard
                vendor={item}
                index={index}
                onFavoriteToggle={toggleFavorite}
                isFavorited={favorites.has(item.vendor_id)}
              />
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 16 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E76F51" />}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  greeting: { fontSize: 24, fontWeight: '800', color: '#1C1917' },
  subtext: { fontSize: 14, color: '#57534E', marginTop: 2 },
  viewToggle: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FDECE8', alignItems: 'center', justifyContent: 'center' },
  mapWrap: { height: 240, marginHorizontal: 16, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#E7E5E4' },
  map: { flex: 1 },
  listSection: { flex: 1, paddingHorizontal: 16, marginTop: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1C1917', marginBottom: 12 },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 15, color: '#A8A29E', marginTop: 8 },
});
