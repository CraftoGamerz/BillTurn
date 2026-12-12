import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { catalogueJson, parseCatalogueJson } from '../services/catalogueJson';
import { Card } from './Card';
import { Button } from './Button';

export function CatalogueJsonPanel() {
  const { color: themeColor } = useAppTheme();

  const items = useBillTurnStore(s => s.foodCatalog);
  const importCatalogue = useBillTurnStore(s => s.importCatalogue);
  const live = useMemo(() => catalogueJson(items), [items]);
  const [open, setOpen] = useState(false);
  const [edited, setEdited] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const value = edited ?? live;
  const merge = () => {
    try {
      const parsed = parseCatalogueJson(value);
      Alert.alert('Merge catalogue?', `Add or update ${parsed.length} items. Entries omitted from this JSON will not be deleted.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Merge', onPress: async () => {
          setSaving(true);
          try { const count = await importCatalogue(value); setEdited(null); Alert.alert('Catalogue updated', `${count} items merged.`); }
          catch (error: any) { Alert.alert('Could not merge', formatError(error)); }
          finally { setSaving(false); }
        } },
      ]);
    } catch (error: any) { Alert.alert('Check JSON', formatError(error)); }
  };
  return <Card>
    <Button title={open ? 'Hide catalogue JSON' : 'Catalogue JSON · import / export'} variant="outline" onPress={() => setOpen(v => !v)} />
    {open && <View style={{ gap: 12, marginTop: 12 }}>
      <Text style={{ color: themeColor("#B0BDD7"), lineHeight: 19 }}>Live export updates when anyone adds an item. Your unsaved edits stay intact. Use null for a variable price; omit IDs when importing another room's catalogue.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
        <Button title="Copy live JSON" variant="outline" onPress={async () => { try { await Clipboard.setStringAsync(live); Alert.alert('Copied', 'Current catalogue copied.'); } catch { Alert.alert('Clipboard unavailable'); } }} />
        <Button title="Paste" variant="outline" onPress={async () => { try { setEdited(await Clipboard.getStringAsync()); } catch { Alert.alert('Clipboard unavailable'); } }} />
        <Button title="Reset to live" variant="outline" onPress={() => edited === null ? undefined : Alert.alert('Discard JSON edits?', 'Reload the current shared catalogue.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Reset', onPress: () => setEdited(null) }])} />
      </ScrollView>
      <TextInput accessibilityLabel="Catalogue JSON editor" value={value} onChangeText={setEdited} multiline textAlignVertical="top" autoCapitalize="none" autoCorrect={false} maxLength={250000} editable={!saving} style={{ minHeight: 180, maxHeight: 300, color: themeColor("#DBE3F7"), fontFamily: 'monospace', fontSize: 12, padding: 12, borderWidth: 1, borderColor: themeColor("#394B70"), borderRadius: 12, backgroundColor: themeColor("#080D1C") }} />
      <Text style={{ color: themeColor("#B0BDD7"), fontSize: 12 }}>{edited === null ? 'Live catalogue' : 'Unsaved changes · live copy is still available'}</Text>
      <Button title={saving ? 'Merging…' : 'Validate & merge'} disabled={saving || edited === null} onPress={merge} />
    </View>}
  </Card>;
}
