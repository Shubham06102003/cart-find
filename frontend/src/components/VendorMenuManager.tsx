import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, FlatList,
  TouchableOpacity, ActivityIndicator, Modal,
  ScrollView, KeyboardAvoidingView, Platform, Switch, Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../utils/api';
import * as ImagePicker from 'expo-image-picker';

export default function VendorMenuManager() {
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

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#E76F51" /></View>;
  if (!vendor) return (
    <View style={styles.center}>
      <Ionicons name="restaurant-outline" size={48} color="#A8A29E" />
      <Text style={styles.emptyTitle}>No Vendor Profile</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Menu Management</Text>
        <TouchableOpacity testID="add-menu-item-btn" style={styles.addBtn} onPress={openAdd}>
          <Ionicons name="add" size={22} color="#FFF" />
          <Text style={styles.addBtnText}>Add Item</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={menuItems}
        keyExtractor={(item) => item.item_id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load().finally(() => setRefreshing(false)); }} tintColor="#E76F51" />}
        renderItem={({ item }) => (
          <View style={styles.menuCard} testID={`menu-item-${item.item_id}`}>
            {item.image ? (
              <Image source={{ uri: item.image }} style={styles.menuThumb} />
            ) : (
              <View style={styles.menuThumbPlaceholder}>
                <Ionicons name="fast-food-outline" size={22} color="#A8A29E" />
              </View>
            )}
            <View style={styles.menuInfo}>
              <View style={styles.menuNameRow}>
                <View style={[styles.vegBadge, { backgroundColor: item.is_veg ? '#D1FAE5' : '#FEE2E2', borderColor: item.is_veg ? '#10B981' : '#EF4444' }]}>
                  <Text style={[styles.vegText, { color: item.is_veg ? '#065F46' : '#991B1B' }]}>
                    {item.is_veg ? 'VEG' : 'NON-VEG'}
                  </Text>
                </View>
                <Text style={styles.menuName} numberOfLines={1}>{item.name}</Text>
              </View>
              <Text style={styles.menuPrice}>\u20B9{item.price}</Text>
              {item.description ? <Text style={styles.menuDesc} numberOfLines={1}>{item.description}</Text> : null}
            </View>
            <View style={styles.menuActions}>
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
          <View style={styles.center}>
            <Text style={styles.emptyTitle}>No menu items yet</Text>
            <Text style={styles.emptyText}>{'Tap "Add Item" to get started'}</Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 16 }}
      />

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editItem ? 'Edit Item' : 'Add Item'}</Text>
              <TouchableOpacity testID="close-modal-btn" onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color="#57534E" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <TextInput testID="menu-name-input" style={styles.input} placeholder="Item Name" value={form.name} onChangeText={t => setForm(p => ({ ...p, name: t }))} placeholderTextColor="#A8A29E" />
              <TextInput testID="menu-price-input" style={styles.input} placeholder="Price (\u20B9)" value={form.price} onChangeText={t => setForm(p => ({ ...p, price: t }))} keyboardType="numeric" placeholderTextColor="#A8A29E" />
              <TextInput testID="menu-desc-input" style={[styles.input, { height: 80 }]} placeholder="Description" value={form.description} onChangeText={t => setForm(p => ({ ...p, description: t }))} multiline placeholderTextColor="#A8A29E" />
              <TouchableOpacity testID="pick-image-btn" style={styles.imgPickBtn} onPress={pickImage}>
                {form.image ? (
                  <Image source={{ uri: form.image }} style={styles.imgPreview} />
                ) : (
                  <View style={styles.imgPlaceholder}>
                    <Ionicons name="camera" size={24} color="#A8A29E" />
                    <Text style={styles.imgPlaceholderText}>Add Photo</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TextInput testID="menu-category-input" style={styles.input} placeholder="Category" value={form.category} onChangeText={t => setForm(p => ({ ...p, category: t }))} placeholderTextColor="#A8A29E" />
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Vegetarian</Text>
                <Switch testID="veg-toggle" value={form.is_veg} onValueChange={v => setForm(p => ({ ...p, is_veg: v }))} trackColor={{ true: '#10B981', false: '#E7E5E4' }} thumbColor="#FFF" />
              </View>
              <TouchableOpacity testID="save-menu-item-btn" style={styles.saveBtn} onPress={saveItem}>
                <Text style={styles.saveBtnText}>Save Item</Text>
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
