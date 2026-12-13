import {LineStepper} from './LineStepper';
import { MAX_LINES, pickerKey, pickerPrice } from '../services/itemPicker';
import { sanitizeMoneyInput } from '../services/moneyInput';
import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelScrollView } from './SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useMemo, useState } from 'react';
import { createSearchIndex } from '../services/search';
import { View, Text, StyleSheet, Modal, ScrollView, TextInput, KeyboardAvoidingView, Pressable, Keyboard, Platform, Alert } from 'react-native';
import { FoodCatalogItem } from '../types';
import { AnimatedPressable } from './AnimatedPressable';
import { Plus, X, Search, Check } from 'lucide-react-native';

export interface FoodPick {
  foodId: string | null;
  name: string;
  price: number;
}

interface FoodSearchModalProps {
  visible: boolean;
  mode: 'add' | 'override' | 'person';
  foodCatalog: FoodCatalogItem[];
  currency?: string;
  onPick: (pick: FoodPick) => void;
  onClose: () => void;
  addedIds?: string[]; // ids already added (add mode)
  initialPicks?: FoodPick[];
  onConfirm?: (picks: FoodPick[], all: boolean) => void;
  onDone?: () => void; // add mode footer
}

export const FoodSearchModal: React.FC<FoodSearchModalProps> = ({
  visible,
  mode,
  foodCatalog,
  currency = '₹',
  onPick,
  onClose,
  addedIds = [],
  onDone,
  initialPicks = [],
  onConfirm,
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);
  const panelProgress = usePanelBackdrop();

  const [selected, setSelected] = useState<FoodPick[]>([]);
  const [prices, setPrices] = useState<string[]>([]);
  useEffect(() => {
    if (visible) { setSelected(initialPicks); setPrices(initialPicks.map(p=>String(p.price))); setQuery(''); setCustomName(''); setCustomPrice(''); }
  }, [visible]);
  const staged = mode === 'person' && !!onConfirm;
  const confirm = (all: boolean) => {
    const picks = selected.map((p,i) => ({ ...p, price: pickerPrice(prices[i] ?? String(p.price)) }));
    if (picks.some(p => p.price === null)) { Alert.alert('Enter item price', 'Enter a price for every selected variable item before continuing.'); return; }
    Keyboard.dismiss(); onConfirm?.(picks as FoodPick[], all);
  };
  const [query, setQuery] = useState('');
  const [limit,setLimit]=useState(12);
  useEffect(()=>setLimit(12),[query,visible]);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  const searching=!!query.trim();
  const search = useMemo(() => searching?createSearchIndex(foodCatalog, food => [food.name, food.category]):null, [foodCatalog,searching]);
  const filtered = useMemo(() => search?search(query):foodCatalog, [foodCatalog, search, query]);

  const isAdded = (id: string) => staged ? selected.some(p => p.foodId === id) : mode !== 'override' && addedIds.includes(id);

  const removeLast=(pick:FoodPick)=>{
    const index=selected.map(pickerKey).lastIndexOf(pickerKey(pick));
    if(index<0)return;
    setSelected(prev=>prev.filter((_,i)=>i!==index));
    setPrices(prev=>prev.filter((_,i)=>i!==index));
  };
  const submitPick = (pick: FoodPick) => {
    if (staged) {
      if(selected.length>=MAX_LINES)return;
      setSelected(prev=>[...prev,pick]);
      setPrices(prev=>[...prev,pick.foodId&&!pick.price?'':String(pick.price)]);
      return;
    }
    onPick(pick);
    if (mode === 'override') onClose();
  };

  const submitCustom = () => {
    if (!customName.trim()) return;
    const price = Number(customPrice.replace(',', '.'));
    if (customName.trim().length > 120 || /[\r\n]/.test(customName) || !customPrice.trim() || !Number.isFinite(price) || price < 0 || price > 10000000) { Alert.alert('Review item', 'Use a single-line name up to 120 characters and a price between 0 and 10,000,000.'); return; }
    submitPick({
      foodId: null,
      name: customName.trim(),
      price: Math.round(price * 100) / 100,
    });
    setCustomName('');
    setCustomPrice('');
  };

  if(!visible)return null;
  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => { Keyboard.dismiss(); onClose(); }} />
        <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} visible={visible} onClose={onClose} style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {mode === 'add' ? 'Add Item to Expense' : mode === 'person' ? 'Add Item for This Person' : 'Change Item for This Person'}
            </Text>
            <AnimatedPressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close item picker" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }} scaleTo={0.85}>
              <X size={20} color={themeColor("#B0BDD7")} />
            </AnimatedPressable>
          </View>

          <View style={styles.searchRow}>
            <Search size={16} color={themeColor("#B0BDD7")} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search items by name or category…"
              placeholderTextColor={themeColor("#9BAAC8")}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
            />
            {query.length > 0 && (
              <AnimatedPressable onPress={() => setQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} scaleTo={0.8}>
                <X size={16} color={themeColor("#9BAAC8")} />
              </AnimatedPressable>
            )}
          </View>

          <PanelScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" nestedScrollEnabled decelerationRate="normal">
            <Text style={styles.sectionHeader}>Item catalogue · closest matches first</Text>
            {filtered.length === 0 ? (
              <Text style={styles.emptyText}>No matching item found. Add a custom item below.</Text>
            ) : (
              filtered.slice(0,limit).map((food) => {
                const added = isAdded(food.id);
                const pick={foodId:food.id,name:food.name,price:food.defaultPrice??0};
                const indices=selected.flatMap((p,i)=>p.foodId===food.id?[i]:[]);
                return (
                  <View key={food.id}>
                  <View style={{flexDirection:'row',alignItems:'center'}}>
                  <AnimatedPressable
                    key={food.id}
                    style={[styles.foodRow,{flex:1},added&&styles.foodRowAdded]}
                    accessibilityRole="button" accessibilityLabel={food.name}
                    onPress={() => {
                      submitPick({
                        foodId: food.id,
                        name: food.name,
                        price: food.defaultPrice ?? 0,
                      });
                    }}
                    disabled={staged?selected.length>=MAX_LINES:added}
                    scaleTo={0.97}
                  >
                    <View style={{flex:1}}>
                      <Text style={styles.foodName} numberOfLines={2}>{food.name}</Text>
                      <Text style={styles.categoryText} numberOfLines={1}>{food.category} · {food.defaultPrice ? `${currency}${food.defaultPrice}` : 'Variable'}</Text>
                    </View>
                    {!staged && added && <Check size={18} color={themeColor("#74D6A3")} />}
                  </AnimatedPressable>
                  {staged&&<LineStepper name={food.name} count={indices.length} full={selected.length>=MAX_LINES} onAdd={()=>submitPick(pick)} onRemove={()=>removeLast(pick)}/>}
                  </View>
                  {staged&&!food.defaultPrice&&indices.map((index,n)=><View key={index} style={{marginBottom:12}}>
                    <Text style={styles.sectionHeader}>{food.name} · {n+1} ({currency})</Text>
                    <TextInput accessibilityLabel={`Price for ${food.name} ${n+1}`} style={styles.customInput} keyboardType="decimal-pad" placeholder="Enter price" placeholderTextColor={themeColor('#9BAAC8')} value={prices[index]??''} onChangeText={value=>setPrices(prev=>prev.map((v,i)=>i===index?sanitizeMoneyInput(value):v))}/>
                  </View>)}
                  </View>
                );
              })
            )}

            {filtered.length>limit && <AnimatedPressable accessibilityRole="button" onPress={()=>setLimit(n=>n+16)} style={{minHeight:46,justifyContent:'center'}}>
              <Text style={styles.foodName}>Show more items</Text>
            </AnimatedPressable>}
            {staged && selected.map((p,i)=>!p.foodId&&<AnimatedPressable key={i} style={styles.foodRow} onPress={()=>{setSelected(prev=>prev.filter((_,j)=>j!==i));setPrices(prev=>prev.filter((_,j)=>j!==i));}} accessibilityLabel={`Remove ${p.name}`}><Text style={[styles.foodName, { flex: 1 }]}>{p.name} · {currency}{p.price}</Text><Check size={18} color={themeColor('#74D6A3')} /></AnimatedPressable>)}
            <Text style={styles.sectionHeader}>Or Add Custom Item</Text>
            <View style={styles.customRow}>
              <TextInput
                style={[styles.customInput, { flex: 2 }]}
                placeholder="Item name"
                placeholderTextColor={themeColor("#9BAAC8")}
                value={customName}
                onChangeText={setCustomName}
              />
              <TextInput
                style={[styles.customInput, { flex: 1 }]}
                placeholder="Price"
                placeholderTextColor={themeColor("#9BAAC8")}
                keyboardType="numeric"
                value={customPrice}
                onChangeText={setCustomPrice}
              />
              <AnimatedPressable style={styles.addBtn} onPress={submitCustom} disabled={!customName.trim()} scaleTo={0.9}>
                <Plus size={20} color={themeColor("#FFFFFF")} />
              </AnimatedPressable>
            </View>
          </PanelScrollView>

          {(mode === 'add' || mode === 'person') && (
            <View style={styles.footer}>
              {staged && <AnimatedPressable style={[styles.doneBtn, { flex: 1, backgroundColor: themeColor('#293A5C') }]} onPress={() => confirm(true)} accessibilityRole="button" accessibilityLabel="Add selected items for all selected people"><Text style={styles.doneText}>Add for all</Text></AnimatedPressable>}
              <AnimatedPressable
                style={[styles.doneBtn, { flex: 1 }]}
                onPress={() => {
                  if (staged) { confirm(false); return; }
                  Keyboard.dismiss();
                  if (onDone) onDone();
                  else onClose();
                }}
                scaleTo={0.96}
              >
                <Text style={styles.doneText}>
                  Done{(staged ? selected.length : addedIds.length) > 0 ? ` (${staged ? selected.length : addedIds.length})` : ''}
                </Text>
              </AnimatedPressable>
            </View>
          )}
        </SmartBottomPanel>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const baseStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0D1529',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '85%',
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    flex: 1,
    minWidth: 0,
    color: '#F5F7FF',
    fontSize: 17,
    fontWeight: '700',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1,
    borderColor: '#293A5C',
    gap: 8,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    color: '#F5F7FF',
    fontSize: 15,
    height: '100%',
  },
  scrollArea: {
    flex: 1,
  },
  sectionHeader: {
    color: '#C4BCFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  emptyText: {
    color: '#9BAAC8',
    fontSize: 12,
    fontStyle: 'italic',
    paddingVertical: 6,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  foodRowAdded: {

    borderColor: 'rgba(116, 214, 163, 0.5)',
  },
  foodIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(168, 154, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodName: {
    color: '#F5F7FF',
    fontSize: 14,
    fontWeight: '600',
  },
  foodMetaRow: {
    flexDirection: 'row',
    marginTop: 3,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#293A5C',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryText: {
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
  },
  foodPrice: {
    color: '#A89AFF',
    fontSize: 14,
    fontWeight: '700',
  },
  customRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  customInput: {
    backgroundColor: '#0D1529',
    color: '#F5F7FF',
    height: 46,
    borderRadius: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#293A5C',
    fontSize: 14,
  },
  addBtn: {
    backgroundColor: '#5B4FDB',
    width: 46,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingTop: 10,
    flexDirection: 'row',
    gap: 8,
  },
  doneBtn: {
    backgroundColor: '#5B4FDB',
    minHeight: 48,
    padding: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    color: '#FFFFFF',
    fontSize: 15,
    textAlign: 'center',
    fontWeight: '700',
  },
});
