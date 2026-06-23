import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, FlatList,
  TouchableOpacity, ActivityIndicator, Modal,
  ScrollView, KeyboardAvoidingView, Platform, Switch, Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import api from '../../src/utils/api';
import VendorCard from '../../src/components/VendorCard';
import * as ImagePicker from 'expo-image-picker';

// ========== VENDOR MENU MANAGEMENT ==========
function VendorMenuManager() {
  const [vendor, setVendor] = useState<any>(null);
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState({ name: '', price: '', category: 'snack', is_veg: true, description: '', image: '' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const vRes = await api.get('/api/vendors/my-profile');
      setVendor(vRes.data);
      const mRes = await api.get(`/api/vendors/${vRes.data.vendor_id}/menu`);
      setMenuItems(mRes.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => {
    setEditItem(null);
    setForm({ name: '', price: '', category: 'snack', is_veg: true, description: '', image: '' });
    setShowModal(true);
  };

  const openEdit = (item: any) => {
    setEditItem(item);
    setForm({ name: item.name, price: String(item.price), category: item.category, is_veg: item.is_veg, description: item.description || '', image: item.image || '' });
    setShowModal(true);
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      setForm(p => ({ ...p, image: `data:image/jpeg;base64,${result.assets[0].base64}` }));
    }
  };

  const saveItem = async () => {
    if (!form.name.trim() || !form.price.trim()) return;
    const body = { ...form, price: parseFloat(form.price) };
    try {
      if (editItem) {
        await api.put(`/api/menu/${editItem.item_id}`, body);
      } else {
        await api.post(`/api/vendors/${vendor.vendor_id}/menu`, body);
      }
      setShowModal(false);
      load();
    } catch {}
  };

  const deleteItem = async (itemId: string) => {
    try {
      await api.delete(`/api/menu/${itemId}`);
      setMenuItems(prev => prev.filter(i => i.item_id !== itemId));
    } catch {}
  };

  if (loading) return <View style={ms.center}><ActivityIndicator size="large" color="#E76F51" /></View>;
  if (!vendor) return (
    <View style={ms.center}>
      <Ionicons name="restaurant-outline" size={48} color="#A8A29E" />
      <Text style={ms.emptyTitle}>No Vendor Profile</Text>
    </View>
  );

  return (
    <SafeAreaView style={ms.container} edges={['top']}>
      <View style={ms.header}>
        <Text style={ms.title}>Menu Management</Text>
        <TouchableOpacity testID="add-menu-item-btn" style={ms.addBtn} onPress={openAdd}>
          <Ionicons name="add" size={22} color="#FFF" />
          <Text style={ms.addBtnText}>Add Item</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={menuItems}
        keyExtractor={(item) => item.item_id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load().finally(() => setRefreshing(false)); }} tintColor="#E76F51" />}
        renderItem={({ item }) => (
          <View style={ms.menuCard} testID={`menu-item-${item.item_id}`}>
            {item.image ? (
              <Image source={{ uri: item.image }} style={ms.menuThumb} />
            ) : (
              <View style={ms.menuThumbPlaceholder}>
                <Ionicons name="fast-food-outline" size={22} color="#A8A29E" />
              </View>
            )}
            <View style={ms.menuInfo}>
              <View style={ms.menuNameRow}>
                <View style={[ms.vegBadge, { backgroundColor: item.is_veg ? '#D1FAE5' : '#FEE2E2', borderColor: item.is_veg ? '#10B981' : '#EF4444' }]}>
                  <Text style={[ms.vegText, { color: item.is_veg ? '#065F46' : '#991B1B' }]}>
                    {item.is_veg ? 'VEG' : 'NON-VEG'}
                  </Text>
                </View>
                <Text style={ms.menuName} numberOfLines={1}>{item.name}</Text>
              </View>
              <Text style={ms.menuPrice}>₹{item.price}</Text>
              {item.description ? <Text style={ms.menuDesc} numberOfLines={1}>{item.description}</Text> : null}
            </View>
            <View style={ms.menuActions}>
              <TouchableOpacity testID={`edit-menu-${item.item_id}`} onPress={() => openEdit(item)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="pencil" size={18} color="#2A9D8F" />
              </TouchableOpacity>
              <TouchableOpacity testID={`delete-menu-${item.item_id}`} onPress={() => deleteItem(item.item_id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="trash" size={18} color="#EF4444" />
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={ms.center}>
            <Text style={ms.emptyTitle}>No menu items yet</Text>
            <Text style={ms.emptyText}>{'Tap "Add Item" to get started'}</Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 16 }}
      />

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={ms.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.modalContent}>
            <View style={ms.modalHeader}>
              <Text style={ms.modalTitle}>{editItem ? 'Edit Item' : 'Add Item'}</Text>
              <TouchableOpacity testID="close-modal-btn" onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color="#57534E" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <TextInput testID="menu-name-input" style={ms.input} placeholder="Item Name" value={form.name} onChangeText={t => setForm(p => ({ ...p, name: t }))} placeholderTextColor="#A8A29E" />
              <TextInput testID="menu-price-input" style={ms.input} placeholder="Price (₹)" value={form.price} onChangeText={t => setForm(p => ({ ...p, price: t }))} keyboardType="numeric" placeholderTextColor="#A8A29E" />
              <TextInput testID="menu-desc-input" style={[ms.input, { height: 80 }]} placeholder="Description" value={form.description} onChangeText={t => setForm(p => ({ ...p, description: t }))} multiline placeholderTextColor="#A8A29E" />
              <TouchableOpacity testID="pick-image-btn" style={ms.imgPickBtn} onPress={pickImage}>
                {form.image ? (
                  <Image source={{ uri: form.image }} style={ms.imgPreview} />
                ) : (
                  <View style={ms.imgPlaceholder}>
                    <Ionicons name="camera" size={24} color="#A8A29E" />
                    <Text style={ms.imgPlaceholderText}>Add Photo</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TextInput testID="menu-category-input" style={ms.input} placeholder="Category" value={form.category} onChangeText={t => setForm(p => ({ ...p, category: t }))} placeholderTextColor="#A8A29E" />
              <View style={ms.switchRow}>
                <Text style={ms.switchLabel}>Vegetarian</Text>
                <Switch testID="veg-toggle" value={form.is_veg} onValueChange={v => setForm(p => ({ ...p, is_veg: v }))} trackColor={{ true: '#10B981', false: '#E7E5E4' }} thumbColor="#FFF" />
              </View>
              <TouchableOpacity testID="save-menu-item-btn" style={ms.saveBtn} onPress={saveItem}>
                <Text style={ms.saveBtnText}>Save Item</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const ms = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#1C1917' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E76F51', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  addBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  menuCard: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#F5F5F4', alignItems: 'center' },
  menuThumb: { width: 52, height: 52, borderRadius: 10, marginRight: 12 },
  menuThumbPlaceholder: { width: 52, height: 52, borderRadius: 10, marginRight: 12, backgroundColor: '#F5F5F4', alignItems: 'center', justifyContent: 'center' },
  menuInfo: { flex: 1 },
  menuNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vegBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  vegText: { fontSize: 9, fontWeight: '800' },
  menuName: { fontSize: 15, fontWeight: '600', color: '#1C1917', flex: 1 },
  menuPrice: { fontSize: 15, fontWeight: '700', color: '#E76F51', marginTop: 4 },
  menuDesc: { fontSize: 12, color: '#A8A29E', marginTop: 2 },
  menuActions: { flexDirection: 'row', gap: 16, marginLeft: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#1C1917', marginTop: 8 },
  emptyText: { fontSize: 14, color: '#A8A29E', marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1C1917' },
  input: { backgroundColor: '#F5F5F4', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#1C1917', marginBottom: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingHorizontal: 4 },
  switchLabel: { fontSize: 16, fontWeight: '600', color: '#1C1917' },
  saveBtn: { backgroundColor: '#E76F51', borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  saveBtnText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  imgPickBtn: { marginBottom: 12, borderRadius: 12, overflow: 'hidden' },
  imgPreview: { width: '100%', height: 120, borderRadius: 12 },
  imgPlaceholder: { width: '100%', height: 100, backgroundColor: '#F5F5F4', borderRadius: 12, borderWidth: 1.5, borderColor: '#E7E5E4', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  imgPlaceholderText: { fontSize: 13, color: '#A8A29E', marginTop: 4 },
});

// ========== CUSTOMER EXPLORE/SEARCH ==========
export default function ExploreScreen() {
  const { isVendorMode } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [vendors, setVendors] = useState<any[]>([]);
  const [menuResults, setMenuResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [allVendors, setAllVendors] = useState<any[]>([]);
  const [initLoading, setInitLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const res = await api.get('/api/vendors/all');
      setAllVendors(res.data);
    } catch {} finally { setInitLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const search = async (q: string) => {
    setQuery(q);
    if (!q.trim()) { setVendors([]); setMenuResults([]); return; }
    setLoading(true);
    try {
      const res = await api.get(`/api/search?q=${encodeURIComponent(q)}`);
      setVendors(res.data.vendors);
      setMenuResults(res.data.menu_items);
    } catch {} finally { setLoading(false); }
  };

  if (isVendorMode) return <VendorMenuManager />;

  const displayVendors = query.trim() ? vendors : allVendors;

  return (
    <SafeAreaView style={es.container} edges={['top']}>
      <Text style={es.title}>Explore</Text>

      <View style={es.searchWrap}>
        <Ionicons name="search" size={20} color="#A8A29E" />
        <TextInput
          testID="search-input"
          style={es.searchInput}
          placeholder="Search food or vendors..."
          placeholderTextColor="#A8A29E"
          value={query}
          onChangeText={search}
        />
        {query ? (
          <TouchableOpacity testID="clear-search-btn" onPress={() => search('')}>
            <Ionicons name="close-circle" size={20} color="#A8A29E" />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#E76F51" style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={displayVendors}
          keyExtractor={(item) => item.vendor_id}
          renderItem={({ item, index }) => <VendorCard vendor={item} index={index} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} tintColor="#E76F51" />}
          ListHeaderComponent={
            query.trim() && menuResults.length > 0 ? (
              <View style={es.menuSection}>
                <Text style={es.sectionTitle}>Menu Items</Text>
                {menuResults.map((item, idx) => (
                  <TouchableOpacity
                    key={item.item_id || idx}
                    testID={`menu-result-${item.item_id}`}
                    style={es.menuResultCard}
                    onPress={() => router.push(`/vendor-detail/${item.vendor_id}` as any)}
                  >
                    <View style={[es.vegDot, { backgroundColor: item.is_veg ? '#10B981' : '#EF4444' }]} />
                    <View style={es.menuResultInfo}>
                      <Text style={es.menuResultName}>{item.name}</Text>
                      <Text style={es.menuResultVendor}>{item.vendor_name}</Text>
                    </View>
                    <Text style={es.menuResultPrice}>₹{item.price}</Text>
                  </TouchableOpacity>
                ))}
                {displayVendors.length > 0 && <Text style={es.sectionTitle}>Vendors</Text>}
              </View>
            ) : null
          }
          ListEmptyComponent={
            !initLoading ? (
              <View style={es.empty}>
                <Ionicons name="search-outline" size={40} color="#A8A29E" />
                <Text style={es.emptyText}>{query.trim() ? 'No results found' : 'No vendors available'}</Text>
              </View>
            ) : null
          }
          contentContainerStyle={{ paddingBottom: 16 }}
        />
      )}
    </SafeAreaView>
  );
}

const es = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9', padding: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1917', marginBottom: 16 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E7E5E4', marginBottom: 16, height: 48 },
  searchInput: { flex: 1, fontSize: 16, color: '#1C1917', marginLeft: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1C1917', marginBottom: 10, marginTop: 8 },
  menuSection: { marginBottom: 8 },
  menuResultCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#F5F5F4' },
  vegDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  menuResultInfo: { flex: 1 },
  menuResultName: { fontSize: 15, fontWeight: '600', color: '#1C1917' },
  menuResultVendor: { fontSize: 12, color: '#A8A29E', marginTop: 2 },
  menuResultPrice: { fontSize: 15, fontWeight: '700', color: '#E76F51' },
  empty: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 15, color: '#A8A29E', marginTop: 8 },
});
